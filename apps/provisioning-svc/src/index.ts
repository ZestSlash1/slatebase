import Fastify from 'fastify';
import cors from '@fastify/cors';
import { db, PLAN_TIERS, PlanTier, CloudRegion } from '@slatebase/db';
import { orchestrator } from './docker-driver';

const server = Fastify({
  logger: {
    level: process.env.LOG_LEVEL || 'info',
  },
});

async function bootstrap() {
  await server.register(cors, {
    origin: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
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
  // Stripe Webhook Endpoint (§3: signup -> Stripe webhook -> Docker spin-up)
  // --------------------------------------------------------------------------
  server.post<{
    Body: {
      type: string;
      id?: string;
      data: {
        object: any;
      };
    };
  }>('/api/webhooks/stripe', async (request, reply) => {
    const event = request.body;

    if (!event || !event.type) {
      return reply.status(400).send({ error: 'Invalid Stripe event payload' });
    }

    console.log(`[Stripe Webhook] Received event: ${event.type}`);

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      const metadata = session.metadata || {};

      const name = metadata.tenantName || metadata.name || session.customer_details?.name || 'Production Backend';
      const rawSlug = metadata.tenantSlug || metadata.slug || `tenant-${Math.random().toString(36).substring(2, 8)}`;
      const plan: PlanTier = (metadata.plan as PlanTier) || 'builder';
      const region: CloudRegion = (metadata.region as CloudRegion) || 'hetzner-fsn1';
      const customerId = session.customer;
      const subscriptionId = session.subscription;

      const cleanSlug = rawSlug.toLowerCase().replace(/[^a-z0-9-]/g, '-');
      const existing = db.getTenantBySlug(cleanSlug);

      if (existing) {
        console.log(`[Stripe Webhook] Tenant slug '${cleanSlug}' already exists. Skipping duplicate provisioning.`);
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
        organizationId: metadata.organizationId || 'org_acme_01',
      });

      console.log(`[Stripe Webhook] Successfully provisioned stack for customer [${customerId}] -> tenant [${cleanSlug}] on ${plan} tier`);

      return reply.status(201).send({
        received: true,
        status: 'provisioned',
        tenantId: tenant.id,
        slug: tenant.slug,
        endpoint: tenant.endpointUrl,
        resourceLimits: stack.resourceLimits,
      });
    }

    if (event.type === 'customer.subscription.deleted') {
      const subscription = event.data.object;
      console.log(`[Stripe Webhook] Subscription canceled: ${subscription.id}`);
      // Suspend tenant if mapped
      return reply.status(200).send({ received: true, status: 'subscription_canceled' });
    }

    return reply.status(200).send({ received: true, ignored: true });
  });

  // --------------------------------------------------------------------------
  // Simulate Stripe Checkout Session Initiation (§3)
  // --------------------------------------------------------------------------
  server.post<{
    Body: {
      tenantName: string;
      tenantSlug: string;
      plan: PlanTier;
      region: CloudRegion;
      customerEmail?: string;
    };
  }>('/api/billing/create-checkout-session', async (request, reply) => {
    const { tenantName, tenantSlug, plan, region, customerEmail } = request.body;

    if (!tenantName || !tenantSlug || !plan) {
      return reply.status(400).send({ error: 'tenantName, tenantSlug, and plan are required' });
    }

    const cleanSlug = tenantSlug.toLowerCase().replace(/[^a-z0-9-]/g, '-');
    const limits = PLAN_TIERS[plan];
    if (!limits) {
      return reply.status(400).send({ error: `Invalid plan tier: ${plan}` });
    }

    // Generate simulated checkout session
    const sessionId = `cs_test_${Math.random().toString(36).substring(2, 14)}`;
    return reply.status(200).send({
      sessionId,
      checkoutUrl: `https://checkout.stripe.com/pay/${sessionId}`,
      sessionData: {
        id: sessionId,
        customer_email: customerEmail || 'alex@slatebase.dev',
        metadata: {
          tenantName,
          tenantSlug: cleanSlug,
          plan,
          region: region || 'hetzner-fsn1',
        },
        amount_total: limits.priceMonthly * 100,
        currency: 'usd',
      },
    });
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
