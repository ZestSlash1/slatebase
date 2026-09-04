import {
  Tenant,
  User,
  Organization,
  ApiKey,
  TelemetryMetric,
  TenantLog,
  BackupRecord,
  PlanTier,
  CloudRegion,
  PLAN_TIERS
} from './schema.js';

export * from './schema.js';

// Initial Mock / Development Database State
const INITIAL_USERS: User[] = [
  {
    id: 'usr_owner_01',
    email: 'alex@slatebase.dev',
    name: 'Alex Rivera',
    role: 'owner',
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=128&h=128&fit=crop&crop=face',
    createdAt: '2026-08-01T10:00:00Z',
  },
];

const INITIAL_ORGS: Organization[] = [
  {
    id: 'org_acme_01',
    name: 'Acme Ventures',
    slug: 'acme-ventures',
    ownerId: 'usr_owner_01',
    plan: 'builder',
    razorpayCustomerId: 'cust_R891048210',
    razorpaySubscriptionId: 'sub_R123456789',
    createdAt: '2026-08-01T10:05:00Z',
  },
];

const INITIAL_TENANTS: Tenant[] = [
  {
    id: 'sb_proj_acme_prod',
    organizationId: 'org_acme_01',
    name: 'Acme Mobile API',
    slug: 'acme-api',
    region: 'hetzner-fsn1',
    plan: 'builder',
    status: 'active',
    customDomain: 'api.acmeventures.com',
    appwriteProjectId: 'acme-mobile-core',
    appwriteApiKey: 'sb_live_9f83a7c1b5204d88e2a198c0b7849e21',
    endpointUrl: 'https://acme-api.slatebase.dev/v1',
    websocketUrl: 'wss://acme-api.slatebase.dev/v1/realtime',
    containerNetwork: 'slatebase-tenant-acme-api',
    containerId: 'c_sb_acme_api_1',
    resources: PLAN_TIERS.builder,
    createdAt: '2026-08-10T14:30:00Z',
    updatedAt: '2026-09-01T09:15:00Z',
  },
  {
    id: 'sb_proj_hyper_pay',
    organizationId: 'org_acme_01',
    name: 'HyperPay Checkout Engine',
    slug: 'hyperpay',
    region: 'hetzner-hel1',
    plan: 'pro',
    status: 'active',
    customDomain: 'backend.hyperpay.io',
    appwriteProjectId: 'hyperpay-prod',
    appwriteApiKey: 'sb_live_7d10e3f289cba5432098fe12ab456789',
    endpointUrl: 'https://hyperpay.slatebase.dev/v1',
    websocketUrl: 'wss://hyperpay.slatebase.dev/v1/realtime',
    containerNetwork: 'slatebase-tenant-hyperpay',
    containerId: 'c_sb_hyperpay_1',
    resources: PLAN_TIERS.pro,
    createdAt: '2026-08-18T16:20:00Z',
    updatedAt: '2026-09-03T11:45:00Z',
  },
  {
    id: 'sb_proj_staging_sandbox',
    organizationId: 'org_acme_01',
    name: 'Internal Dev Sandbox',
    slug: 'acme-sandbox',
    region: 'ovh-gra3',
    plan: 'starter',
    status: 'suspended',
    appwriteProjectId: 'acme-sandbox',
    appwriteApiKey: 'sb_test_3a8b2c1d0e9f8a7b6c5d4e3f2a1b0c9d',
    endpointUrl: 'https://acme-sandbox.slatebase.dev/v1',
    websocketUrl: 'wss://acme-sandbox.slatebase.dev/v1/realtime',
    containerNetwork: 'slatebase-tenant-acme-sandbox',
    resources: PLAN_TIERS.starter,
    createdAt: '2026-08-25T12:00:00Z',
    updatedAt: '2026-08-30T18:00:00Z',
  },
];

const INITIAL_KEYS: ApiKey[] = [
  {
    id: 'key_01',
    tenantId: 'sb_proj_acme_prod',
    name: 'Production Server Backend Key',
    keyPrefix: 'sb_live_9f83...',
    keyHash: 'hash_9f83a7c1b5204d88e2a198c0b7849e21',
    scopes: ['auth', 'database', 'storage', 'functions', 'realtime'],
    lastUsedAt: '2026-09-04T11:42:19Z',
    createdAt: '2026-08-10T14:35:00Z',
  },
  {
    id: 'key_02',
    tenantId: 'sb_proj_acme_prod',
    name: 'Mobile Client Read-Only Token',
    keyPrefix: 'sb_live_1b2c...',
    keyHash: 'hash_1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e',
    scopes: ['database', 'storage'],
    lastUsedAt: '2026-09-04T11:48:02Z',
    createdAt: '2026-08-15T09:00:00Z',
  },
];

export class SlatebaseControlDB {
  private users: User[] = [...INITIAL_USERS];
  private orgs: Organization[] = [...INITIAL_ORGS];
  private tenants: Tenant[] = [...INITIAL_TENANTS];
  private apiKeys: ApiKey[] = [...INITIAL_KEYS];

  // Tenants
  public getTenants(): Tenant[] {
    return [...this.tenants];
  }

  public getTenantById(id: string): Tenant | undefined {
    return this.tenants.find((t) => t.id === id || t.slug === id);
  }

  public getTenantBySlug(slug: string): Tenant | undefined {
    return this.tenants.find((t) => t.slug.toLowerCase() === slug.toLowerCase());
  }

  public createTenant(params: {
    name: string;
    slug: string;
    region: CloudRegion;
    plan: PlanTier;
    organizationId?: string;
  }): Tenant {
    const limits = PLAN_TIERS[params.plan] || PLAN_TIERS.starter;
    const cleanSlug = params.slug.toLowerCase().replace(/[^a-z0-9-]/g, '-');
    
    const newTenant: Tenant = {
      id: `sb_proj_${cleanSlug.replace(/-/g, '_')}_${Math.random().toString(36).substring(2, 7)}`,
      organizationId: params.organizationId || 'org_acme_01',
      name: params.name,
      slug: cleanSlug,
      region: params.region,
      plan: params.plan,
      status: 'active',
      appwriteProjectId: cleanSlug,
      appwriteApiKey: `sb_live_${Math.random().toString(36).substring(2)}${Math.random().toString(36).substring(2)}`,
      endpointUrl: `https://${cleanSlug}.slatebase.dev/v1`,
      websocketUrl: `wss://${cleanSlug}.slatebase.dev/v1/realtime`,
      containerNetwork: `slatebase-tenant-${cleanSlug}`,
      containerId: `c_sb_${cleanSlug}_1`,
      resources: limits,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.tenants.unshift(newTenant);
    return newTenant;
  }

  public updateTenantStatus(id: string, status: Tenant['status']): Tenant | undefined {
    const tenant = this.getTenantById(id);
    if (!tenant) return undefined;
    tenant.status = status;
    tenant.updatedAt = new Date().toISOString();
    return tenant;
  }

  public updateTenant(id: string, updates: Partial<Tenant>): Tenant | undefined {
    const tenant = this.getTenantById(id);
    if (!tenant) return undefined;
    Object.assign(tenant, updates, { updatedAt: new Date().toISOString() });
    return tenant;
  }

  public deleteTenant(id: string): boolean {
    const index = this.tenants.findIndex((t) => t.id === id || t.slug === id);
    if (index === -1) return false;
    this.tenants.splice(index, 1);
    return true;
  }

  // API Keys
  public getApiKeys(tenantId: string): ApiKey[] {
    return this.apiKeys.filter((k) => k.tenantId === tenantId);
  }

  public createApiKey(tenantId: string, name: string, scopes: ApiKey['scopes']): ApiKey {
    const rawSecret = `sb_live_${Math.random().toString(36).substring(2)}${Math.random().toString(36).substring(2)}`;
    const newKey: ApiKey = {
      id: `key_${Math.random().toString(36).substring(2, 9)}`,
      tenantId,
      name,
      keyPrefix: rawSecret.substring(0, 11) + '...',
      keyHash: `hash_${rawSecret}`,
      scopes,
      createdAt: new Date().toISOString(),
    };
    this.apiKeys.unshift(newKey);
    return newKey;
  }

  // Telemetry Generator for Dashboard
  public getTelemetry(tenantId: string, points = 24): TelemetryMetric[] {
    const now = Date.now();
    const metrics: TelemetryMetric[] = [];
    const tenant = this.getTenantById(tenantId) || this.tenants[0];
    const isPro = tenant.plan === 'pro';

    for (let i = points - 1; i >= 0; i--) {
      const timestamp = new Date(now - i * 3600 * 1000).toISOString();
      const wave = Math.sin(i / 3) * 0.4 + 1; // sinusoidal load variation
      const jitter = (Math.random() - 0.5) * 0.2;

      metrics.push({
        id: `met_${tenantId}_${i}`,
        tenantId,
        timestamp,
        requestsPerSecond: Math.round((isPro ? 480 : 120) * wave * (1 + jitter)),
        cpuPercent: Number(((isPro ? 24 : 42) * wave * (1 + jitter * 0.5)).toFixed(1)),
        memoryMb: Math.round((isPro ? 1420 : 680) * (1 + jitter * 0.1)),
        storageBytes: Math.round((isPro ? 18.4 : 3.2) * 1024 * 1024 * 1024),
        activeConnections: Math.round((isPro ? 1240 : 180) * wave * (1 + jitter)),
        databaseReads: Math.round((isPro ? 2200 : 540) * wave),
        databaseWrites: Math.round((isPro ? 640 : 130) * wave),
      });
    }

    return metrics;
  }

  // Logs Generator
  public getLogs(tenantId: string): TenantLog[] {
    return [
      {
        id: 'log_01',
        tenantId,
        level: 'info',
        service: 'traefik',
        message: 'TLS Let\'s Encrypt certificate renewed automatically for subdomain',
        timestamp: new Date(Date.now() - 1000 * 120).toISOString(),
      },
      {
        id: 'log_02',
        tenantId,
        level: 'info',
        service: 'appwrite',
        message: 'POST /v1/databases/default/collections/users/documents - 201 Created (14ms)',
        timestamp: new Date(Date.now() - 1000 * 85).toISOString(),
      },
      {
        id: 'log_03',
        tenantId,
        level: 'info',
        service: 'appwrite',
        message: 'Realtime subscriber connected to channel [databases.default.collections.orders]',
        timestamp: new Date(Date.now() - 1000 * 52).toISOString(),
      },
      {
        id: 'log_04',
        tenantId,
        level: 'warn',
        service: 'executor',
        message: 'Function execution [stripe-webhook] duration warning: 840ms (> 500ms threshold)',
        timestamp: new Date(Date.now() - 1000 * 30).toISOString(),
      },
      {
        id: 'log_05',
        tenantId,
        level: 'info',
        service: 'mariadb',
        message: 'InnoDB buffer pool flush completed in 0.04s, dirty pages ratio 0.02%',
        timestamp: new Date(Date.now() - 1000 * 10).toISOString(),
      },
    ];
  }
}

// Global Singleton
export const db = new SlatebaseControlDB();
