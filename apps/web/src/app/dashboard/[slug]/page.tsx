'use client';

import React, { useState, use } from 'react';
import Link from 'next/link';
import {
  Activity,
  Key,
  Copy,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Server,
  Zap,
  ArrowUpRight,
  Database,
  Users,
  HardDrive,
  Cpu
} from 'lucide-react';
import { db, Tenant } from '@slatebase/db';
import { Button, Badge, Card, CardHeader, CardTitle, CardDescription, CardContent } from '@slatebase/ui';
import { DashboardSidebar } from '../../../components/DashboardSidebar';
import { DashboardHeader } from '../../../components/DashboardHeader';
import { TelemetryChart } from '../../../components/TelemetryChart';

export default function ProjectOverviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const unwrappedParams = use(params);
  const slug = unwrappedParams.slug;
  const tenant = db.getTenantBySlug(slug) || db.getTenants()[0];
  const allTenants = db.getTenants();
  const metrics = db.getTelemetry(tenant.id);

  const [copiedKey, setCopiedKey] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [metricTab, setMetricTab] = useState<'requests' | 'cpu' | 'memory' | 'connections'>('requests');

  const handleCopyKey = () => {
    navigator.clipboard.writeText(tenant.appwriteApiKey);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  return (
    <div className="flex min-h-screen bg-[#0A0A0B]">
      <DashboardSidebar currentTenant={tenant} allTenants={allTenants} />

      <div className="flex-1 flex flex-col min-w-0">
        <DashboardHeader tenant={tenant} />

        <main className="p-6 lg:p-8 space-y-8 max-w-7xl">
          {/* Quick Metrics Header Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-4">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Active Query Load</span>
                <Activity className="w-4 h-4 text-indigo-400" />
              </div>
              <div className="mt-2 text-2xl font-bold font-mono text-white">
                {metrics[metrics.length - 1].requestsPerSecond} <span className="text-xs text-zinc-500 font-sans">req/s</span>
              </div>
              <div className="text-[11px] text-emerald-400 font-mono mt-1 flex items-center gap-1">
                <span>↑ 4.2%</span> <span className="text-zinc-500">vs last hour</span>
              </div>
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Dedicated CPU Load</span>
                <Cpu className="w-4 h-4 text-teal-400" />
              </div>
              <div className="mt-2 text-2xl font-bold font-mono text-white">
                {metrics[metrics.length - 1].cpuPercent}%
              </div>
              <div className="text-[11px] text-zinc-400 font-mono mt-1">
                Limit: {tenant.resources.vCpu} vCPU
              </div>
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Memory Allocation</span>
                <Server className="w-4 h-4 text-purple-400" />
              </div>
              <div className="mt-2 text-2xl font-bold font-mono text-white">
                {metrics[metrics.length - 1].memoryMb} <span className="text-xs text-zinc-500 font-sans">MB</span>
              </div>
              <div className="text-[11px] text-zinc-400 font-mono mt-1">
                Max: {tenant.resources.ramMb} MB
              </div>
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Realtime WebSockets</span>
                <Zap className="w-4 h-4 text-amber-400" />
              </div>
              <div className="mt-2 text-2xl font-bold font-mono text-white">
                {metrics[metrics.length - 1].activeConnections} <span className="text-xs text-zinc-500 font-sans">conns</span>
              </div>
              <div className="text-[11px] text-zinc-400 font-mono mt-1">
                Quota: {tenant.resources.maxConnections}
              </div>
            </Card>
          </div>

          {/* Real-time Telemetry Graph Card */}
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <CardTitle>Telemetry & Ingress Volume</CardTitle>
                <CardDescription>
                  Live request metrics measured at the Traefik reverse proxy and Appwrite container edge.
                </CardDescription>
              </div>

              {/* Metric Tab Selector */}
              <div className="flex items-center bg-zinc-900/80 p-0.5 rounded-lg border border-white/10 text-xs">
                {(['requests', 'cpu', 'memory', 'connections'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setMetricTab(t)}
                    className={`px-3 py-1 rounded-md font-medium capitalize text-xs transition-all ${
                      metricTab === t ? 'bg-indigo-600 text-white shadow-sm' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </CardHeader>

            <CardContent>
              <TelemetryChart metrics={metrics} type={metricTab} height={180} />
            </CardContent>
          </Card>

          {/* Credentials Card & Quick Actions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* API Credentials */}
            <Card className="lg:col-span-7">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>API Access Credentials</CardTitle>
                    <CardDescription>
                      Use these credentials in your client or server applications.
                    </CardDescription>
                  </div>
                  <Badge variant="teal" dot>Live Production Key</Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <div>
                  <span className="text-[11px] text-zinc-400 block mb-1">API Base URL</span>
                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#16161C] border border-white/[0.08] font-mono text-xs text-zinc-200">
                    <span>{tenant.endpointUrl}</span>
                    <button
                      onClick={() => navigator.clipboard.writeText(tenant.endpointUrl)}
                      className="text-zinc-400 hover:text-white transition-colors"
                      title="Copy URL"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <span className="text-[11px] text-zinc-400 block mb-1">Project ID</span>
                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#16161C] border border-white/[0.08] font-mono text-xs text-zinc-200">
                    <span>{tenant.appwriteProjectId}</span>
                    <button
                      onClick={() => navigator.clipboard.writeText(tenant.appwriteProjectId)}
                      className="text-zinc-400 hover:text-white transition-colors"
                      title="Copy Project ID"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[11px] text-zinc-400">Master Secret API Key</span>
                    <button
                      onClick={() => setShowKey(!showKey)}
                      className="text-[11px] text-zinc-400 hover:text-zinc-200 flex items-center gap-1"
                    >
                      {showKey ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      <span>{showKey ? 'Hide' : 'Reveal'}</span>
                    </button>
                  </div>
                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#16161C] border border-white/[0.08] font-mono text-xs text-zinc-200">
                    <span>{showKey ? tenant.appwriteApiKey : 'sb_live_••••••••••••••••••••••••••••••••'}</span>
                    <button
                      onClick={handleCopyKey}
                      className="text-zinc-400 hover:text-white transition-colors flex items-center gap-1"
                      title="Copy Key"
                    >
                      {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Quick Service Links */}
            <Card className="lg:col-span-5 flex flex-col justify-between">
              <CardHeader>
                <CardTitle>Console Modules</CardTitle>
                <CardDescription>Instant access to backend primitives</CardDescription>
              </CardHeader>

              <CardContent className="space-y-2">
                <Link
                  href={`/dashboard/${tenant.slug}/database`}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-[#16161C] border border-white/[0.04] hover:border-white/10 text-xs transition-colors group"
                >
                  <div className="flex items-center gap-2.5">
                    <Database className="w-4 h-4 text-teal-400" />
                    <span className="text-zinc-200 font-medium">Document Database & Collections</span>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-white transition-colors" />
                </Link>

                <Link
                  href={`/dashboard/${tenant.slug}/auth`}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-[#16161C] border border-white/[0.04] hover:border-white/10 text-xs transition-colors group"
                >
                  <div className="flex items-center gap-2.5">
                    <Users className="w-4 h-4 text-indigo-400" />
                    <span className="text-zinc-200 font-medium">User Directory & OAuth Providers</span>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-white transition-colors" />
                </Link>

                <Link
                  href={`/dashboard/${tenant.slug}/storage`}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-[#16161C] border border-white/[0.04] hover:border-white/10 text-xs transition-colors group"
                >
                  <div className="flex items-center gap-2.5">
                    <HardDrive className="w-4 h-4 text-purple-400" />
                    <span className="text-zinc-200 font-medium">S3-Compatible Storage Buckets</span>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-white transition-colors" />
                </Link>

                <Link
                  href={`/dashboard/${tenant.slug}/functions`}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-[#16161C] border border-white/[0.04] hover:border-white/10 text-xs transition-colors group"
                >
                  <div className="flex items-center gap-2.5">
                    <Cpu className="w-4 h-4 text-amber-400" />
                    <span className="text-zinc-200 font-medium">Serverless Functions Editor</span>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-white transition-colors" />
                </Link>
              </CardContent>

              <div className="p-5 pt-0">
                <Link href={`/dashboard/${tenant.slug}/logs`}>
                  <Button variant="outline" size="sm" className="w-full text-xs">
                    View Live Container Log Stream
                  </Button>
                </Link>
              </div>
            </Card>
          </div>
        </main>
      </div>
    </div>
  );
}
