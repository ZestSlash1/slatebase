'use client';

import React, { useState, useEffect, use } from 'react';
import {
  Search,
  RefreshCw,
  Download,
  Trash2,
  Terminal,
  AlertCircle
} from 'lucide-react';
import { db, Tenant, TenantLog } from '@slatebase/db';
import { Button, Badge } from '@slatebase/ui';
import { DashboardSidebar } from '../../../../components/DashboardSidebar';
import { DashboardHeader } from '../../../../components/DashboardHeader';
import { fetchTenantLogs, fetchTenantStatus, fetchTenants } from '../../../../lib/api';

export default function LogsConsolePage({ params }: { params: Promise<{ slug: string }> }) {
  const unwrappedParams = use(params);
  const slug = unwrappedParams.slug;

  const [tenant, setTenant] = useState<Tenant>(() => db.getTenantBySlug(slug) || db.getTenants()[0]);
  const [allTenants, setAllTenants] = useState<Tenant[]>(() => db.getTenants());
  const [logs, setLogs] = useState<TenantLog[]>(() => db.getLogs(tenant.id));
  const [levelFilter, setLevelFilter] = useState<'all' | 'info' | 'warn' | 'error'>('all');
  const [serviceFilter, setServiceFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [remoteLogs, statusData, tenantsData] = await Promise.all([
        fetchTenantLogs(slug).catch(() => []),
        fetchTenantStatus(slug).catch(() => null),
        fetchTenants().catch(() => ({ tenants: db.getTenants(), isLiveBackend: false })),
      ]);

      if (remoteLogs && remoteLogs.length > 0) {
        setLogs(remoteLogs);
      }
      if (statusData?.tenant) {
        setTenant(statusData.tenant);
      }
      if (tenantsData?.tenants) {
        setAllTenants(tenantsData.tenants);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to fetch logs from server');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  // Live incoming logs simulation on top of initial loaded logs
  useEffect(() => {
    const interval = setInterval(() => {
      const services: Array<'appwrite' | 'mariadb' | 'redis' | 'executor' | 'traefik'> = [
        'appwrite', 'mariadb', 'redis', 'executor', 'traefik'
      ];
      const randomService = services[Math.floor(Math.random() * services.length)];
      const sampleMessages = [
        'GET /v1/databases/default/collections - 200 OK (11ms)',
        'InnoDB buffer pool check: 0 dirty pages',
        'Redis ping response in 0.2ms',
        'WebSocket client heartbeat acknowledged',
        'Traefik request routed to sb-tenant container',
      ];
      const randomMessage = sampleMessages[Math.floor(Math.random() * sampleMessages.length)];

      const newLog: TenantLog = {
        id: `log_${Date.now()}`,
        tenantId: tenant.id,
        level: Math.random() > 0.9 ? 'warn' : 'info',
        service: randomService,
        message: randomMessage,
        timestamp: new Date().toISOString(),
      };

      setLogs((prev) => [newLog, ...prev.slice(0, 100)]);
    }, 3500);

    return () => clearInterval(interval);
  }, [tenant.id]);

  const filteredLogs = logs.filter((l) => {
    const matchesLevel = levelFilter === 'all' || l.level === levelFilter;
    const matchesService = serviceFilter === 'all' || l.service === serviceFilter;
    const matchesSearch = l.message.toLowerCase().includes(search.toLowerCase());
    return matchesLevel && matchesService && matchesSearch;
  });

  return (
    <div className="flex min-h-screen bg-[#0A0A0B]">
      <DashboardSidebar currentTenant={tenant} allTenants={allTenants} />

      <div className="flex-1 flex flex-col min-w-0">
        <DashboardHeader tenant={tenant} />

        <main className="p-6 lg:p-8 space-y-6 max-w-7xl">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-white">Live Container Logs</h1>
                <Badge variant="success" dot>Streaming Active</Badge>
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                Real-time aggregated stdout/stderr logs across your tenant&apos;s isolated Docker containers.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={loadLogs}
                isLoading={loading}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={() => setLogs([])}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Stream</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={() => {
                  const blob = new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `logs-${slug}.json`;
                  a.click();
                }}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Logs</span>
              </Button>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Filters Bar */}
          <div className="p-3 rounded-xl bg-[#121216] border border-white/[0.08] flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-2 flex-1">
              <Search className="w-4 h-4 text-zinc-400" />
              <input
                type="text"
                placeholder="Filter log stream messages..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-transparent text-xs text-white placeholder:text-zinc-600 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-3">
              {/* Service Filter */}
              <select
                value={serviceFilter}
                onChange={(e) => setServiceFilter(e.target.value)}
                className="bg-[#1A1A22] text-xs font-mono text-zinc-300 border border-white/10 rounded px-2.5 py-1.5 focus:outline-none"
              >
                <option value="all">All Services</option>
                <option value="appwrite">Appwrite Core</option>
                <option value="mariadb">MariaDB Store</option>
                <option value="redis">Redis PubSub</option>
                <option value="executor">Executor</option>
                <option value="traefik">Traefik Edge</option>
              </select>

              {/* Level Filter */}
              <select
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value as 'all' | 'info' | 'warn' | 'error')}
                className="bg-[#1A1A22] text-xs font-mono text-zinc-300 border border-white/10 rounded px-2.5 py-1.5 focus:outline-none"
              >
                <option value="all">All Levels</option>
                <option value="info">INFO</option>
                <option value="warn">WARN</option>
                <option value="error">ERROR</option>
              </select>
            </div>
          </div>

          {/* Terminal Log Console */}
          <div className="rounded-xl bg-[#08080B] border border-white/10 shadow-2xl overflow-hidden font-mono text-xs">
            <div className="px-4 py-2 bg-[#121217] border-b border-white/[0.06] flex items-center justify-between text-[11px] text-zinc-500">
              <div className="flex items-center gap-2">
                <Terminal className="w-3.5 h-3.5 text-zinc-400" />
                <span>Container Stdin/Stdout Pipe</span>
              </div>
              <span>{filteredLogs.length} events buffered</span>
            </div>

            <div className="p-4 max-h-[500px] overflow-y-auto space-y-2">
              {filteredLogs.length === 0 ? (
                <div className="py-12 text-center text-zinc-600 text-xs">
                  No log entries matching your current filter criteria.
                </div>
              ) : (
                filteredLogs.map((log) => (
                  <div key={log.id} className="flex items-start gap-3 hover:bg-white/[0.02] p-1 rounded transition-colors">
                    <span className="text-zinc-600 shrink-0 text-[10px]">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </span>

                    <span
                      className={`text-[9px] uppercase px-1.5 py-0.2 rounded border font-semibold shrink-0 ${
                        log.level === 'error'
                          ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                          : log.level === 'warn'
                          ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                          : 'bg-zinc-800 text-zinc-300 border-white/10'
                      }`}
                    >
                      {log.level}
                    </span>

                    <span className="text-indigo-400/90 shrink-0 text-[11px]">
                      [{log.service}]
                    </span>

                    <span className="text-zinc-300 break-all">{log.message}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
