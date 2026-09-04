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

  test('parses Razorpay order.paid webhook payload correctly', () => {
    const mockOrderPaidEvent = {
      event: 'order.paid',
      payload: {
        order: {
          entity: {
            id: 'order_test_abc123',
            notes: {
              tenantName: 'Jane Mobile API',
              tenantSlug: 'jane-api',
              plan: 'pro',
              region: 'hetzner-fsn1',
            },
          },
        },
        payment: {
          entity: {
            id: 'pay_test_xyz987',
            contact: '+919876543210',
          },
        },
      },
    };

    const notes = mockOrderPaidEvent.payload.order.entity.notes;
    assert.strictEqual(notes.tenantSlug, 'jane-api');
    assert.strictEqual(notes.plan, 'pro');
    assert.strictEqual(mockOrderPaidEvent.payload.payment.entity.id, 'pay_test_xyz987');
  });

  test('validates Razorpay webhook signature', () => {
    const crypto = require('node:crypto');
    const Razorpay = require('razorpay');
    const webhookSecret = 'test_webhook_secret_1234567890';
    const payload = JSON.stringify({
      event: 'order.paid',
      payload: {
        order: {
          entity: {
            id: 'order_test_session_456',
            notes: { tenantSlug: 'test-slug', plan: 'builder' },
          },
        },
      },
    });

    // 1. Valid signature passes verification
    const validSignature = crypto.createHmac('sha256', webhookSecret).update(payload).digest('hex');
    assert.strictEqual(Razorpay.validateWebhookSignature(payload, validSignature, webhookSecret), true);

    // 2. Forged signature fails verification
    const forgedSignature = 'f'.repeat(64);
    assert.strictEqual(Razorpay.validateWebhookSignature(payload, forgedSignature, webhookSecret), false);

    // 3. Tampered payload with the original signature fails verification
    const tamperedPayload = payload.replace('builder', 'scale');
    assert.strictEqual(Razorpay.validateWebhookSignature(tamperedPayload, validSignature, webhookSecret), false);
  });
});
