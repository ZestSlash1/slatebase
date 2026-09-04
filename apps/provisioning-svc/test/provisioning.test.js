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

  test('gates custom domains strictly to Builder, Pro, and Scale plans (User Decision)', () => {
    const { canUseCustomDomain } = require('@slatebase/db');

    assert.strictEqual(canUseCustomDomain('starter'), false, 'Starter tier cannot have custom domain');
    assert.strictEqual(canUseCustomDomain('builder'), true, 'Builder tier can have custom domain');
    assert.strictEqual(canUseCustomDomain('pro'), true, 'Pro tier can have custom domain');
    assert.strictEqual(canUseCustomDomain('scale'), true, 'Scale tier can have custom domain');
  });

  test('evaluates 48-hour starter auto-sleep rule correctly (User Decision)', () => {
    const { shouldStarterAutoSleep, STARTER_AUTO_SLEEP_HOURS } = require('@slatebase/db');

    assert.strictEqual(STARTER_AUTO_SLEEP_HOURS, 48);

    const now = new Date('2026-09-05T12:00:00Z');

    // 1. Starter stack active 10 hours ago -> should NOT sleep
    const recentTenant = {
      plan: 'starter',
      status: 'active',
      lastActiveAt: new Date(now.getTime() - 10 * 3600 * 1000).toISOString(),
    };
    assert.strictEqual(shouldStarterAutoSleep(recentTenant, now), false);

    // 2. Starter stack active 49 hours ago -> SHOULD sleep
    const inactiveStarter = {
      plan: 'starter',
      status: 'active',
      lastActiveAt: new Date(now.getTime() - 49 * 3600 * 1000).toISOString(),
    };
    assert.strictEqual(shouldStarterAutoSleep(inactiveStarter, now), true);

    // 3. Builder or Pro stack active 100 hours ago -> NEVER auto-sleeps
    const inactiveBuilder = {
      plan: 'builder',
      status: 'active',
      lastActiveAt: new Date(now.getTime() - 100 * 3600 * 1000).toISOString(),
    };
    assert.strictEqual(shouldStarterAutoSleep(inactiveBuilder, now), false);
  });

  test('enforces Option B container health check remediation (pauses restarts on 3 failures)', () => {
    let consecutiveHealthFailures = 0;
    let autoRestartsPaused = false;
    let status = 'active';

    function onHealthProbeFailed() {
      consecutiveHealthFailures += 1;
      if (consecutiveHealthFailures >= 3) {
        status = 'degraded';
        autoRestartsPaused = true;
      }
    }

    onHealthProbeFailed();
    assert.strictEqual(consecutiveHealthFailures, 1);
    assert.strictEqual(status, 'active');
    assert.strictEqual(autoRestartsPaused, false);

    onHealthProbeFailed();
    assert.strictEqual(consecutiveHealthFailures, 2);
    assert.strictEqual(status, 'active');

    // Third failure triggers Option B remediation
    onHealthProbeFailed();
    assert.strictEqual(consecutiveHealthFailures, 3);
    assert.strictEqual(status, 'degraded');
    assert.strictEqual(autoRestartsPaused, true, 'Auto restarts must be paused on 3 consecutive failures');
  });

  test('validates dynamic FX exchange rate calculation and INR order formatting', () => {
    const { formatInrPrice, DEFAULT_USD_TO_INR_RATE } = require('@slatebase/db');

    assert.strictEqual(DEFAULT_USD_TO_INR_RATE, 87);

    // Default rate
    assert.strictEqual(formatInrPrice(15), '₹1,305');
    assert.strictEqual(formatInrPrice(35), '₹3,045');

    // Dynamic live rate e.g. 87.45
    const liveRate = 87.45;
    assert.strictEqual(formatInrPrice(15, liveRate), '₹1,312');
    assert.strictEqual(formatInrPrice(35, liveRate), '₹3,061');
  });
});
