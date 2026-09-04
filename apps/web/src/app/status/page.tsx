'use client';

import Link from 'next/link';
import { ShieldCheck, ArrowLeft } from 'lucide-react';
import { Badge } from '@slatebase/ui';
import { Navbar } from '../../components/Navbar';

export default function StatusPage() {
  return (
    <div className="min-h-screen bg-[#0A0A0B] text-zinc-100">
      <Navbar />

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <Link href="/" className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300 transition-colors mb-8">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to home
        </Link>

        <div className="flex items-center gap-3 mb-2">
          <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">System Status</h1>
          <Badge variant="warning" dot>Beta</Badge>
        </div>
        <p className="text-sm text-zinc-400 mb-10">Real-time uptime and incident history for Slatebase.</p>

        {/* Beta notice */}
        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.04] p-6 mb-10">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-white font-semibold mb-2">Beta Notice — System Status & Uptime Policy</h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Slatebase is currently in public beta. All tenant databases and API engines run on dedicated, isolated
                container hardware in wholesale European facilities behind Cloudflare Edge Anycast. While we harden
                residential failover and off-site replication pipelines, Slatebase operates without a formal uptime
                SLA. Real-time availability metrics, response times, and incident history are published transparently
                here. Early users get grandfathered pricing once a formal SLA is introduced.
              </p>
            </div>
          </div>
        </div>

        {/* Live metrics placeholder — honest until monitoring is actually wired up */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D0D10] p-6">
          <h2 className="text-white font-semibold mb-2">Live metrics</h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Automated uptime monitoring is being finalized. Once it&apos;s live, this page will show real request
            success rate, response times, and incident history — not a placeholder number. Check back soon, or
            follow <a href="https://appwrite.io/docs" target="_blank" rel="noreferrer" className="underline hover:text-zinc-300 transition-colors">product updates</a> for when it ships.
          </p>
        </div>
      </div>
    </div>
  );
}
