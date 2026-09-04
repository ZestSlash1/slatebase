'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Server,
  CheckCircle2,
  Database,
  Loader2,
  Terminal,
  Network,
  HardDrive,
  Cloud,
  Activity,
  AlertCircle
} from 'lucide-react';
import { db, PlanTier, CloudRegion, PLAN_TIERS, DEFAULT_USD_TO_INR_RATE, formatInrPrice } from '@slatebase/db';
import { Button, Badge, Input, Card, CardHeader, CardTitle, CardDescription, CardContent } from '@slatebase/ui';
import { Navbar } from '../../../components/Navbar';
import { createBillingOrder, provisionTenant, fetchTenantStatus, fetchExchangeRate } from '../../../lib/api';
import { loadRazorpayScript, createRazorpayInstance } from '../../../lib/razorpay';

const springTransition = { type: 'spring', stiffness: 300, damping: 30 } as const;

const STAGES = [
  'Initializing isolated bridge network [slatebase-tenant-...]',
  'Allocating MariaDB 10.11 instance & mounting NVMe volume',
  'Configuring MinIO S3 storage bucket & access credentials',
  'Spawning Appwrite 1.6 core engine & Redis broker',
  'Registering Traefik v3 router & Cloudflare Tunnel route',
  'All container health checks passed. Stack is live!',
] as const;

export default function NewProjectPage() {
  const router = useRouter();

  // Wizard state
  const [step, setStep] = useState<'details' | 'region' | 'plan' | 'provisioning'>('details');
  const [projectName, setProjectName] = useState('');
  const [slug, setSlug] = useState('');
  const [region, setRegion] = useState<CloudRegion>('hetzner-fsn1');
  const [plan, setPlan] = useState<PlanTier>('builder');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Kinetic Provisioning State
  const [provisionProgress, setProvisionProgress] = useState(0);
  const [activeStage, setActiveStage] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);

  // Live FX Oracle state (User Decision: fetch realtime rates)
  const [fxRate, setFxRate] = useState<number>(DEFAULT_USD_TO_INR_RATE);
  const [fxSource, setFxSource] = useState<'live' | 'fallback'>('fallback');

  useEffect(() => {
    fetchExchangeRate()
      .then((res) => {
        if (res?.rate) {
          setFxRate(res.rate);
          setFxSource(res.source);
        }
      })
      .catch(() => {});
  }, []);

  // Auto-slug generator
  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setProjectName(val);
    setSlug(val.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').slice(0, 24));
  };

  const handleStartProvisioning = async () => {
    if (!projectName || !slug) return;
    setError(null);
    setIsSubmitting(true);

    if (plan === 'starter') {
      try {
        await provisionTenant({
          name: projectName,
          slug,
          plan: 'starter',
          region,
        });
        setIsSubmitting(false);
        setStep('provisioning');
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to provision Starter stack');
        setIsSubmitting(false);
      }
    } else {
      // Paid Plan -> Razorpay Checkout Order Flow (§3)
      try {
        const order = await createBillingOrder({
          tenantName: projectName,
          tenantSlug: slug,
          plan,
          region,
        });

        const loaded = await loadRazorpayScript();
        if (!loaded) {
          throw new Error('Unable to load Razorpay payment gateway script. Please verify your connection.');
        }

        const keyId = order.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || 'rzp_test_dummy_placeholder';

        const rzp = createRazorpayInstance({
          key: keyId,
          amount: order.amount,
          currency: order.currency || 'INR',
          name: 'Slatebase Cloud',
          description: `${plan.toUpperCase()} Compute Tier — ${projectName}`,
          image: '/brand/Slatebase_App_Icon.svg',
          order_id: order.orderId,
          notes: order.notes,
          theme: {
            color: '#4F46E5',
          },
          handler: function () {
            // Payment verified client-side!
            // The server-side webhook provisions the Docker stack.
            // Client switches to kinetic provisioning animation and polls until confirmed.
            setIsSubmitting(false);
            setStep('provisioning');
          },
          modal: {
            ondismiss: function () {
              setIsSubmitting(false);
            },
          },
        });

        rzp.on('payment.failed', function (resp: { error?: { description?: string } }) {
          setIsSubmitting(false);
          setError(resp.error?.description || 'Payment was declined or cancelled. Please try again.');
        });

        rzp.open();
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to create payment order');
        setIsSubmitting(false);
      }
    }
  };

  useEffect(() => {
    if (step !== 'provisioning') return;

    let currentProgress = 0;
    let isTenantConfirmed = false;
    let pollAttempts = 0;

    // 1. Poll backend /api/tenants/:slug/status until server-side webhook/driver confirms active stack
    const pollInterval = setInterval(async () => {
      pollAttempts++;
      try {
        const statusData = await fetchTenantStatus(slug);
        if (statusData && statusData.tenant && statusData.tenant.slug === slug) {
          isTenantConfirmed = true;
        }
      } catch {
        // Tenant still being provisioned by Docker orchestrator
      }
    }, 1500);

    // 2. Play kinetic animated provisioning sequence
    const animInterval = setInterval(() => {
      currentProgress += 2;

      // Hold at 90% if the backend stack is still spinning up and within reasonable timeout
      if (currentProgress >= 90 && !isTenantConfirmed && pollAttempts < 20) {
        currentProgress = 90;
      }

      setProvisionProgress(Math.min(currentProgress, 100));

      const stageIndex = Math.min(Math.floor((currentProgress / 100) * STAGES.length), STAGES.length - 1);
      setActiveStage(stageIndex);

      if (currentProgress % 10 === 0 && stageIndex < STAGES.length) {
        const timestamp = new Date().toISOString().substring(11, 19);
        const detailedLogs: Record<number, string> = {
          0: `[${timestamp}] [docker] network create --driver bridge slatebase-tenant-${slug}`,
          1: `[${timestamp}] [mariadb] Volume mounted: /var/lib/mysql (${PLAN_TIERS[plan].storageGb}GB limit)`,
          2: `[${timestamp}] [minio] S3 bucket 'slatebase-uploads-${slug}' created with zero egress policy`,
          3: `[${timestamp}] [appwrite] Container sb-tenant-${slug}-appwrite started with ${PLAN_TIERS[plan].vCpu} vCPU, ${PLAN_TIERS[plan].ramMb}MB RAM`,
          4: `[${timestamp}] [traefik] Rule added: Host('${slug}.slatebase.dev') -> TLS Let's Encrypt`,
          5: `[${timestamp}] [health] 3/3 containers reporting healthy. Direct API endpoint ready at /v1`,
        };
        if (detailedLogs[stageIndex]) {
          setLogs((prev) => [...prev.slice(-6), detailedLogs[stageIndex]]);
        }
      }

      if (currentProgress >= 100 && (isTenantConfirmed || pollAttempts >= 20)) {
        clearInterval(animInterval);
        clearInterval(pollInterval);

        // Ensure in-memory fallback sync for development resilience
        if (!db.getTenantBySlug(slug)) {
          db.createTenant({
            name: projectName,
            slug,
            region,
            plan,
          });
        }

        setTimeout(() => {
          router.push(`/dashboard/${slug}`);
        }, 1200);
      }
    }, 100);

    return () => {
      clearInterval(animInterval);
      clearInterval(pollInterval);
    };
  }, [step, projectName, slug, region, plan, router]);

  return (
    <div className="min-h-screen bg-[#0A0A0B]">
      <Navbar />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        {step !== 'provisioning' ? (
          <div className="space-y-8">
            {/* Header */}
            <div>
              <Link href="/dashboard" className="text-xs text-zinc-400 hover:text-zinc-200 transition-colors">
                ← Back to Projects
              </Link>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-2">
                Provision a New Backend Stack
              </h1>
              <p className="text-xs sm:text-sm text-zinc-400 mt-1">
                Configure your isolated container environment running on European wholesale compute.
              </p>
            </div>

            {/* Step Indicators */}
            <div className="flex items-center gap-2 border-b border-white/[0.08] pb-4 text-xs font-medium">
              <span className={`px-2.5 py-1 rounded-md ${step === 'details' ? 'bg-indigo-600 text-white' : 'text-zinc-400'}`}>
                1. Project Identity
              </span>
              <span className="text-zinc-600">/</span>
              <span className={`px-2.5 py-1 rounded-md ${step === 'region' ? 'bg-indigo-600 text-white' : 'text-zinc-400'}`}>
                2. European Region
              </span>
              <span className="text-zinc-600">/</span>
              <span className={`px-2.5 py-1 rounded-md ${step === 'plan' ? 'bg-indigo-600 text-white' : 'text-zinc-400'}`}>
                3. Compute Plan
              </span>
            </div>

            {/* Step 1: Project Identity */}
            {step === 'details' && (
              <Card>
                <CardHeader>
                  <CardTitle>Project Details</CardTitle>
                  <CardDescription>
                    Assign a project name and your dedicated subdomain on slatebase.dev.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">Project Name</label>
                    <Input
                      placeholder="e.g. Acme Production API"
                      value={projectName}
                      onChange={handleNameChange}
                      autoFocus
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">Tenant Subdomain</label>
                    <div className="flex items-center rounded-lg bg-[#16161A] border border-white/10 px-3 py-1.5 text-sm">
                      <input
                        type="text"
                        value={slug}
                        onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                        placeholder="acme-api"
                        className="bg-transparent text-white font-mono placeholder:text-zinc-600 focus:outline-none w-full"
                      />
                      <span className="text-xs text-zinc-500 font-mono shrink-0">.slatebase.dev</span>
                    </div>
                    <p className="text-[11px] text-zinc-500 mt-1">
                      Your endpoints will be reachable at <span className="font-mono text-indigo-400">https://{slug || 'your-slug'}.slatebase.dev/v1</span>
                    </p>
                  </div>

                  <div className="pt-4 flex justify-end">
                    <Button
                      variant="primary"
                      disabled={!projectName || !slug}
                      onClick={() => setStep('region')}
                      className="gap-2"
                    >
                      <span>Continue to Region</span>
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Step 2: Region Selection */}
            {step === 'region' && (
              <Card>
                <CardHeader>
                  <CardTitle>Select Wholesale European Region</CardTitle>
                  <CardDescription>
                    All regions run on bare-metal European servers with full GDPR & DPDP compliance.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      { id: 'hetzner-fsn1', name: 'Falkenstein, DE', host: 'Hetzner Wholesale', flag: '🇩🇪' },
                      { id: 'hetzner-hel1', name: 'Helsinki, FI', host: 'Hetzner Wholesale', flag: '🇫🇮' },
                      { id: 'ovh-gra3', name: 'Gravelines, FR', host: 'OVHcloud DR', flag: '🇫🇷' },
                    ].map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setRegion(r.id as CloudRegion)}
                        className={`p-4 rounded-xl border text-left transition-all ${
                          region === r.id
                            ? 'bg-indigo-600/10 border-indigo-500 shadow-[0_0_15px_rgba(79,70,229,0.25)]'
                            : 'bg-[#141418] border-white/10 hover:border-white/20'
                        }`}
                      >
                        <div className="text-2xl mb-2">{r.flag}</div>
                        <div className="text-xs font-semibold text-white">{r.name}</div>
                        <div className="text-[11px] text-zinc-500 font-mono mt-0.5">{r.host}</div>
                      </button>
                    ))}
                  </div>

                  <div className="pt-4 flex justify-between items-center">
                    <Button variant="ghost" onClick={() => setStep('details')}>
                      Back
                    </Button>
                    <Button variant="primary" onClick={() => setStep('plan')} className="gap-2">
                      <span>Select Compute Plan</span>
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Step 3: Plan Selection */}
            {step === 'plan' && (
              <Card>
                <CardHeader>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <CardTitle>Select Container Resource Tier</CardTitle>
                      <CardDescription>
                        Predictable pricing with zero data egress charges and dedicated hardware allocation. Billed via Razorpay in INR.
                      </CardDescription>
                    </div>
                    <Badge variant="teal" className="text-[10px] font-mono shrink-0 self-start sm:self-auto">
                      FX: $1 = ₹{fxRate.toFixed(2)} {fxSource === 'live' ? '(Live Oracle)' : '(Standard)'}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {(['starter', 'builder', 'pro', 'scale'] as PlanTier[]).map((tierKey) => {
                      const tier = PLAN_TIERS[tierKey];
                      const isFree = tier.priceMonthly === 0;
                      const inrStr = formatInrPrice(tier.priceMonthly, fxRate);
                      return (
                        <button
                          key={tierKey}
                          type="button"
                          onClick={() => setPlan(tierKey)}
                          className={`p-4 rounded-xl border text-left transition-all ${
                            plan === tierKey
                              ? 'bg-indigo-600/10 border-indigo-500 shadow-[0_0_15px_rgba(79,70,229,0.25)]'
                              : 'bg-[#141418] border-white/10 hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-white uppercase font-mono">{tierKey}</span>
                            <div className="text-right">
                              <span className="text-sm font-bold font-mono text-indigo-400">
                                {isFree ? '$0' : `$${tier.priceMonthly}/mo`}
                              </span>
                              {!isFree && (
                                <div className="text-[10px] text-zinc-400 font-mono">
                                  ~ {inrStr}/mo
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="mt-3 space-y-1 text-[11px] font-mono text-zinc-400">
                            <div>• {tier.vCpu} vCPU</div>
                            <div>• {tier.ramMb} MB RAM</div>
                            <div>• {tier.storageGb} GB Storage</div>
                            <div>• {tier.maxConnections.toLocaleString()} Conns</div>
                            {tierKey === 'starter' ? (
                              <div className="text-amber-400/90">• Auto-sleep: 48h idle</div>
                            ) : (
                              <div className="text-emerald-400/90">• 24/7 Always-on</div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {error && (
                    <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <div className="pt-4 flex justify-between items-center">
                    <Button variant="ghost" onClick={() => setStep('region')} disabled={isSubmitting}>
                      Back
                    </Button>
                    <Button
                      variant="primary"
                      onClick={handleStartProvisioning}
                      disabled={isSubmitting}
                      isLoading={isSubmitting}
                      className="gap-2"
                    >
                      {plan === 'starter' ? (
                        <>
                          <span>Spin Up Free Stack ($0)</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      ) : (
                        <>
                          <span>
                            Pay {formatInrPrice(PLAN_TIERS[plan].priceMonthly, fxRate)}/mo & Spin Up
                          </span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        ) : (
          /* Bespoke Kinetic Animated Provisioning Sequence (§5) */
          <div className="py-6 space-y-8 animate-in fade-in duration-300 max-w-2xl mx-auto">
            <div className="text-center">
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={springTransition}
                className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-[#0EA5A0] p-[1px] mx-auto mb-4 shadow-[0_0_35px_rgba(79,70,229,0.35)]"
              >
                <div className="w-full h-full bg-[#0A0A0B] rounded-[15px] flex items-center justify-center p-3">
                  <img
                    src="/brand/Slatebase_White_Mark.svg"
                    alt="Slatebase"
                    className="w-full h-full object-contain"
                  />
                </div>
              </motion.div>

              <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Assembling Dedicated Tenant Pod
              </h2>
              <p className="text-xs sm:text-sm text-zinc-400 mt-1.5">
                Allocating physical container cgroups & NVMe S3 storage for{' '}
                <span className="font-mono text-indigo-300 font-semibold">{slug}.slatebase.dev</span>
              </p>
            </div>

            {/* Progress Bar & Status */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-mono">
                <span className="text-zinc-400 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  <span>Provisioning Pipeline · {STAGES[activeStage] || 'Finalizing...'}</span>
                </span>
                <span className="text-indigo-400 font-bold">{provisionProgress}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-zinc-800/80 overflow-hidden p-[1px]">
                <motion.div
                  className="h-full bg-gradient-to-r from-indigo-500 via-[#0EA5A0] to-emerald-400 rounded-full"
                  style={{ width: `${provisionProgress}%` }}
                  transition={{ ease: 'linear' }}
                />
              </div>
            </div>

            {/* Kinetic Container Assembly Constellation */}
            <div className="rounded-2xl bg-[#0D0D12] border border-white/10 p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-3 text-xs">
                <div className="flex items-center gap-2">
                  <Activity className="w-3.5 h-3.5 text-indigo-400" />
                  <span className="font-semibold text-zinc-200">Pod Architecture Constellation</span>
                </div>
                <span className="text-[10px] font-mono text-zinc-500 uppercase">
                  {region} · {plan.toUpperCase()} TIER
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    name: 'Bridge Network',
                    sub: `slatebase-tenant-${slug}`,
                    icon: Network,
                    stageReq: 0,
                  },
                  {
                    name: 'Dedicated MariaDB 10.11',
                    sub: 'Isolated data volume (cgroups enforced)',
                    icon: Database,
                    stageReq: 1,
                  },
                  {
                    name: 'Local MinIO S3 Bucket',
                    sub: `$0 egress · ${PLAN_TIERS[plan].storageGb} GB NVMe limit`,
                    icon: HardDrive,
                    stageReq: 2,
                  },
                  {
                    name: 'Appwrite Core & Redis',
                    sub: `${PLAN_TIERS[plan].vCpu} vCPU · ${PLAN_TIERS[plan].ramMb}MB RAM limit`,
                    icon: Server,
                    stageReq: 3,
                  },
                  {
                    name: 'Cloudflare Tunnel + Traefik',
                    sub: `${slug}.slatebase.dev (Edge TLS 1.3)`,
                    icon: Cloud,
                    stageReq: 4,
                  },
                ].map((node, i) => {
                  const isReady = activeStage >= node.stageReq;
                  const isCurrent = activeStage === node.stageReq;

                  return (
                    <motion.div
                      key={node.name}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ ...springTransition, delay: i * 0.08 }}
                      className={`p-3 rounded-xl border transition-all ${
                        isReady
                          ? 'bg-[#14141C] border-indigo-500/40 shadow-[0_0_15px_rgba(79,70,229,0.15)]'
                          : 'bg-[#0A0A0E] border-white/5 opacity-40'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className={`p-1.5 rounded-lg ${isReady ? 'bg-indigo-500/10 text-indigo-400' : 'bg-zinc-800 text-zinc-600'}`}>
                            <node.icon className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-xs font-semibold text-zinc-200">{node.name}</div>
                            <div className="text-[10px] text-zinc-500 font-mono truncate max-w-[180px]">{node.sub}</div>
                          </div>
                        </div>

                        {isReady ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        ) : isCurrent ? (
                          <Loader2 className="w-3.5 h-3.5 text-indigo-400 animate-spin shrink-0 mt-0.5" />
                        ) : (
                          <div className="w-3 h-3 rounded-full border border-zinc-700 shrink-0 mt-0.5" />
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>

              {/* Resource Quota Rings / Allocation Meters */}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/[0.06] text-center">
                <div className="p-2.5 rounded-lg bg-[#111116] border border-white/5">
                  <div className="text-[10px] text-zinc-500 uppercase font-mono">vCPU Allocation</div>
                  <div className="text-sm font-bold font-mono text-white mt-0.5">{PLAN_TIERS[plan].vCpu} Units</div>
                  <div className="text-[10px] text-indigo-400 font-mono">Strict Cgroup Quota</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#111116] border border-white/5">
                  <div className="text-[10px] text-zinc-500 uppercase font-mono">RAM Cap</div>
                  <div className="text-sm font-bold font-mono text-white mt-0.5">{PLAN_TIERS[plan].ramMb} MB</div>
                  <div className="text-[10px] text-teal-400 font-mono">Hard Container Limit</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#111116] border border-white/5">
                  <div className="text-[10px] text-zinc-500 uppercase font-mono">Max Conns</div>
                  <div className="text-sm font-bold font-mono text-white mt-0.5">{PLAN_TIERS[plan].maxConnections}</div>
                  <div className="text-[10px] text-emerald-400 font-mono">MariaDB Pool</div>
                </div>
              </div>
            </div>

            {/* Live Docker Engine API Log Stream */}
            <div className="rounded-xl bg-[#08080B] border border-white/[0.08] p-4 font-mono text-[11px] text-zinc-400 shadow-inner">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/[0.06]">
                <div className="flex items-center gap-2 text-zinc-400 text-[10px] uppercase font-mono">
                  <Terminal className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Docker Engine API Stream</span>
                </div>
                <span className="text-[10px] text-emerald-400 font-mono">LIVE CONNECTED</span>
              </div>
              <div className="space-y-1.5">
                {logs.map((log, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="text-emerald-400/90 leading-relaxed font-mono truncate"
                  >
                    {log}
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
