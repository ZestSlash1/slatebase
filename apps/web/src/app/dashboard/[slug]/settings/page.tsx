'use client';

import React, { useState, use } from 'react';
import { useRouter } from 'next/navigation';
import {
  Settings,
  Globe,
  CreditCard,
  Users,
  AlertTriangle,
  Check,
  Shield,
  Trash2,
  PauseCircle,
  PlayCircle,
  Copy,
  ExternalLink
} from 'lucide-react';
import { db, PLAN_TIERS, PlanTier } from '@slatebase/db';
import {
  Button,
  Badge,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Input,
  Dialog
} from '@slatebase/ui';
import { DashboardSidebar } from '../../../../components/DashboardSidebar';
import { DashboardHeader } from '../../../../components/DashboardHeader';

export default function SettingsConsolePage({ params }: { params: Promise<{ slug: string }> }) {
  const unwrappedParams = use(params);
  const slug = unwrappedParams.slug;
  const router = useRouter();
  const tenant = db.getTenantBySlug(slug) || db.getTenants()[0];
  const allTenants = db.getTenants();

  const [projectName, setProjectName] = useState(tenant.name);
  const [customDomain, setCustomDomain] = useState(tenant.customDomain || '');
  const [isDomainSaved, setIsDomainSaved] = useState(false);
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    tenant.name = projectName;
    alert('Project settings saved successfully');
  };

  const handleSaveDomain = (e: React.FormEvent) => {
    e.preventDefault();
    tenant.customDomain = customDomain;
    setIsDomainSaved(true);
  };

  const handleToggleSuspend = () => {
    const nextStatus = tenant.status === 'suspended' ? 'active' : 'suspended';
    db.updateTenantStatus(tenant.id, nextStatus);
    router.refresh();
  };

  const handleDelete = () => {
    if (confirm(`Are you sure you want to permanently delete tenant stack [${tenant.name}]? All volumes will be destroyed.`)) {
      db.deleteTenant(tenant.id);
      router.push('/dashboard');
    }
  };

  return (
    <div className="flex min-h-screen bg-[#0A0A0B]">
      <DashboardSidebar currentTenant={tenant} allTenants={allTenants} />

      <div className="flex-1 flex flex-col min-w-0">
        <DashboardHeader tenant={tenant} />

        <main className="p-6 lg:p-8 space-y-8 max-w-4xl">
          {/* Header */}
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">Project Settings & Infrastructure</h1>
            <p className="text-xs text-zinc-400 mt-1">
              Configure domains, compute plan tiers, custom networking, and stack lifecycle.
            </p>
          </div>

          {/* General Project Config */}
          <Card>
            <CardHeader>
              <CardTitle>General Configuration</CardTitle>
              <CardDescription>Basic identifiers and European cloud region placement</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveGeneral} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">Project Name</label>
                  <Input value={projectName} onChange={(e) => setProjectName(e.target.value)} />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">Subdomain</label>
                    <div className="flex items-center px-3 py-1.5 rounded-lg bg-[#16161C] border border-white/10 font-mono text-xs text-zinc-400">
                      <span>{tenant.slug}.slatebase.dev</span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">Region</label>
                    <div className="flex items-center px-3 py-1.5 rounded-lg bg-[#16161C] border border-white/10 text-xs text-zinc-300">
                      <span>{tenant.region} (Hetzner Bare-Metal)</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <Button variant="primary" size="sm" type="submit">
                    Save Changes
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Custom Domain & Traefik TLS */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Custom Domain & TLS Ingress</CardTitle>
                  <CardDescription>Route your custom apex or subdomain directly to Traefik</CardDescription>
                </div>
                <Globe className="w-5 h-5 text-teal-400" />
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveDomain} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">Custom Domain Name</label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="api.yourdomain.com"
                      value={customDomain}
                      onChange={(e) => setCustomDomain(e.target.value)}
                    />
                    <Button variant="secondary" size="md" type="submit">
                      Save Domain
                    </Button>
                  </div>
                </div>

                {customDomain && (
                  <div className="p-3.5 rounded-lg bg-[#14141A] border border-white/[0.06] space-y-2 text-xs">
                    <div className="text-zinc-300 font-medium">Required DNS Configuration:</div>
                    <div className="flex items-center justify-between p-2 rounded bg-black/40 font-mono text-[11px] text-zinc-300">
                      <span>CNAME &nbsp; {customDomain} &nbsp; → &nbsp; cname.slatebase.dev</span>
                      <button
                        type="button"
                        onClick={() => navigator.clipboard.writeText(`CNAME ${customDomain} cname.slatebase.dev`)}
                        className="text-zinc-500 hover:text-white"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="text-[11px] text-emerald-400 flex items-center gap-1.5 mt-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>Traefik will auto-provision a Let&apos;s Encrypt certificate once DNS propagates.</span>
                    </div>
                  </div>
                )}
              </form>
            </CardContent>
          </Card>

          {/* Compute Plan & Wholesale Billing */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Compute Plan & Wholesale Quota</CardTitle>
                  <CardDescription>Hardware resources assigned to this single-tenant container stack</CardDescription>
                </div>
                <Badge variant="teal" className="uppercase font-mono">{tenant.plan} Plan</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
                <div className="p-3 rounded-lg bg-[#16161C] border border-white/[0.06]">
                  <span className="text-[10px] text-zinc-500 block uppercase">vCPU Core</span>
                  <span className="text-sm font-semibold text-white">{tenant.resources.vCpu} vCPU</span>
                </div>
                <div className="p-3 rounded-lg bg-[#16161C] border border-white/[0.06]">
                  <span className="text-[10px] text-zinc-500 block uppercase">RAM Memory</span>
                  <span className="text-sm font-semibold text-white">{tenant.resources.ramMb} MB</span>
                </div>
                <div className="p-3 rounded-lg bg-[#16161C] border border-white/[0.06]">
                  <span className="text-[10px] text-zinc-500 block uppercase">Storage</span>
                  <span className="text-sm font-semibold text-white">{tenant.resources.storageGb} GB</span>
                </div>
                <div className="p-3 rounded-lg bg-[#16161C] border border-white/[0.06]">
                  <span className="text-[10px] text-zinc-500 block uppercase">Monthly Rate</span>
                  <span className="text-sm font-semibold text-indigo-400">${tenant.resources.priceMonthly}/mo</span>
                </div>
              </div>

              <div className="pt-2 flex justify-between items-center">
                <span className="text-xs text-zinc-400">Upgrade compute tier with zero downtime</span>
                <Button variant="outline" size="sm" onClick={() => setIsUpgradeOpen(true)}>
                  Change Plan Tier
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Danger Zone */}
          <Card className="border-rose-500/20 bg-rose-500/[0.02]">
            <CardHeader>
              <CardTitle className="text-rose-400 flex items-center gap-2 text-sm">
                <AlertTriangle className="w-4 h-4" />
                <span>Danger Zone</span>
              </CardTitle>
              <CardDescription>Irreversible actions on this isolated container stack</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
                <div>
                  <div className="text-xs font-semibold text-zinc-200">
                    {tenant.status === 'suspended' ? 'Resume Tenant Containers' : 'Suspend Tenant Stack'}
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    Pauses running containers to conserve compute. Endpoints will return HTTP 503.
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleToggleSuspend}
                  className="gap-1 text-xs"
                >
                  {tenant.status === 'suspended' ? (
                    <>
                      <PlayCircle className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Resume Stack</span>
                    </>
                  ) : (
                    <>
                      <PauseCircle className="w-3.5 h-3.5 text-amber-400" />
                      <span>Suspend Stack</span>
                    </>
                  )}
                </Button>
              </div>

              <div className="flex items-center justify-between py-2">
                <div>
                  <div className="text-xs font-semibold text-rose-400">Delete Project Stack</div>
                  <div className="text-[11px] text-zinc-500">
                    Destroys Docker containers, MariaDB tables, and S3 file volumes permanently.
                  </div>
                </div>
                <Button variant="danger" size="sm" onClick={handleDelete} className="gap-1 text-xs">
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Stack</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </main>
      </div>

      {/* Upgrade Plan Dialog */}
      <Dialog
        isOpen={isUpgradeOpen}
        onClose={() => setIsUpgradeOpen(false)}
        title="Upgrade Compute Allocation"
        description="Scales your Docker container vCPU and RAM limits without dropping connections."
      >
        <div className="space-y-3">
          {(['starter', 'builder', 'pro', 'scale'] as PlanTier[]).map((p) => {
            const lim = PLAN_TIERS[p];
            return (
              <button
                key={p}
                onClick={() => {
                  tenant.plan = p;
                  tenant.resources = lim;
                  setIsUpgradeOpen(false);
                  alert(`Successfully upgraded to ${p.toUpperCase()} plan!`);
                }}
                className={`w-full p-3 rounded-xl border text-left flex items-center justify-between transition-all ${
                  tenant.plan === p ? 'bg-indigo-600/20 border-indigo-500' : 'bg-[#141418] border-white/10 hover:border-white/20'
                }`}
              >
                <div>
                  <div className="text-xs font-semibold text-white capitalize">{p}</div>
                  <div className="text-[10px] text-zinc-400 font-mono">
                    {lim.vCpu} vCPU · {lim.ramMb} MB RAM · {lim.storageGb} GB Storage
                  </div>
                </div>
                <div className="font-mono text-sm font-bold text-indigo-400">${lim.priceMonthly}/mo</div>
              </button>
            );
          })}
        </div>
      </Dialog>
    </div>
  );
}
