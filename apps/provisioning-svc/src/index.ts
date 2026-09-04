import Fastify from 'fastify';
import cors from '@fastify/cors';
import fastifyRawBody from 'fastify-raw-body';
import Razorpay from 'razorpay';
import { db, PLAN_TIERS, PlanTier, CloudRegion } from '@slatebase/db';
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
      // PLAN_TIERS.priceMonthly is denominated in USD (the site displays USD
      // prices) but Razorpay settles in INR, so convert at charge time. This
      // rate is fixed, not live — revisit USD_TO_INR_RATE periodically so
      // customers aren't over/undercharged as the actual rate drifts.
      const usdToInrRate = Number(process.env.USD_TO_INR_RATE) || 87;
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
        },
      });

      return reply.status(200).send({
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        priceMonthlyUsd: limits.priceMonthly,
        exchangeRateUsed: usdToInrRate,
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

  // Get tenant container status & resource limit enforcement
  server.get<{ Params: { slug: string } }>('/api/tenants/:slug/status', async (request, reply) => {
    const { slug } = request.params;
    const tenant = db.getTenantBySlug(slug);
    if (!tenant) {
      return reply.status(404).send({ error: 'Tenant not found' });
    }

    const containerStats = await orchestrator.getTenantStats(slug, tenant.resources);
    return {
      tenant,
      containers: containerStats,
      resourceQuotas: tenant.resources,
    };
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
