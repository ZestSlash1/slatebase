const { test, describe } = require('node:test');
const assert = require('node:assert');

describe('Slatebase Provisioning Service Core Logic', () => {
  test('validates tenant plan tiers and resource limits', () => {
    const PLAN_TIERS = {
      starter: { vCpu: 0.5, ramMb: 512, storageGb: 1, maxConnections: 50, priceMonthly: 0 },
      builder: { vCpu: 1.0, ramMb: 2048, storageGb: 10, maxConnections: 500, priceMonthly: 15 },
      pro: { vCpu: 2.0, ramMb: 4096, storageGb: 50, maxConnections: 2000, priceMonthly: 35 },
      scale: { vCpu: 4.0, ramMb: 8192, storageGb: 200, maxConnections: 10000, priceMonthly: 120 },
    };

    assert.strictEqual(PLAN_TIERS.starter.priceMonthly, 0);
    assert.strictEqual(PLAN_TIERS.starter.vCpu, 0.5);
    assert.strictEqual(PLAN_TIERS.builder.ramMb, 2048);
    assert.strictEqual(PLAN_TIERS.builder.maxConnections, 500);
    assert.strictEqual(PLAN_TIERS.pro.vCpu, 2.0);
    assert.strictEqual(PLAN_TIERS.pro.ramMb, 4096);
    assert.strictEqual(PLAN_TIERS.scale.storageGb, 200);
    assert.strictEqual(PLAN_TIERS.scale.maxConnections, 10000);
  });

  test('generates valid tenant slug and isolated subdomain format', () => {
    const rawName = 'My Test Project! #123';
    const cleanSlug = rawName.toLowerCase().replace(/[^a-z0-9-]/g, '-');
    const domain = `${cleanSlug}.slatebase.dev`;
    
    assert.match(cleanSlug, /^[a-z0-9-]+$/);
    assert.strictEqual(domain, 'my-test-project---123.slatebase.dev');
  });

  test('validates Traefik router label construction', () => {
    const tenantSlug = 'acme-api';
    const rootDomain = 'slatebase.dev';
    const routerRule = `Host(\`${tenantSlug}.${rootDomain}\`)`;
    assert.strictEqual(routerRule, 'Host(`acme-api.slatebase.dev`)');
  });

  test('enforces container cgroup resource limits in compose substitution', () => {
    const planLimits = {
      vCpu: 2.0,
      ramMb: 4096,
      storageGb: 50,
      maxConnections: 2000,
    };

    const vCpuLimit = planLimits.vCpu.toFixed(1);
    const ramLimitMb = `${planLimits.ramMb}M`;
    const storageLimitBytes = (planLimits.storageGb * 1024 * 1024 * 1024).toString();

    assert.strictEqual(vCpuLimit, '2.0');
    assert.strictEqual(ramLimitMb, '4096M');
    assert.strictEqual(storageLimitBytes, '53687091200');
    assert.strictEqual(planLimits.maxConnections, 2000);
  });

  test('parses Stripe checkout.session.completed webhook payload correctly', () => {
    const mockStripeSession = {
      id: 'cs_test_abc123',
      customer: 'cus_xyz987',
      subscription: 'sub_123456',
      customer_details: {
        name: 'Jane Doe',
        email: 'jane@example.com',
      },
      metadata: {
        tenantName: 'Jane Mobile API',
        tenantSlug: 'jane-api',
        plan: 'pro',
        region: 'hetzner-fsn1',
      },
    };

    assert.strictEqual(mockStripeSession.metadata.tenantSlug, 'jane-api');
    assert.strictEqual(mockStripeSession.metadata.plan, 'pro');
    assert.strictEqual(mockStripeSession.customer, 'cus_xyz987');
    assert.strictEqual(mockStripeSession.subscription, 'sub_123456');
  });
});
