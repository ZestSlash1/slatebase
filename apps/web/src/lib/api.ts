import {
  Tenant,
  PlanTier,
  CloudRegion,
  PlanLimits,
  TelemetryMetric,
  TenantLog,
  DEFAULT_USD_TO_INR_RATE,
  ExchangeRateResponse,
  db
} from '@slatebase/db';

export const PROVISIONING_API_URL =
  process.env.NEXT_PUBLIC_PROVISIONING_API_URL || 'http://localhost:4050';

export interface BillingOrderResponse {
  orderId: string;
  amount: number; // in paise
  currency: string;
  priceMonthlyUsd: number;
  exchangeRateUsed: number;
  keyId?: string;
  customerEmail: string;
  notes: Record<string, string>;
}

export interface TenantStatusResponse {
  tenant: Tenant;
  containers: Array<{
    service: string;
    containerId: string;
    status: 'running' | 'paused' | 'stopped' | 'error';
    health: 'healthy' | 'starting' | 'unhealthy';
    memoryUsageMb: number;
    memoryLimitMb: number;
    cpuPercent: number;
    cpuLimit: number;
  }>;
  resourceQuotas: PlanLimits;
}

/**
 * Helper to execute JSON fetch with a configurable timeout
 */
async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    clearTimeout(id);
    return response;
  } catch (err) {
    clearTimeout(id);
    throw err;
  }
}

/**
 * Fetch list of all active tenant stacks
 */
export async function fetchTenants(): Promise<{ tenants: Tenant[]; isLiveBackend: boolean }> {
  try {
    const res = await fetchWithTimeout(`${PROVISIONING_API_URL}/api/tenants`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      return { tenants: data.tenants || [], isLiveBackend: true };
    }
  } catch {
    // Backend offline or unreachable — fallback to in-memory store for dev resilience
  }

  return { tenants: db.getTenants(), isLiveBackend: false };
}

/**
 * Fetch status and container health for a specific tenant
 */
export async function fetchTenantStatus(slug: string): Promise<TenantStatusResponse> {
  const res = await fetchWithTimeout(`${PROVISIONING_API_URL}/api/tenants/${encodeURIComponent(slug)}/status`, {
    cache: 'no-store',
  });

  if (!res.ok) {
    if (res.status === 404) {
      throw new Error(`Tenant stack '${slug}' was not found`);
    }
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Failed to fetch status for '${slug}' (HTTP ${res.status})`);
  }

  return res.json();
}

/**
 * Fetch telemetry metrics stream for a tenant
 */
export async function fetchTenantMetrics(slug: string): Promise<TelemetryMetric[]> {
  try {
    const res = await fetchWithTimeout(`${PROVISIONING_API_URL}/api/tenants/${encodeURIComponent(slug)}/metrics`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      return data.metrics || [];
    }
  } catch {
    // Fallback if backend unreachable
  }

  const tenant = db.getTenantBySlug(slug);
  return db.getTelemetry(tenant?.id || slug);
}

/**
 * Fetch container logs for a tenant
 */
export async function fetchTenantLogs(slug: string): Promise<TenantLog[]> {
  try {
    const res = await fetchWithTimeout(`${PROVISIONING_API_URL}/api/tenants/${encodeURIComponent(slug)}/logs`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      return data.logs || [];
    }
  } catch {
    // Fallback if backend unreachable
  }

  const tenant = db.getTenantBySlug(slug);
  return db.getLogs(tenant?.id || slug);
}

/**
 * Create a Razorpay checkout order for paid plans (§3)
 */
export async function createBillingOrder(params: {
  tenantName: string;
  tenantSlug: string;
  plan: PlanTier;
  region: CloudRegion;
  customerEmail?: string;
}): Promise<BillingOrderResponse> {
  const res = await fetchWithTimeout(`${PROVISIONING_API_URL}/api/billing/create-order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Failed to create billing order (HTTP ${res.status})`);
  }

  return res.json();
}

/**
 * Directly provision a tenant stack (Used for free Starter $0 plan or direct provisioning)
 */
export async function provisionTenant(params: {
  name: string;
  slug: string;
  plan: PlanTier;
  region: CloudRegion;
  organizationId?: string;
}): Promise<{ message: string; tenant: Tenant }> {
  const res = await fetchWithTimeout(`${PROVISIONING_API_URL}/api/tenants/provision`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Failed to provision tenant stack (HTTP ${res.status})`);
  }

  return res.json();
}

/**
 * Suspend a running tenant stack
 */
export async function suspendTenant(slug: string): Promise<{ message: string }> {
  const res = await fetchWithTimeout(`${PROVISIONING_API_URL}/api/tenants/${encodeURIComponent(slug)}/suspend`, {
    method: 'POST',
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Failed to suspend tenant (HTTP ${res.status})`);
  }

  return res.json();
}

/**
 * Resume a suspended tenant stack
 */
export async function resumeTenant(slug: string): Promise<{ message: string }> {
  const res = await fetchWithTimeout(`${PROVISIONING_API_URL}/api/tenants/${encodeURIComponent(slug)}/resume`, {
    method: 'POST',
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Failed to resume tenant (HTTP ${res.status})`);
  }

  return res.json();
}

/**
 * Teardown and delete a tenant stack
 */
export async function deleteTenant(slug: string): Promise<{ message: string }> {
  const res = await fetchWithTimeout(`${PROVISIONING_API_URL}/api/tenants/${encodeURIComponent(slug)}`, {
    method: 'DELETE',
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Failed to delete tenant (HTTP ${res.status})`);
  }

  return res.json();
}

/**
 * Fetch real-time USD to INR exchange rate from provisioning service
 */
export async function fetchExchangeRate(): Promise<ExchangeRateResponse> {
  try {
    const res = await fetchWithTimeout(`${PROVISIONING_API_URL}/api/billing/exchange-rate`, {
      cache: 'no-store',
    });
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // Fallback if service unreachable
  }
  return {
    rate: DEFAULT_USD_TO_INR_RATE,
    source: 'fallback',
    fetchedAt: new Date().toISOString(),
  };
}

/**
 * Save or unlink custom domain for a tenant stack (gated to Builder+)
 */
export async function saveCustomDomain(slug: string, customDomain?: string): Promise<{ message: string; tenant: Tenant }> {
  const res = await fetchWithTimeout(`${PROVISIONING_API_URL}/api/tenants/${encodeURIComponent(slug)}/custom-domain`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customDomain }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Failed to update custom domain (HTTP ${res.status})`);
  }

  return res.json();
}

/**
 * Put a tenant stack to sleep (stops containers, preserves storage)
 */
export async function sleepTenant(slug: string): Promise<{ message: string; tenant: Tenant }> {
  const res = await fetchWithTimeout(`${PROVISIONING_API_URL}/api/tenants/${encodeURIComponent(slug)}/sleep`, {
    method: 'POST',
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Failed to put tenant to sleep (HTTP ${res.status})`);
  }

  return res.json();
}

/**
 * Wake a sleeping tenant stack
 */
export async function wakeTenant(slug: string): Promise<{ message: string; tenant: Tenant }> {
  const res = await fetchWithTimeout(`${PROVISIONING_API_URL}/api/tenants/${encodeURIComponent(slug)}/wake`, {
    method: 'POST',
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Failed to wake tenant (HTTP ${res.status})`);
  }

  return res.json();
}
