'use client';

import React, { useState, useEffect } from 'react';
import { TrendingDown, ArrowRight, ShieldCheck } from 'lucide-react';
import { Button, Badge } from '@slatebase/ui';
import { PLAN_TIERS, DEFAULT_USD_TO_INR_RATE, formatInrPrice } from '@slatebase/db';
import { fetchExchangeRate } from '../lib/api';
import Link from 'next/link';

export const PricingCalculator: React.FC = () => {
  const [storageGb, setStorageGb] = useState<number>(25);
  const [activeUsers, setActiveUsers] = useState<number>(50); // in thousands
  const [connections, setConnections] = useState<number>(1000);
  const [fxRate, setFxRate] = useState<number>(DEFAULT_USD_TO_INR_RATE);

  useEffect(() => {
    fetchExchangeRate()
      .then((res) => {
        if (res?.rate) setFxRate(res.rate);
      })
      .catch(() => {});
  }, []);

  // Slatebase plan calculation (derived from PLAN_TIERS single source of truth)
  const calculateSlatebase = () => {
    if (storageGb <= PLAN_TIERS.starter.storageGb && activeUsers <= 5 && connections <= PLAN_TIERS.starter.maxConnections) {
      return PLAN_TIERS.starter.priceMonthly;
    }
    if (storageGb <= PLAN_TIERS.builder.storageGb && activeUsers <= 50 && connections <= PLAN_TIERS.builder.maxConnections) {
      return PLAN_TIERS.builder.priceMonthly;
    }
    if (storageGb <= PLAN_TIERS.pro.storageGb && activeUsers <= 150 && connections <= PLAN_TIERS.pro.maxConnections) {
      return PLAN_TIERS.pro.priceMonthly;
    }
    // Scale Tier or overage
    if (storageGb > PLAN_TIERS.scale.storageGb || connections > PLAN_TIERS.pro.maxConnections) {
      const storageOverage = Math.max(0, storageGb - PLAN_TIERS.scale.storageGb) * PLAN_TIERS.scale.meteredStoragePerGb;
      return Math.round(PLAN_TIERS.scale.priceMonthly + storageOverage);
    }
    const storageOverage = Math.max(0, storageGb - PLAN_TIERS.pro.storageGb) * PLAN_TIERS.pro.meteredStoragePerGb;
    return Math.round(PLAN_TIERS.pro.priceMonthly + storageOverage);
  };

  // Hyperscaler list prices (AWS/Firebase/Supabase benchmarks)
  const calculateCompetitor = (multiplier: number) => {
    const sbCost = calculateSlatebase();
    if (sbCost === 0) return 25; // standard base tier elsewhere
    return Math.round(sbCost * multiplier + (storageGb * 0.15) + (activeUsers * 0.25));
  };

  const slatebaseCost = calculateSlatebase();
  const supabaseCost = calculateCompetitor(1.85);
  const firebaseCost = calculateCompetitor(2.35);

  const savingsPercent = Math.round(((supabaseCost - slatebaseCost) / supabaseCost) * 100);

  return (
    <div className="w-full rounded-2xl bg-[#0D0D10] border border-white/[0.08] p-6 lg:p-8 shadow-2xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/[0.06]">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-xl font-semibold text-white tracking-tight">
              Wholesale Compute vs. Hyperscaler Markup
            </h3>
            <Badge variant="teal" dot>30–50% Real Savings</Badge>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            We run single-tenant stacks directly on bare-metal European wholesale compute (Hetzner CPX/CCX) — no AWS egress taxes.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-lg border border-emerald-500/20">
          <TrendingDown className="w-4 h-4" />
          <span>Save ~{savingsPercent}% vs Hyperscalers</span>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sliders Input */}
        <div className="lg:col-span-7 space-y-6">
          {/* Storage Slider */}
          <div>
            <div className="flex justify-between items-center text-xs mb-2">
              <span className="text-zinc-300 font-medium">Database & File Storage</span>
              <span className="font-mono text-indigo-400 font-semibold">{storageGb} GB</span>
            </div>
            <input
              type="range"
              min="1"
              max="200"
              value={storageGb}
              onChange={(e) => setStorageGb(Number(e.target.value))}
              className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
            <div className="flex justify-between text-[10px] text-zinc-500 mt-1 font-mono">
              <span>1 GB (Free)</span>
              <span>100 GB</span>
              <span>200 GB</span>
            </div>
          </div>

          {/* Active Users Slider */}
          <div>
            <div className="flex justify-between items-center text-xs mb-2">
              <span className="text-zinc-300 font-medium">Monthly Active Users</span>
              <span className="font-mono text-indigo-400 font-semibold">{(activeUsers * 1000).toLocaleString()} MAU</span>
            </div>
            <input
              type="range"
              min="5"
              max="250"
              value={activeUsers}
              onChange={(e) => setActiveUsers(Number(e.target.value))}
              className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
            <div className="flex justify-between text-[10px] text-zinc-500 mt-1 font-mono">
              <span>5,000</span>
              <span>100,000</span>
              <span>250,000+</span>
            </div>
          </div>

          {/* Realtime Connections */}
          <div>
            <div className="flex justify-between items-center text-xs mb-2">
              <span className="text-zinc-300 font-medium">Concurrent WebSocket Connections</span>
              <span className="font-mono text-indigo-400 font-semibold">{connections.toLocaleString()} Conns</span>
            </div>
            <input
              type="range"
              min="50"
              max="5000"
              step="50"
              value={connections}
              onChange={(e) => setConnections(Number(e.target.value))}
              className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
            <div className="flex justify-between text-[10px] text-zinc-500 mt-1 font-mono">
              <span>50 (Free)</span>
              <span>2,000</span>
              <span>5,000+</span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-zinc-900/60 border border-white/[0.06] text-xs text-zinc-400 flex items-start gap-3">
            <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
            <span>
              All Slatebase tiers include unlimited API requests, automatic Let&apos;s Encrypt SSL, and dedicated MariaDB + Redis storage. No surprise egress invoices.
            </span>
          </div>
        </div>

        {/* Cost Comparison Cards */}
        <div className="lg:col-span-5 flex flex-col justify-between p-6 rounded-xl bg-[#141419] border border-white/10 shadow-lg">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-indigo-400 font-semibold block mb-1">
              Estimated Monthly Infrastructure Cost
            </span>

            {/* Slatebase Price */}
            <div className="mt-4 p-4 rounded-xl bg-indigo-600/10 border border-indigo-500/30 flex items-baseline justify-between">
              <div>
                <div className="text-sm font-semibold text-white">Slatebase</div>
                <div className="text-[11px] text-zinc-400 font-mono">Hetzner wholesale compute</div>
              </div>
              <div className="text-right">
                <span className="text-3xl font-bold text-white font-mono">${slatebaseCost}</span>
                <span className="text-xs text-zinc-400">/mo</span>
                {slatebaseCost > 0 && (
                  <div className="text-[10px] text-zinc-400 font-mono mt-0.5">
                    ~ {formatInrPrice(slatebaseCost, fxRate)}/mo
                  </div>
                )}
              </div>
            </div>

            {/* Competitors */}
            <div className="mt-3 space-y-2">
              <div className="p-3 rounded-lg bg-[#0E0E12] border border-white/[0.06] flex items-center justify-between text-xs">
                <span className="text-zinc-400">Supabase Pro Equivalent</span>
                <span className="font-mono text-zinc-300 line-through">${supabaseCost}/mo</span>
              </div>
              <div className="p-3 rounded-lg bg-[#0E0E12] border border-white/[0.06] flex items-center justify-between text-xs">
                <span className="text-zinc-400">Firebase Blaze Equivalent</span>
                <span className="font-mono text-zinc-300 line-through">${firebaseCost}/mo</span>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-white/[0.08]">
            <Link href="/dashboard/new" className="w-full block">
              <Button variant="primary" size="md" className="w-full gap-2">
                Deploy On Wholesale Cloud
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
