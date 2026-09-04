import Fastify from 'fastify';
import cors from '@fastify/cors';
import fastifyRawBody from 'fastify-raw-body';
import Razorpay from 'razorpay';
import {
  db,
  PLAN_TIERS,
  PlanTier,
  CloudRegion,
  DEFAULT_USD_TO_INR_RATE,
  canUseCustomDomain,
  STARTER_AUTO_SLEEP_HOURS,
  shouldStarterAutoSleep,
  Tenant
} from '@slatebase/db';
import { orchestrator } from './docker-driver';

const server = Fastify({
  logger: {
    level: process.env.LOG_LEVEL || 'info',
  },
});

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || 'rzp_test_dummy_placeholder',
  key_secret: process.env.RAZORPAY_KEY_SECRET || 'dummy_placeholder',
});

// --------------------------------------------------------------------------
// Real-time FX Oracle (USD -> INR) with 1-hour in-memory cache & fallback
// --------------------------------------------------------------------------
interface CachedFxRate {
  rate: number;
  source: 'live' | 'fallback';
  fetchedAt: string;
}

let cachedFxRate: CachedFxRate | null = null;
const FX_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

export async function fetchRealtimeUsdToInrRate(): Promise<CachedFxRate> {
  const now = Date.now();
  if (cachedFxRate && (now - new Date(cachedFxRate.fetchedAt).getTime()) < FX_CACHE_TTL_MS) {
    return cachedFxRate;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (res.ok) {
      const data = (await res.json()) as { rates?: { INR?: number } };
      const liveRate = data?.rates?.INR;
      if (typeof liveRate === 'number' && liveRate > 50 && liveRate < 200) {
        cachedFxRate = {
          rate: Number(liveRate.toFixed(2)),
          source: 'live',
          fetchedAt: new Date().toISOString(),
        };
        console.log(`[FX Oracle] Fetched live USD/INR exchange rate: ₹${cachedFxRate.rate}`);
        return cachedFxRate;
      }
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[FX Oracle] Live exchange rate fetch failed (${msg}), using fallback ${DEFAULT_USD_TO_INR_RATE}`);
  }

  const fallbackRate = Number(process.env.USD_TO_INR_RATE) || DEFAULT_USD_TO_INR_RATE;
  cachedFxRate = {
    rate: fallbackRate,
    source: 'fallback',
    fetchedAt: new Date().toISOString(),
  };
  return cachedFxRate;
}

async function bootstrap() {
  await server.register(cors, {
    origin: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  });

  await server.register(fastifyRawBody, {
    field: 'rawBody',
    global: false,
    encoding: 'utf8',
    runFirst: true,
  });

  // Health check
  server.get('/health', async () => {
    return {
      status: 'ok',
      service: 'slatebase-provisioning-svc',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      enforcedTiers: Object.keys(PLAN_TIERS),
    };
  });

  // --------------------------------------------------------------------------
  // Razorpay Webhook Endpoint (§3: signup -> Razorpay webhook -> Docker spin-up)
  // --------------------------------------------------------------------------
  server.post<{
    Body: any;
  }>(
    '/api/webhooks/razorpay',
    {
      config: {
        rawBody: true,
      },
    },
    async (request, reply) => {
      const signature = request.headers['x-razorpay-signature'];
      if (!signature || typeof signature !== 'string') {
        server.log.warn('[Razorpay Webhook] Rejected: Missing or invalid x-razorpay-signature header');
        return reply.status(400).send({ error: 'Missing or invalid x-razorpay-signature header' });
      }

      const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
      if (!webhookSecret) {
        server.log.error('[Razorpay Webhook] Rejected: RAZORPAY_WEBHOOK_SECRET is not configured in environment');
        return reply.status(500).send({ error: 'Razorpay webhook secret is not configured' });
      }

      const rawBody = (request as any).rawBody;
      if (!rawBody) {
        return reply.status(400).send({ error: 'Missing raw request body for signature verification' });
      }

      const isValid = Razorpay.validateWebhookSignature(rawBody, signature, webhookSecret);
      if (!isValid) {
        server.log.warn('[Razorpay Webhook] Signature verification failed');
        return reply.status(400).send({ error: 'Webhook signature verification failed' });
      }

      const event = JSON.parse(rawBody);
      console.log(`[Razorpay Webhook] Verified event: ${event.event}`);

      // Fired once an order (one-time payment representing a plan purchase) is
      // fully paid — the Razorpay analog of Stripe's checkout.session.completed.
      if (event.event === 'order.paid') {
        const order = event.payload?.order?.entity;
        const payment = event.payload?.payment?.entity;
        const notes = (order?.notes || {}) as Record<string, string>;

        const name = notes.tenantName || notes.name || 'Production Backend';
        const rawSlug = notes.tenantSlug || notes.slug || `tenant-${Math.random().toString(36).substring(2, 8)}`;
        const plan: PlanTier = (notes.plan as PlanTier) || 'builder';
        const region: CloudRegion = (notes.region as CloudRegion) || 'hetzner-fsn1';
        const customerId = payment?.contact || payment?.email;

        const cleanSlug = rawSlug.toLowerCase().replace(/[^a-z0-9-]/g, '-');
        const existing = db.getTenantBySlug(cleanSlug);

        if (existing) {
          console.log(`[Razorpay Webhook] Tenant slug '${cleanSlug}' already exists. Skipping duplicate provisioning.`);
          return reply.status(200).send({ received: true, status: 'already_provisioned', tenantId: existing.id });
        }

        const limits = PLAN_TIERS[plan] || PLAN_TIERS.builder;

        // 1. Provision isolated container stack with strict cgroup limits
        const stack = await orchestrator.provisionTenantStack({
          tenantSlug: cleanSlug,
          plan: limits,
          region,
          rootDomain: 'slatebase.dev',
        });

        // 2. Persist tenant in control-plane database
        const tenant = db.createTenant({
          name,
          slug: cleanSlug,
          plan,
          region,
          organizationId: notes.organizationId || 'org_acme_01',
        });

        console.log(`[Razorpay Webhook] Successfully provisioned stack for customer [${customerId}] -> tenant [${cleanSlug}] on ${plan} tier`);

        return reply.status(201).send({
          received: true,
          status: 'provisioned',
          tenantId: tenant.id,
          slug: tenant.slug,
          endpoint: tenant.endpointUrl,
          resourceLimits: stack.resourceLimits,
        });
      }

      if (event.event === 'subscription.cancelled' || event.event === 'subscription.halted') {
        const subscription = event.payload?.subscription?.entity;
        console.log(`[Razorpay Webhook] Subscription canceled: ${subscription?.id}`);
        // Suspend tenant if mapped
        return reply.status(200).send({ received: true, status: 'subscription_canceled' });
      }

      return reply.status(200).send({ received: true, ignored: true });
    }
  );

  // --------------------------------------------------------------------------
  // Real-time Exchange Rate Endpoint (§3 User Decision: fetch realtime rates)
  // --------------------------------------------------------------------------
  server.get('/api/billing/exchange-rate', async () => {
    return await fetchRealtimeUsdToInrRate();
  });

  // --------------------------------------------------------------------------
  // Razorpay Order Creation for Plan Checkout (§3)
  // --------------------------------------------------------------------------
  server.post<{
    Body: {
      tenantName: string;
      tenantSlug: string;
      plan: PlanTier;
      region: CloudRegion;
      customerEmail?: string;
    };
  }>('/api/billing/create-order', async (request, reply) => {
    const { tenantName, tenantSlug, plan, region, customerEmail } = request.body;

    if (!tenantName || !tenantSlug || !plan) {
      return reply.status(400).send({ error: 'tenantName, tenantSlug, and plan are required' });
    }

    const cleanSlug = tenantSlug.toLowerCase().replace(/[^a-z0-9-]/g, '-');
    const limits = PLAN_TIERS[plan];
    if (!limits) {
      return reply.status(400).send({ error: `Invalid plan tier: ${plan}` });
    }

    if (limits.priceMonthly === 0) {
      return reply.status(400).send({ error: 'Starter plan does not require a Razorpay order' });
    }

    try {
      // PLAN_TIERS.priceMonthly is denominated in USD but Razorpay settles in INR.
      // Per product decision, fetch and convert using real-time FX rate oracle.
      const fx = await fetchRealtimeUsdToInrRate();
      const usdToInrRate = fx.rate;
      const amountInr = limits.priceMonthly * usdToInrRate;

      const order = await razorpay.orders.create({
        amount: Math.round(amountInr * 100), // paise
        currency: 'INR',
        notes: {
          tenantName,
          tenantSlug: cleanSlug,
          plan,
          region: region || 'hetzner-fsn1',
          priceMonthlyUsd: String(limits.priceMonthly),
          fxSource: fx.source,
          fxRate: String(fx.rate),
        },
      });

      return reply.status(200).send({
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        priceMonthlyUsd: limits.priceMonthly,
        exchangeRateUsed: usdToInrRate,
        exchangeRateSource: fx.source,
        keyId: process.env.RAZORPAY_KEY_ID,
        customerEmail: customerEmail || 'alex@slatebase.dev',
        notes: order.notes,
      });
    } catch (err: any) {
      server.log.error(`[Razorpay] Order creation failed: ${err.message}`);
      return reply.status(502).send({ error: 'Failed to create Razorpay order' });
    }
  });

  // --------------------------------------------------------------------------
  // Direct Tenant Provisioning API (Enforces Container Resource Limits)
  // --------------------------------------------------------------------------
  server.post<{
    Body: {
      name: string;
      slug: string;
      plan: PlanTier;
      region: CloudRegion;
      organizationId?: string;
    };
  }>('/api/tenants/provision', async (request, reply) => {
    const { name, slug, plan = 'starter', region = 'hetzner-fsn1', organizationId } = request.body;

    if (!name || !slug) {
      return reply.status(400).send({ error: 'Name and slug are required' });
    }

    const cleanSlug = slug.toLowerCase().replace(/[^a-z0-9-]/g, '-');
    const existing = db.getTenantBySlug(cleanSlug);
    if (existing) {
      return reply.status(409).send({ error: `Tenant slug '${cleanSlug}' is already taken` });
    }

    const limits = PLAN_TIERS[plan] || PLAN_TIERS.starter;

    // Trigger Docker stack provisioning with hard resource limits
    const stack = await orchestrator.provisionTenantStack({
      tenantSlug: cleanSlug,
      plan: limits,
      region,
      rootDomain: 'slatebase.dev',
    });

    // Save in DB
    const tenant = db.createTenant({
      name,
      slug: cleanSlug,
      plan,
      region,
      organizationId,
    });

    return reply.status(201).send({
      message: 'Tenant stack provisioned successfully with strict cgroup resource enforcement',
      tenant,
      stack,
    });
  });

  // Helper to evaluate and apply auto-sleep on starter stacks (48h inactivity policy)
  function evaluateStarterSleep(tenant: Tenant): Tenant {
    if (shouldStarterAutoSleep(tenant)) {
      console.log(`[Auto-Sleep] Starter stack '${tenant.slug}' has been inactive for > ${STARTER_AUTO_SLEEP_HOURS}h. Transitioning to sleeping.`);
      orchestrator.sleepTenant(tenant.slug);
      const updated = db.updateTenant(tenant.id, {
        status: 'sleeping',
        sleepingSince: tenant.sleepingSince || new Date().toISOString(),
      });
      return updated || tenant;
    }
    return tenant;
  }

  // List all tenants
  server.get('/api/tenants', async () => {
    const rawTenants = db.getTenants();
    const processed = rawTenants.map((t) => evaluateStarterSleep(t));
    return {
      tenants: processed,
    };
  });

  // Get tenant container status & resource limit enforcement
  server.get<{ Params: { slug: string } }>('/api/tenants/:slug/status', async (request, reply) => {
    const { slug } = request.params;
    let tenant = db.getTenantBySlug(slug);
    if (!tenant) {
      return reply.status(404).send({ error: 'Tenant not found' });
    }

    tenant = evaluateStarterSleep(tenant);

    if (tenant.status === 'sleeping') {
      return {
        tenant,
        containers: [
          {
            service: 'appwrite',
            containerId: `c_sb_${slug}_appwrite`,
            status: 'stopped',
            health: 'unhealthy',
            memoryUsageMb: 0,
            memoryLimitMb: tenant.resources.ramMb,
            cpuPercent: 0,
            cpuLimit: tenant.resources.vCpu,
          },
          {
            service: 'mariadb',
            containerId: `c_sb_${slug}_mariadb`,
            status: 'stopped',
            health: 'unhealthy',
            memoryUsageMb: 0,
            memoryLimitMb: Math.round(tenant.resources.ramMb * 0.5),
            cpuPercent: 0,
            cpuLimit: tenant.resources.vCpu,
          },
          {
            service: 'redis',
            containerId: `c_sb_${slug}_redis`,
            status: 'stopped',
            health: 'unhealthy',
            memoryUsageMb: 0,
            memoryLimitMb: 256,
            cpuPercent: 0,
            cpuLimit: 0.5,
          },
        ],
        resourceQuotas: tenant.resources,
      };
    }

    const containerStats = await orchestrator.getTenantStats(slug, tenant.resources);
    return {
      tenant,
      containers: containerStats,
      resourceQuotas: tenant.resources,
    };
  });

  // --------------------------------------------------------------------------
  // Custom Domain Gating (User Decision: Builder and Scale only)
  // --------------------------------------------------------------------------
  server.put<{
    Params: { slug: string };
    Body: { customDomain?: string };
  }>('/api/tenants/:slug/custom-domain', async (request, reply) => {
    const { slug } = request.params;
    const { customDomain } = request.body || {};

    const tenant = db.getTenantBySlug(slug);
    if (!tenant) {
      return reply.status(404).send({ error: 'Tenant not found' });
    }

    if (!canUseCustomDomain(tenant.plan)) {
      return reply.status(403).send({
        error: 'Custom domains are restricted to Builder, Pro, and Scale plans. Please upgrade your stack.',
        requiresUpgrade: true,
        currentPlan: tenant.plan,
      });
    }

    const updated = db.updateTenant(tenant.id, {
      customDomain: customDomain?.trim() || undefined,
    });

    return reply.status(200).send({
      message: customDomain ? `Custom domain '${customDomain}' linked successfully` : 'Custom domain unlinked',
      tenant: updated,
    });
  });

  // --------------------------------------------------------------------------
  // Sleep / Wake Endpoints (User Decision: put starter containers to sleep after 48h)
  // --------------------------------------------------------------------------
  server.post<{ Params: { slug: string } }>('/api/tenants/:slug/sleep', async (request, reply) => {
    const { slug } = request.params;
    const tenant = db.getTenantBySlug(slug);
    if (!tenant) {
      return reply.status(404).send({ error: 'Tenant not found' });
    }

    await orchestrator.sleepTenant(slug);
    const updated = db.updateTenant(tenant.id, {
      status: 'sleeping',
      sleepingSince: new Date().toISOString(),
    });

    return reply.status(200).send({
      message: `Tenant [${slug}] put to sleep. Containers stopped, storage preserved.`,
      tenant: updated,
    });
  });

  server.post<{ Params: { slug: string } }>('/api/tenants/:slug/wake', async (request, reply) => {
    const { slug } = request.params;
    const tenant = db.getTenantBySlug(slug);
    if (!tenant) {
      return reply.status(404).send({ error: 'Tenant not found' });
    }

    await orchestrator.wakeTenant(slug);
    const updated = db.updateTenant(tenant.id, {
      status: 'active',
      lastActiveAt: new Date().toISOString(),
      sleepingSince: undefined,
    });

    return reply.status(200).send({
      message: `Tenant [${slug}] stack woken up successfully. Containers running.`,
      tenant: updated,
    });
  });

  // --------------------------------------------------------------------------
  // Container Health Check & Remediation (User Decision: Option B)
  // --------------------------------------------------------------------------
  server.post<{
    Params: { slug: string };
    Body: { failedProbes?: number };
  }>('/api/tenants/:slug/health-check', async (request, reply) => {
    const { slug } = request.params;
    const { failedProbes = 1 } = request.body || {};
    const tenant = db.getTenantBySlug(slug);
    if (!tenant) {
      return reply.status(404).send({ error: 'Tenant not found' });
    }

    const currentFailures = (tenant.consecutiveHealthFailures || 0) + failedProbes;

    if (currentFailures >= 3) {
      // Option B: Halt automatic restart attempts to prevent crash loops from corrupting MariaDB data
      console.warn(
        `[HEALTH REMEDIATION - OPTION B] Tenant '${slug}' failed 3 consecutive health probes (${currentFailures} total). Automatic container restarts PAUSED to prevent MariaDB corruption. Alerting engineering team.`
      );
      const updated = db.updateTenant(tenant.id, {
        status: 'degraded',
        consecutiveHealthFailures: currentFailures,
        healthAlertSentAt: new Date().toISOString(),
      });

      return reply.status(200).send({
        remediation: 'Option B applied',
        status: 'degraded',
        autoRestartsPaused: true,
        alertDispatched: true,
        consecutiveFailures: currentFailures,
        message: 'Stack marked as degraded. Auto-restarts paused to protect database integrity.',
        tenant: updated,
      });
    }

    const updated = db.updateTenant(tenant.id, {
      consecutiveHealthFailures: currentFailures,
    });
    return reply.status(200).send({
      status: tenant.status,
      consecutiveFailures: currentFailures,
      tenant: updated,
    });
  });

  // Suspend tenant
  server.post<{ Params: { slug: string } }>('/api/tenants/:slug/suspend', async (request, reply) => {
    const { slug } = request.params;
    const tenant = db.getTenantBySlug(slug);
    if (!tenant) {
      return reply.status(404).send({ error: 'Tenant not found' });
    }

    await orchestrator.suspendTenant(slug);
    db.updateTenantStatus(tenant.id, 'suspended');
    return { message: `Tenant [${slug}] suspended successfully` };
  });

  // Resume tenant
  server.post<{ Params: { slug: string } }>('/api/tenants/:slug/resume', async (request, reply) => {
    const { slug } = request.params;
    const tenant = db.getTenantBySlug(slug);
    if (!tenant) {
      return reply.status(404).send({ error: 'Tenant not found' });
    }

    await orchestrator.resumeTenant(slug);
    db.updateTenantStatus(tenant.id, 'active');
    return { message: `Tenant [${slug}] resumed successfully` };
  });

  // Teardown tenant
  server.delete<{ Params: { slug: string } }>('/api/tenants/:slug', async (request, reply) => {
    const { slug } = request.params;
    const tenant = db.getTenantBySlug(slug);
    if (!tenant) {
      return reply.status(404).send({ error: 'Tenant not found' });
    }

    await orchestrator.teardownTenant(slug);
    db.deleteTenant(tenant.id);
    return { message: `Tenant [${slug}] deleted successfully` };
  });

  // Metrics
  server.get<{ Params: { slug: string } }>('/api/tenants/:slug/metrics', async (request, reply) => {
    const { slug } = request.params;
    const tenant = db.getTenantBySlug(slug);
    if (!tenant) {
      return reply.status(404).send({ error: 'Tenant not found' });
    }

    const metrics = db.getTelemetry(tenant.id);
    return { metrics };
  });

  // Logs
  server.get<{ Params: { slug: string } }>('/api/tenants/:slug/logs', async (request, reply) => {
    const { slug } = request.params;
    const tenant = db.getTenantBySlug(slug);
    if (!tenant) {
      return reply.status(404).send({ error: 'Tenant not found' });
    }

    const logs = db.getLogs(tenant.id);
    return { logs };
  });

  const PORT = Number(process.env.PORT) || 4050;
  const HOST = process.env.HOST || '0.0.0.0';

  try {
    await server.listen({ port: PORT, host: HOST });
    console.log(`[Slatebase Provisioning Service] Listening on http://${HOST}:${PORT}`);
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
}

bootstrap();
