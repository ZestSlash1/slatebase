/**
 * Slatebase Control-Plane Database Types & Schema
 * Specification v1.0
 */

export type PlanTier = 'starter' | 'builder' | 'pro' | 'scale';

export type TenantStatus = 
  | 'pending'
  | 'provisioning'
  | 'active'
  | 'suspended'
  | 'sleeping'
  | 'waking'
  | 'degraded'
  | 'failed'
  | 'terminated';

export type CloudRegion = 
  | 'hetzner-fsn1' // Falkenstein, DE (Wholesale EU)
  | 'hetzner-hel1' // Helsinki, FI (Wholesale EU)
  | 'ovh-gra3';    // Gravelines, FR (Wholesale EU DR)

export interface PlanLimits {
  vCpu: number;            // vCPU units (e.g. 0.5, 1, 2, 4)
  ramMb: number;           // Megabytes of RAM
  storageGb: number;       // Gigabytes of disk storage
  maxConnections: number;  // Max concurrent connections
  priceMonthly: number;    // USD monthly base price
  meteredStoragePerGb: number; // USD per GB overage
}

export const DEFAULT_USD_TO_INR_RATE = 87;

export interface ExchangeRateResponse {
  rate: number;
  source: 'live' | 'fallback';
  fetchedAt: string;
}

export function formatInrPrice(usdPrice: number, rate: number = DEFAULT_USD_TO_INR_RATE): string {
  const inr = Math.round(usdPrice * rate);
  return `₹${inr.toLocaleString('en-IN')}`;
}

export function canUseCustomDomain(plan: PlanTier): boolean {
  return plan === 'builder' || plan === 'pro' || plan === 'scale';
}

export const STARTER_AUTO_SLEEP_HOURS = 48;

export function shouldStarterAutoSleep(
  tenant: Pick<Tenant, 'plan' | 'status' | 'lastActiveAt' | 'createdAt'>,
  now: Date = new Date()
): boolean {
  if (tenant.plan !== 'starter' || tenant.status !== 'active') return false;
  const lastActivity = new Date(tenant.lastActiveAt || tenant.createdAt).getTime();
  if (isNaN(lastActivity)) return false;
  const diffHours = (now.getTime() - lastActivity) / (1000 * 60 * 60);
  return diffHours >= STARTER_AUTO_SLEEP_HOURS;
}

export const PLAN_TIERS: Record<PlanTier, PlanLimits> = {
  starter: {
    vCpu: 0.5,
    ramMb: 512,
    storageGb: 1,
    maxConnections: 50,
    priceMonthly: 0,
    meteredStoragePerGb: 0.15,
  },
  builder: {
    vCpu: 1.0,
    ramMb: 2048,
    storageGb: 10,
    maxConnections: 500,
    priceMonthly: 15,
    meteredStoragePerGb: 0.10,
  },
  pro: {
    vCpu: 2.0,
    ramMb: 4096,
    storageGb: 50,
    maxConnections: 2000,
    priceMonthly: 35,
    meteredStoragePerGb: 0.08,
  },
  scale: {
    vCpu: 4.0,
    ramMb: 8192,
    storageGb: 200,
    maxConnections: 10000,
    priceMonthly: 120,
    meteredStoragePerGb: 0.05,
  },
};

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'owner' | 'admin' | 'developer' | 'viewer';
  avatarUrl?: string;
  createdAt: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  plan: PlanTier;
  razorpayCustomerId?: string;
  razorpaySubscriptionId?: string;
  createdAt: string;
}

export interface Tenant {
  id: string;
  organizationId: string;
  name: string;
  slug: string;             // Subdomain: {slug}.slatebase.dev
  region: CloudRegion;
  plan: PlanTier;
  status: TenantStatus;
  customDomain?: string;
  appwriteProjectId: string;
  appwriteApiKey: string;
  endpointUrl: string;
  websocketUrl: string;
  containerNetwork: string;
  containerId?: string;
  resources: PlanLimits;
  lastActiveAt?: string;
  sleepingSince?: string;
  consecutiveHealthFailures?: number;
  healthAlertSentAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApiKey {
  id: string;
  tenantId: string;
  name: string;
  keyPrefix: string;       // First 8 chars e.g. "sb_live_a1b2..."
  keyHash: string;
  scopes: Array<'auth' | 'database' | 'storage' | 'functions' | 'realtime'>;
  lastUsedAt?: string;
  createdAt: string;
}

export interface TelemetryMetric {
  id: string;
  tenantId: string;
  timestamp: string;
  requestsPerSecond: number;
  cpuPercent: number;
  memoryMb: number;
  storageBytes: number;
  activeConnections: number;
  databaseReads: number;
  databaseWrites: number;
}

export interface TenantLog {
  id: string;
  tenantId: string;
  level: 'info' | 'warn' | 'error' | 'debug';
  service: 'appwrite' | 'mariadb' | 'redis' | 'executor' | 'traefik';
  message: string;
  timestamp: string;
}

export interface BackupRecord {
  id: string;
  tenantId: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  sizeBytes: number;
  storageTarget: 'hetzner-b2' | 'backblaze-s3';
  downloadUrl?: string;
  createdAt: string;
}

/**
 * PostgreSQL DDL Schema representation for control-plane DB
 */
export const POSTGRES_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  role VARCHAR(32) DEFAULT 'owner',
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS organizations (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(128) UNIQUE NOT NULL,
  owner_id VARCHAR(64) REFERENCES users(id),
  plan VARCHAR(32) DEFAULT 'starter',
  razorpay_customer_id VARCHAR(255),
  razorpay_subscription_id VARCHAR(255),
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS tenants (
  id VARCHAR(64) PRIMARY KEY,
  organization_id VARCHAR(64) REFERENCES organizations(id),
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(128) UNIQUE NOT NULL,
  region VARCHAR(64) NOT NULL,
  plan VARCHAR(32) NOT NULL,
  status VARCHAR(32) DEFAULT 'pending',
  custom_domain VARCHAR(255),
  appwrite_project_id VARCHAR(64) NOT NULL,
  appwrite_api_key TEXT NOT NULL,
  endpoint_url TEXT NOT NULL,
  websocket_url TEXT NOT NULL,
  container_network VARCHAR(128) NOT NULL,
  container_id VARCHAR(128),
  resources JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS api_keys (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) REFERENCES tenants(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  key_prefix VARCHAR(32) NOT NULL,
  key_hash TEXT NOT NULL,
  scopes JSONB NOT NULL,
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS telemetry_metrics (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) REFERENCES tenants(id) ON DELETE CASCADE,
  timestamp TIMESTAMPTZ NOT NULL,
  requests_per_second REAL NOT NULL,
  cpu_percent REAL NOT NULL,
  memory_mb REAL NOT NULL,
  storage_bytes BIGINT NOT NULL,
  active_connections INT NOT NULL,
  database_reads INT NOT NULL,
  database_writes INT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_telemetry_tenant_time ON telemetry_metrics(tenant_id, timestamp DESC);
`;
