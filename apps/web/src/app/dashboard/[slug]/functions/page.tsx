'use client';

import React, { useState, useEffect, use } from 'react';
import {
  Play,
  Save,
  Terminal,
  FileCode
} from 'lucide-react';
import { db, Tenant } from '@slatebase/db';
import {
  Button,
  Badge
} from '@slatebase/ui';
import { DashboardSidebar } from '../../../../components/DashboardSidebar';
import { DashboardHeader } from '../../../../components/DashboardHeader';
import { fetchTenantStatus, fetchTenants } from '../../../../lib/api';

export default function FunctionsConsolePage({ params }: { params: Promise<{ slug: string }> }) {
  const unwrappedParams = use(params);
  const slug = unwrappedParams.slug;
  const [tenant, setTenant] = useState<Tenant>(() => db.getTenantBySlug(slug) || db.getTenants()[0]);
  const [allTenants, setAllTenants] = useState<Tenant[]>(() => db.getTenants());

  useEffect(() => {
    async function loadData() {
      try {
        const [statusData, tenantsData] = await Promise.all([
          fetchTenantStatus(slug).catch(() => null),
          fetchTenants().catch(() => ({ tenants: db.getTenants(), isLiveBackend: false })),
        ]);
        if (statusData?.tenant) setTenant(statusData.tenant);
        if (tenantsData?.tenants) setAllTenants(tenantsData.tenants);
      } catch {
        // Fallback
      }
    }
    loadData();
  }, [slug]);

  const [activeFunc, setActiveFunc] = useState('stripe-webhook');
  const [runtime, setRuntime] = useState<'node-22' | 'python-3.12' | 'deno-2.0'>('node-22');
  const [code, setCode] = useState(`import { Client, Databases } from 'node-appwrite';

export default async ({ req, res, log, error }: any) => {
  log("Received incoming Stripe webhook event");
  
  if (req.method !== 'POST') {
    return res.json({ error: "Method not allowed" }, 405);
  }

  const payload = req.bodyJson;
  log(\`Event type: \${payload.type || 'payment_intent.succeeded'}\`);

  // Process subscription status
  return res.json({
    status: "success",
    processedAt: new Date().toISOString(),
    event: payload.type || 'test_event'
  });
};`);

  const [executing, setExecuting] = useState(false);
  const [execLogs, setExecLogs] = useState<string[]>([]);
  const [lastExecutionTime, setLastExecutionTime] = useState<number | null>(null);

  const functions = [
    { id: 'stripe-webhook', name: 'stripe-webhook', runtime: 'Node.js 22', status: 'Active', trigger: 'HTTP POST' },
    { id: 'send-welcome-email', name: 'send-welcome-email', runtime: 'Python 3.12', status: 'Active', trigger: 'Event: user.create' },
    { id: 'resize-avatar-image', name: 'resize-avatar-image', runtime: 'Deno 2.0', status: 'Active', trigger: 'Storage: bucket.create' },
  ];

  const handleExecute = () => {
    setExecuting(true);
    setExecLogs(['[EXEC] Initializing sandboxed OpenRuntimes container...', '[EXEC] Parsing request headers & JSON payload...']);

    setTimeout(() => {
      const duration = Math.floor(Math.random() * 25 + 12);
      setLastExecutionTime(duration);
      setExecLogs((prev) => [
        ...prev,
        `[LOG] Event type: payment_intent.succeeded`,
        `[LOG] Database order updated for tenant [${slug}]`,
        `[EXEC] Function finished in ${duration}ms (Status: 200 OK)`,
        `[RESPONSE] {"status":"success","processedAt":"${new Date().toISOString()}"}`,
      ]);
      setExecuting(false);
    }, 600);
  };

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
                <h1 className="text-xl font-bold tracking-tight text-white">Serverless Functions</h1>
                <Badge variant="teal">OpenRuntimes Sandboxed Containers</Badge>
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                Sub-millisecond cold starts on dedicated Docker sockets with Node.js, Python, and Deno runtimes.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={handleExecute}
                isLoading={executing}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Test Execute</span>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Functions List */}
            <div className="lg:col-span-3 space-y-3">
              <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider font-mono flex items-center justify-between">
                <span>Functions</span>
                <span className="text-[10px] text-zinc-600">{functions.length} Total</span>
              </div>

              <div className="space-y-1.5">
                {functions.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setActiveFunc(f.id)}
                    className={`w-full p-3 rounded-xl text-left border transition-all ${
                      activeFunc === f.id
                        ? 'bg-[#181822] border-indigo-500/50 shadow-sm'
                        : 'bg-[#121216] border-white/[0.04] hover:border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white font-mono">{f.name}</span>
                      <Badge variant="success" dot className="text-[9px]">
                        {f.status}
                      </Badge>
                    </div>
                    <div className="text-[10px] text-zinc-500 font-mono mt-1">
                      {f.runtime} · {f.trigger}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Code Editor & Execution Panel */}
            <div className="lg:col-span-9 space-y-4">
              {/* Editor Shell */}
              <div className="rounded-xl bg-[#0E0E12] border border-white/10 overflow-hidden shadow-2xl">
                {/* Editor Top Bar */}
                <div className="px-4 py-2.5 bg-[#141418] border-b border-white/[0.08] flex items-center justify-between">
                  <div className="flex items-center gap-2 font-mono text-xs text-zinc-300">
                    <FileCode className="w-4 h-4 text-indigo-400" />
                    <span>index.ts</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <select
                      value={runtime}
                      onChange={(e) => setRuntime(e.target.value as 'node-22' | 'python-3.12' | 'deno-2.0')}
                      className="bg-[#1A1A22] text-xs font-mono text-zinc-300 border border-white/10 rounded px-2 py-1 focus:outline-none"
                    >
                      <option value="node-22">Node.js 22 LTS</option>
                      <option value="python-3.12">Python 3.12</option>
                      <option value="deno-2.0">Deno 2.0</option>
                    </select>

                    <Button variant="ghost" size="sm" className="h-7 text-xs text-zinc-400 hover:text-white">
                      <Save className="w-3.5 h-3.5 mr-1" />
                      <span>Save</span>
                    </Button>
                  </div>
                </div>

                {/* Monaco / Code Textarea */}
                <div className="p-4 bg-[#0A0A0C]">
                  <textarea
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    rows={12}
                    className="w-full bg-transparent font-mono text-xs text-zinc-200 leading-relaxed resize-none focus:outline-none"
                    spellCheck={false}
                  />
                </div>

                {/* Execution Output Stream */}
                <div className="border-t border-white/[0.08] bg-[#0A0A0D] p-4">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/[0.04]">
                    <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-400">
                      <Terminal className="w-3.5 h-3.5" />
                      <span>Execution Console</span>
                    </div>

                    {lastExecutionTime && (
                      <span className="text-[10px] font-mono text-emerald-400">
                        Executed in {lastExecutionTime}ms
                      </span>
                    )}
                  </div>

                  <div className="font-mono text-[11px] space-y-1 text-zinc-400 min-h-[70px]">
                    {execLogs.length === 0 ? (
                      <span className="text-zinc-600">Click &apos;Test Execute&apos; to invoke this function in a sandbox...</span>
                    ) : (
                      execLogs.map((log, i) => (
                        <div key={i} className={log.includes('RESPONSE') ? 'text-teal-300 font-semibold' : ''}>
                          {log}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
