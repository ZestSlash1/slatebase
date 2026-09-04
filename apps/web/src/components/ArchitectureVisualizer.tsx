'use client';

import React, { useState } from 'react';
import { Server, Shield, Network, Cpu, Database, Cloud, ArrowDown, HardDrive, Archive } from 'lucide-react';
import { Badge } from '@slatebase/ui';
import { PLAN_TIERS } from '@slatebase/db';

export const ArchitectureVisualizer: React.FC = () => {
  const [activeTier, setActiveTier] = useState<'starter' | 'builder' | 'pro'>('builder');
  const [selectedNode, setSelectedNode] = useState<string>('cloudflare');

  const tierSpecs = {
    starter: {
      vcpu: `${PLAN_TIERS.starter.vCpu} Shared`,
      ram: `${PLAN_TIERS.starter.ramMb} MB`,
      conns: `${PLAN_TIERS.starter.maxConnections}`,
      storage: `${PLAN_TIERS.starter.storageGb} GB`,
      price: `$${PLAN_TIERS.starter.priceMonthly} / mo`,
    },
    builder: {
      vcpu: `${PLAN_TIERS.builder.vCpu.toFixed(1)} Dedicated`,
      ram: `${Math.round(PLAN_TIERS.builder.ramMb / 1024)} GB`,
      conns: `${PLAN_TIERS.builder.maxConnections}`,
      storage: `${PLAN_TIERS.builder.storageGb} GB`,
      price: `$${PLAN_TIERS.builder.priceMonthly} / mo`,
    },
    pro: {
      vcpu: `${PLAN_TIERS.pro.vCpu.toFixed(1)} Dedicated`,
      ram: `${Math.round(PLAN_TIERS.pro.ramMb / 1024)} GB`,
      conns: `${PLAN_TIERS.pro.maxConnections.toLocaleString()}`,
      storage: `${PLAN_TIERS.pro.storageGb} GB`,
      price: `$${PLAN_TIERS.pro.priceMonthly} / mo`,
    },
  };

  const nodeDetails: Record<string, { title: string; desc: string; metrics: string }> = {
    cloudflare: {
      title: 'Cloudflare Edge & Outbound Tunnel',
      desc: 'All ingress routes via Cloudflare Anycast edge with automated DDoS protection and edge TLS 1.3. A persistent outbound-only cloudflared tunnel traverses CGNAT without exposing residential host IPs or opening inbound ports.',
      metrics: 'Zero Inbound Open Ports · Edge TLS 1.3 · Anycast DDoS Mitigation',
    },
    traefik: {
      title: 'Traefik v3 Edge Proxy',
      desc: 'Receives decrypted ingress from the local Cloudflare tunnel and dynamically routes subdomains (*.slatebase.dev) to isolated tenant Docker bridge networks with zero-downtime reconfiguration.',
      metrics: 'Latency: < 0.8ms · Dynamic Docker Discovery · SNI Routing',
    },
    appwrite: {
      title: 'Appwrite Core Engine',
      desc: 'Single-tenant open-source BaaS pod exposing Document DB APIs, Session/JWT Auth, Realtime WebSockets, and S3-compatible asset pipelines.',
      metrics: `Allocated: ${tierSpecs[activeTier].vcpu} · ${tierSpecs[activeTier].ram} RAM`,
    },
    mariadb: {
      title: 'Dedicated Tenant MariaDB',
      desc: 'Independent database container per tenant. Guaranteed physical isolation with zero shared tables, no cross-tenant query contamination, and dedicated InnoDB cache.',
      metrics: `Max Conns: ${tierSpecs[activeTier].conns} · Dedicated Volume · UTF8mb4`,
    },
    executor: {
      title: 'OpenRuntimes Serverless Executor',
      desc: 'Sandboxed function runner with sub-millisecond execution for Node.js 22, Python 3.12, and Deno with isolated Docker socket sandboxing.',
      metrics: 'Isolated Cgroups · 900s Timeout · Sub-ms Warm Starts',
    },
    minio: {
      title: 'Self-Hosted MinIO Object Storage',
      desc: 'Local high-performance S3-compatible object storage for file uploads and assets. Delivers multi-gigabit NVMe read/write speeds with zero cloud egress bandwidth billing.',
      metrics: `Capacity: ${tierSpecs[activeTier].storage} · S3 Protocol · Zero Egress Fees`,
    },
    backups: {
      title: 'Off-Site Backblaze B2 Backups',
      desc: 'Automated nightly AES-256 encrypted database dumps and MinIO bucket volume snapshots pushed off-site to Backblaze B2 to safeguard against hardware failure.',
      metrics: 'Automated Nightly Cron · Client-Side AES-256 · Disaster Redundancy',
    },
  };

  return (
    <div className="w-full rounded-2xl bg-[#0D0D10] border border-white/[0.08] p-6 lg:p-8 shadow-2xl overflow-hidden relative">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/[0.06]">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-semibold text-white tracking-tight">
              Self-Hosted Hybrid Edge Architecture
            </h3>
            <Badge variant="teal" dot>Live Topology</Badge>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Zero shared customer databases. Outbound Cloudflare tunnel egress, isolated Docker compute, self-hosted MinIO S3 storage, and off-site B2 backups.
          </p>
        </div>

        {/* Tier Selector */}
        <div className="flex items-center gap-1.5 p-1 rounded-lg bg-zinc-900 border border-white/10 self-start sm:self-auto">
          {(['starter', 'builder', 'pro'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setActiveTier(t)}
              className={`px-2.5 py-1 text-xs rounded-md font-medium transition-all ${
                activeTier === t
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {t.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Visual Canvas */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Architecture Flowchart */}
        <div className="lg:col-span-8 flex flex-col items-center gap-4">
          {/* Top: Cloudflare Ingress & Outbound Tunnel */}
          <button
            onClick={() => setSelectedNode('cloudflare')}
            className={`w-full max-w-md p-4 rounded-xl text-left border transition-all ${
              selectedNode === 'cloudflare'
                ? 'bg-[#181820] border-indigo-500 shadow-[0_0_20px_rgba(79,70,229,0.3)]'
                : 'bg-[#131317] border-white/10 hover:border-white/20'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Cloud className="w-4 h-4 text-indigo-400" />
                <span className="text-sm font-semibold text-white">Cloudflare Edge & Outbound Tunnel</span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                CGNAT Safe / Zero Ports
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-2">
              DDoS shield + TLS 1.3 termination. Outbound tunnel traverses CGNAT without exposing host IP.
            </p>
          </button>

          <ArrowDown className="w-4 h-4 text-zinc-600" />

          {/* Edge Reverse Proxy */}
          <button
            onClick={() => setSelectedNode('traefik')}
            className={`w-full max-w-md p-4 rounded-xl text-left border transition-all ${
              selectedNode === 'traefik'
                ? 'bg-[#181820] border-indigo-500 shadow-[0_0_20px_rgba(79,70,229,0.3)]'
                : 'bg-[#131317] border-white/10 hover:border-white/20'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Network className="w-4 h-4 text-teal-400" />
                <span className="text-sm font-semibold text-white">Traefik v3 Edge Proxy</span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-teal-500/10 text-teal-400 border border-teal-500/20">
                Dynamic Docker Routing
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-2">
              Routes subdomains to isolated tenant bridges with zero downtime.
            </p>
          </button>

          <ArrowDown className="w-4 h-4 text-zinc-600" />

          {/* Tenant Isolated Stack */}
          <div className="w-full rounded-xl bg-gradient-to-b from-indigo-950/20 to-zinc-900/40 border border-indigo-500/30 p-5 relative">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-indigo-400" />
                <span className="text-xs font-semibold text-white font-mono">
                  Tenant Stack: [tenant_{activeTier}.slatebase.dev]
                </span>
              </div>
              <span className="text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                100% Isolated Pod
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <button
                onClick={() => setSelectedNode('appwrite')}
                className={`p-3 rounded-lg text-left border transition-all ${
                  selectedNode === 'appwrite'
                    ? 'bg-zinc-800 border-indigo-400'
                    : 'bg-[#16161C] border-white/10 hover:border-white/20'
                }`}
              >
                <Server className="w-4 h-4 text-indigo-400 mb-2" />
                <div className="text-xs font-semibold text-zinc-200">Appwrite Core</div>
                <div className="text-[11px] text-zinc-400 font-mono mt-1">Auth & Realtime</div>
              </button>

              <button
                onClick={() => setSelectedNode('mariadb')}
                className={`p-3 rounded-lg text-left border transition-all ${
                  selectedNode === 'mariadb'
                    ? 'bg-zinc-800 border-indigo-400'
                    : 'bg-[#16161C] border-white/10 hover:border-white/20'
                }`}
              >
                <Database className="w-4 h-4 text-teal-400 mb-2" />
                <div className="text-xs font-semibold text-zinc-200">MariaDB 10.11</div>
                <div className="text-[11px] text-zinc-400 font-mono mt-1">Dedicated Storage</div>
              </button>

              <button
                onClick={() => setSelectedNode('executor')}
                className={`p-3 rounded-lg text-left border transition-all ${
                  selectedNode === 'executor'
                    ? 'bg-zinc-800 border-indigo-400'
                    : 'bg-[#16161C] border-white/10 hover:border-white/20'
                }`}
              >
                <Cpu className="w-4 h-4 text-purple-400 mb-2" />
                <div className="text-xs font-semibold text-zinc-200">OpenRuntimes</div>
                <div className="text-[11px] text-zinc-400 font-mono mt-1">Node/Python/Deno</div>
              </button>

              <button
                onClick={() => setSelectedNode('minio')}
                className={`p-3 rounded-lg text-left border transition-all ${
                  selectedNode === 'minio'
                    ? 'bg-zinc-800 border-indigo-400'
                    : 'bg-[#16161C] border-white/10 hover:border-white/20'
                }`}
              >
                <HardDrive className="w-4 h-4 text-amber-400 mb-2" />
                <div className="text-xs font-semibold text-zinc-200">MinIO S3 Storage</div>
                <div className="text-[11px] text-zinc-400 font-mono mt-1">$0 Egress Storage</div>
              </button>

              <button
                onClick={() => setSelectedNode('backups')}
                className={`p-3 rounded-lg text-left border transition-all sm:col-span-2 lg:col-span-2 ${
                  selectedNode === 'backups'
                    ? 'bg-zinc-800 border-indigo-400'
                    : 'bg-[#16161C] border-white/10 hover:border-white/20'
                }`}
              >
                <Archive className="w-4 h-4 text-emerald-400 mb-2" />
                <div className="text-xs font-semibold text-zinc-200">Backblaze B2 Sync</div>
                <div className="text-[11px] text-zinc-400 font-mono mt-1">Nightly Off-Site Backups</div>
              </button>
            </div>
          </div>
        </div>

        {/* Node Inspector Sidebar */}
        <div className="lg:col-span-4 p-5 rounded-xl bg-[#141419] border border-white/10 flex flex-col justify-between h-full">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-indigo-400 font-semibold mb-1">
              Component Inspector
            </div>
            <h4 className="text-base font-semibold text-white">
              {nodeDetails[selectedNode].title}
            </h4>
            <p className="text-xs text-zinc-400 mt-2 leading-relaxed">
              {nodeDetails[selectedNode].desc}
            </p>

            <div className="mt-4 p-3 rounded-lg bg-[#0E0E12] border border-white/[0.06] text-xs font-mono text-zinc-300">
              <span className="text-zinc-500 block text-[10px] uppercase">Telemetry / Spec</span>
              {nodeDetails[selectedNode].metrics}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-white/[0.08] flex items-center justify-between text-xs">
            <span className="text-zinc-400">Plan Rate:</span>
            <span className="font-semibold text-indigo-400 font-mono">
              {tierSpecs[activeTier].price}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
