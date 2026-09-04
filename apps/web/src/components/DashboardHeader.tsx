'use client';

import React, { useState } from 'react';
import { Search, Copy, Check, ExternalLink } from 'lucide-react';
import { Tenant } from '@slatebase/db';
import { Badge, Button } from '@slatebase/ui';

export interface DashboardHeaderProps {
  tenant: Tenant;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({ tenant }) => {
  const [copied, setCopied] = useState(false);

  const handleCopyEndpoint = () => {
    navigator.clipboard.writeText(tenant.endpointUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <header className="h-16 border-b border-white/[0.08] bg-[#0A0A0D]/70 backdrop-blur-md px-6 flex items-center justify-between sticky top-0 z-20">
      {/* Left: Project Status & Endpoint */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <span
            className={`w-2 h-2 rounded-full ${
              tenant.status === 'active'
                ? 'bg-emerald-400 animate-pulse'
                : tenant.status === 'sleeping'
                ? 'bg-amber-400'
                : tenant.status === 'degraded'
                ? 'bg-rose-400 animate-pulse'
                : tenant.status === 'waking'
                ? 'bg-indigo-400 animate-pulse'
                : 'bg-zinc-500'
            }`}
          />
          <h2 className="text-sm font-semibold text-white tracking-tight">{tenant.name}</h2>
          <Badge
            variant={
              tenant.status === 'active'
                ? 'success'
                : tenant.status === 'sleeping'
                ? 'warning'
                : tenant.status === 'degraded'
                ? 'error'
                : tenant.status === 'waking'
                ? 'info'
                : 'default'
            }
            dot
            className="capitalize text-[10px]"
          >
            {tenant.status}
          </Badge>
        </div>

        <div className="hidden md:flex items-center gap-2 pl-4 border-l border-white/[0.08] text-xs font-mono text-zinc-400">
          <span>{tenant.endpointUrl}</span>
          <button
            onClick={handleCopyEndpoint}
            className="p-1 hover:text-white rounded hover:bg-white/5 transition-colors"
            title="Copy API Endpoint"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Right: Command Palette Trigger & User */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => {
            const event = new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true });
            window.dispatchEvent(event);
          }}
          className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#141418] border border-white/10 hover:border-white/20 text-xs text-zinc-400 hover:text-zinc-200 transition-all shadow-inner"
        >
          <Search className="w-3.5 h-3.5" />
          <span>Quick search...</span>
          <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-zinc-800 rounded border border-white/10 text-zinc-400">
            ⌘K
          </kbd>
        </button>

        <a
          href={tenant.endpointUrl}
          target="_blank"
          rel="noreferrer"
          className="hidden lg:inline-flex"
        >
          <Button variant="outline" size="sm" className="gap-1 text-xs">
            <span>Direct API</span>
            <ExternalLink className="w-3 h-3" />
          </Button>
        </a>

        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-500 to-teal-400 p-[1px]">
          <img
            src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=64&h=64&fit=crop&crop=face"
            alt="Alex Rivera"
            className="w-full h-full object-cover rounded-full"
          />
        </div>
      </div>
    </header>
  );
};
