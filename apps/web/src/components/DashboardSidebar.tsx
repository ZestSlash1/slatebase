'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Layers,
  Database,
  Users,
  HardDrive,
  Cpu,
  FileText,
  Settings,
  Plus,
  ChevronDown,
  Server,
  ExternalLink,
  Zap
} from 'lucide-react';
import { Tenant } from '@slatebase/db';
import { Badge } from '@slatebase/ui';

export interface DashboardSidebarProps {
  currentTenant: Tenant;
  allTenants: Tenant[];
}

export const DashboardSidebar: React.FC<DashboardSidebarProps> = ({
  currentTenant,
  allTenants,
}) => {
  const pathname = usePathname();
  const router = useRouter();
  const [dropdownOpen, setDropdownOpen] = React.useState(false);

  const navItems = [
    { label: 'Overview', icon: Layers, path: `/dashboard/${currentTenant.slug}` },
    { label: 'Database', icon: Database, path: `/dashboard/${currentTenant.slug}/database` },
    { label: 'Authentication', icon: Users, path: `/dashboard/${currentTenant.slug}/auth` },
    { label: 'Storage', icon: HardDrive, path: `/dashboard/${currentTenant.slug}/storage` },
    { label: 'Functions', icon: Cpu, path: `/dashboard/${currentTenant.slug}/functions` },
    { label: 'Live Logs', icon: FileText, path: `/dashboard/${currentTenant.slug}/logs` },
    { label: 'Settings & Billing', icon: Settings, path: `/dashboard/${currentTenant.slug}/settings` },
  ];

  return (
    <aside className="w-64 border-r border-white/[0.08] bg-[#0C0C0F] flex flex-col justify-between h-screen sticky top-0 shrink-0 select-none">
      <div>
        {/* Top Branding */}
        <div className="h-16 px-5 border-b border-white/[0.06] flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/10 flex items-center justify-center p-1.5 group-hover:bg-white/15 transition-all">
              <img
                src="/brand/Slatebase_White_Mark.svg"
                alt="Slatebase"
                className="w-full h-full object-contain"
              />
            </div>
            <span className="font-semibold text-sm tracking-tight text-white group-hover:text-zinc-200 transition-colors">Slatebase</span>
          </Link>
          <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-white/10">
            Console
          </span>
        </div>

        {/* Project Switcher Dropdown */}
        <div className="p-3 relative">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="w-full p-2.5 rounded-lg bg-[#141418] border border-white/10 hover:border-white/20 flex items-center justify-between text-left transition-all group"
          >
            <div className="flex items-center gap-2.5 overflow-hidden">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
              <div className="truncate">
                <div className="text-xs font-semibold text-zinc-200 truncate">{currentTenant.name}</div>
                <div className="text-[10px] text-zinc-400 font-mono truncate">{currentTenant.slug}.slatebase.dev</div>
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-200 shrink-0" />
          </button>

          {/* Project Switcher Popup */}
          {dropdownOpen && (
            <div className="absolute top-16 left-3 right-3 z-30 rounded-xl bg-[#18181E] border border-white/10 shadow-2xl p-1.5 animate-in fade-in">
              <div className="text-[10px] font-mono text-zinc-500 px-2 py-1 uppercase">Projects</div>
              {allTenants.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    setDropdownOpen(false);
                    router.push(`/dashboard/${t.slug}`);
                  }}
                  className={`w-full flex items-center justify-between p-2 rounded-lg text-left text-xs transition-colors ${
                    t.id === currentTenant.id
                      ? 'bg-indigo-600/20 text-indigo-300 font-medium'
                      : 'text-zinc-300 hover:bg-white/5'
                  }`}
                >
                  <span className="truncate">{t.name}</span>
                  <span className="text-[10px] font-mono text-zinc-500 uppercase">{t.plan}</span>
                </button>
              ))}

              <div className="border-t border-white/[0.08] mt-1.5 pt-1.5">
                <Link
                  href="/dashboard/new"
                  onClick={() => setDropdownOpen(false)}
                  className="w-full flex items-center gap-2 p-2 rounded-lg text-left text-xs text-indigo-400 hover:bg-indigo-500/10 font-medium transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Provision New Stack</span>
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="px-3 mt-1 space-y-0.5">
          {navItems.map((item) => {
            const isActive = pathname === item.path;
            return (
              <Link
                key={item.label}
                href={item.path}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
                }`}
              >
                <item.icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-zinc-400'}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Footer Resource Card */}
      <div className="p-3 border-t border-white/[0.06]">
        <div className="p-3.5 rounded-xl bg-[#121216] border border-white/[0.08]">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-zinc-300 font-medium capitalize">{currentTenant.plan} Stack</span>
            <Badge variant="teal">{currentTenant.region.split('-')[0]}</Badge>
          </div>
          <div className="text-[11px] text-zinc-500 font-mono mb-2.5">
            {currentTenant.resources.vCpu} vCPU · {currentTenant.resources.ramMb}MB RAM
          </div>

          <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden mb-1">
            <div className="h-full bg-gradient-to-r from-indigo-500 to-teal-400 w-2/5 rounded-full" />
          </div>
          <div className="flex justify-between text-[10px] text-zinc-500 font-mono">
            <span>Storage</span>
            <span>3.2 GB / {currentTenant.resources.storageGb} GB</span>
          </div>
        </div>
      </div>
    </aside>
  );
};
