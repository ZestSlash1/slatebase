'use client';

import React from 'react';
import Link from 'next/link';
import {
  Layers,
  Plus,
  Server,
  ArrowRight,
  ExternalLink,
  Shield,
  Activity,
  HardDrive
} from 'lucide-react';
import { db, Tenant } from '@slatebase/db';
import { Button, Badge, Card, CardHeader, CardTitle, CardDescription, CardContent } from '@slatebase/ui';
import { Navbar } from '../../components/Navbar';

export default function DashboardRootPage() {
  const tenants = db.getTenants();

  return (
    <div className="min-h-screen bg-[#0A0A0B]">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-8 border-b border-white/[0.08]">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-white">Your Project Stacks</h1>
              <Badge variant="teal">{tenants.length} Active</Badge>
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              Isolated single-tenant container environments running on European wholesale bare-metal.
            </p>
          </div>

          <Link href="/dashboard/new">
            <Button variant="primary" size="md" className="gap-2">
              <Plus className="w-4 h-4" />
              <span>Provision New Stack</span>
            </Button>
          </Link>
        </div>

        {/* Project Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
          {tenants.map((tenant) => {
            const isSuspended = tenant.status === 'suspended';
            return (
              <Card key={tenant.id} hoverEffect className="flex flex-col justify-between group">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-base font-semibold group-hover:text-indigo-400 transition-colors">
                        {tenant.name}
                      </CardTitle>
                      <CardDescription className="font-mono text-[11px] text-zinc-500">
                        {tenant.slug}.slatebase.dev
                      </CardDescription>
                    </div>

                    <Badge variant={isSuspended ? 'default' : 'success'} dot={!isSuspended}>
                      {tenant.status}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                    <div className="p-2.5 rounded-lg bg-[#16161C] border border-white/[0.04]">
                      <span className="text-[10px] text-zinc-500 block uppercase">Plan Tier</span>
                      <span className="font-semibold text-zinc-200 capitalize">{tenant.plan}</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#16161C] border border-white/[0.04]">
                      <span className="text-[10px] text-zinc-500 block uppercase">Region</span>
                      <span className="font-semibold text-zinc-200">{tenant.region.split('-')[0]}</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] text-zinc-400">
                      <span>Compute Allocation</span>
                      <span className="font-mono">{tenant.resources.vCpu} vCPU · {tenant.resources.ramMb}MB</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full bg-indigo-500 rounded-full"
                        style={{ width: `${(tenant.resources.vCpu / 4) * 100}%` }}
                      />
                    </div>
                  </div>
                </CardContent>

                <div className="p-5 pt-0 border-t border-white/[0.06] mt-4 flex items-center justify-between">
                  <span className="text-[11px] text-zinc-500 font-mono">
                    Created {new Date(tenant.createdAt).toLocaleDateString()}
                  </span>

                  <Link href={`/dashboard/${tenant.slug}`}>
                    <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-indigo-400 hover:text-indigo-300">
                      <span>Open Console</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      </main>
    </div>
  );
}
