'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Layers,
  ArrowRight,
  CheckCircle2,
  Terminal,
  Globe,
  Zap,
  Radio,
  ShieldCheck
} from 'lucide-react';
import { Button, Badge } from '@slatebase/ui';
import { Navbar } from '../components/Navbar';
import { ArchitectureVisualizer } from '../components/ArchitectureVisualizer';
import { PricingCalculator } from '../components/PricingCalculator';
import { CodePlayground } from '../components/CodePlayground';

const springConfig = { type: 'spring', stiffness: 300, damping: 30 } as const;

export default function MarketingPage() {
  const heroRef = useRef<HTMLDivElement>(null);
  const howItWorksRef = useRef<HTMLDivElement>(null);
  const whyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    // Parallax depth on hero background mesh
    const heroCtx = gsap.context(() => {
      gsap.to('.glow-mesh', {
        yPercent: 30,
        ease: 'none',
        scrollTrigger: {
          trigger: heroRef.current,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      });

      // Staggered reveal for How it works cards
      if (howItWorksRef.current) {
        gsap.from(howItWorksRef.current.querySelectorAll('.step-card'), {
          opacity: 0,
          y: 40,
          stagger: 0.15,
          duration: 0.8,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: howItWorksRef.current,
            start: 'top 80%',
          },
        });
      }

      // Staggered reveal for Why Slatebase points
      if (whyRef.current) {
        gsap.from(whyRef.current.querySelectorAll('.why-item'), {
          opacity: 0,
          y: 30,
          stagger: 0.12,
          duration: 0.7,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: whyRef.current,
            start: 'top 85%',
          },
        });
      }
    });

    return () => heroCtx.revert();
  }, []);
  return (
    <div className="min-h-screen bg-[#0A0A0B] text-zinc-100 selection:bg-indigo-500/30 selection:text-indigo-200">
      <Navbar />

      {/* Hero Section */}
      <section ref={heroRef} className="relative pt-24 pb-20 md:pt-32 md:pb-28 overflow-hidden bg-grid-pattern glow-mesh">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-xs text-indigo-400 font-medium mb-8">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
            <span>Built on Appwrite open-source core & wholesale European compute</span>
          </div>

          {/* Headline */}
          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-white max-w-4xl mx-auto leading-[1.1]">
            A clean slate <br className="hidden sm:inline" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-teal-300 to-indigo-300">
              for your backend.
            </span>
          </h1>

          {/* Subheading */}
          <p className="mt-6 text-base sm:text-lg lg:text-xl text-zinc-400 max-w-2xl mx-auto leading-relaxed">
            Auth, database, storage, and realtime — provisioned in under 90 seconds. No AWS console, no DevOps team, no surprise bill.
          </p>

          {/* CTAs */}
          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link href="/dashboard/new">
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} transition={springConfig}>
                <Button variant="primary" size="lg" className="w-full sm:w-auto gap-2">
                  Start building free
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </motion.div>
            </Link>
            <a href="#pricing">
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} transition={springConfig}>
                <Button variant="outline" size="lg" className="w-full sm:w-auto">
                  View pricing
                </Button>
              </motion.div>
            </a>
          </div>

          {/* Metrics bar */}
          <div className="mt-16 pt-10 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-3xl mx-auto text-left">
            <div>
              <div className="text-2xl sm:text-3xl font-bold font-mono text-white">&lt; 90s</div>
              <div className="text-xs text-zinc-400 mt-1">Spin-up to live backend</div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-bold font-mono text-indigo-400">100%</div>
              <div className="text-xs text-zinc-400 mt-1">Isolated single-tenant pods</div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-bold font-mono text-white">0</div>
              <div className="text-xs text-zinc-400 mt-1">Vendor lock-in dread</div>
            </div>
          </div>
        </div>
      </section>

      {/* Social proof strip (placeholder — swap for real logos/testimonials once available) */}
      <section className="border-t border-white/[0.06] bg-[#08080A] py-6">
        <p className="text-center text-xs text-zinc-500 tracking-wide">
          Backed by builders, not buzzwords.
        </p>
      </section>

      {/* How it works */}
      <section id="how-it-works" ref={howItWorksRef} className="py-20 border-t border-white/[0.06] bg-[#0A0A0E]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <Badge variant="info" className="mb-3">How it works</Badge>
            <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
              From sign-up to shipped, in three steps
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="step-card rounded-2xl border border-white/[0.08] bg-[#0D0D10] p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 text-sm font-mono font-semibold">1</div>
                <Zap className="w-4 h-4 text-indigo-400" />
              </div>
              <h3 className="text-white font-semibold mb-2">Sign up</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">Pick a plan — no credit card required for Starter.</p>
            </div>
            <div className="step-card rounded-2xl border border-white/[0.08] bg-[#0D0D10] p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 text-sm font-mono font-semibold">2</div>
                <Terminal className="w-4 h-4 text-indigo-400" />
              </div>
              <h3 className="text-white font-semibold mb-2">Watch it provision</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">Your isolated backend spins up live, in view.</p>
            </div>
            <div className="step-card rounded-2xl border border-white/[0.08] bg-[#0D0D10] p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 text-sm font-mono font-semibold">3</div>
                <Globe className="w-4 h-4 text-indigo-400" />
              </div>
              <h3 className="text-white font-semibold mb-2">Connect your app</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">Copy your API key, ship.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Architecture Visualizer Section */}
      <section id="architecture" className="py-20 border-t border-white/[0.06] bg-[#0A0A0B]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <Badge variant="teal" dot className="mb-3">Physical Container Isolation</Badge>
            <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
              Container-per-tenant on wholesale bare-metal
            </h2>
            <p className="mt-3 text-sm text-zinc-400">
              Unlike shared-database providers where a single runaway query degrades neighboring customers, Slatebase assigns dedicated MariaDB and Appwrite engines per project.
            </p>
          </div>

          <ArchitectureVisualizer />
        </div>
      </section>

      {/* What you get */}
      <section id="features" className="py-20 border-t border-white/[0.06] bg-[#0A0A0E]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5 space-y-6">
              <Badge variant="info">What you get</Badge>
              <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
                One unified SDK. Zero fragmented APIs.
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Connect in seconds using official Appwrite SDKs in TypeScript, Python, Flutter, Swift, Kotlin, and Go. Everything from user sessions to real-time database queries works out-of-the-box.
              </p>

              <div className="space-y-3 pt-2">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                  <span className="text-xs text-zinc-300">
                    <strong className="text-white">Auth:</strong> email/password, magic link, Google/GitHub/Apple OAuth, out of the box.
                  </span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                  <span className="text-xs text-zinc-300">
                    <strong className="text-white">Database:</strong> structured collections with permissions and relationships, no schema migrations to hand-write.
                  </span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                  <span className="text-xs text-zinc-300">
                    <strong className="text-white">Storage:</strong> file upload, serving, and image transforms with access rules.
                  </span>
                </div>
                <div className="flex items-start gap-3">
                  <Radio className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                  <span className="text-xs text-zinc-300">
                    <strong className="text-white">Realtime:</strong> subscribe to changes as they happen, no polling.
                  </span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                  <span className="text-xs text-zinc-300">
                    <strong className="text-white">Functions:</strong> run your own logic in Node, Python, or Deno.
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <CodePlayground />
            </div>
          </div>
        </div>
      </section>

      {/* Why Slatebase */}
      <section id="why" ref={whyRef} className="py-20 border-t border-white/[0.06] bg-[#0A0A0B]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
              Why Slatebase
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="why-item">
              <h3 className="text-white font-semibold mb-2">Faster to first query</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Most backends make you configure before you can build. We flip that — you&apos;re querying real data in your first session.
              </p>
            </div>
            <div className="why-item">
              <h3 className="text-white font-semibold mb-2">Fair pricing</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                No surprise egress bills. Plans are flat and predictable, and you&apos;ll see exactly what you&apos;re paying for before you commit.
              </p>
            </div>
            <div className="why-item">
              <h3 className="text-white font-semibold mb-2">No lock-in</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Standard REST/realtime APIs. Export your data whenever you want.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Calculator Section */}
      <section id="pricing" className="py-20 border-t border-white/[0.06] bg-[#0A0A0D]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <Badge variant="teal" dot className="mb-3">Transparent Unit Economics</Badge>
            <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
              Flat, predictable plans
            </h2>
            <p className="mt-3 text-sm text-zinc-400">
              We pass wholesale European compute rates through to you, and you&apos;ll see exactly what you&apos;re paying for before you commit — no surprise egress bills.
            </p>
          </div>

          <PricingCalculator />
        </div>
      </section>

      {/* CTA Footer Section */}
      <section className="py-20 border-t border-white/[0.06] bg-gradient-to-b from-[#0A0A0B] to-[#12121A] text-center">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl sm:text-5xl font-bold text-white tracking-tight">
            Ship your backend before your coffee&apos;s cold.
          </h2>
          <div className="mt-8 flex justify-center">
            <Link href="/dashboard/new">
              <Button variant="primary" size="lg" className="gap-2">
                Start building free
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Status / trust note */}
      <section className="border-t border-white/[0.06] bg-[#08080A] py-8">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 flex items-start gap-3 text-xs text-zinc-500 leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
          <p>
            Slatebase is in public beta. We&apos;re transparent about it:{' '}
            <Link href="/status" className="underline hover:text-zinc-300 transition-colors">our status page</Link>{' '}
            shows real uptime, and we don&apos;t yet offer a formal SLA. Early users get grandfathered pricing when that changes.
          </p>
        </div>
      </section>

      {/* Legal & Compliance Footer (Section 6) */}
      <footer id="compliance" className="border-t border-white/[0.08] bg-[#08080A] py-12 text-xs text-zinc-500 scroll-mt-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-400" />
            <span className="font-semibold text-zinc-300">Slatebase Cloud Inc.</span>
            <span>· All rights reserved.</span>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <a href="#compliance" className="hover:text-zinc-300 transition-colors">Terms of Service</a>
            <a href="#compliance" className="hover:text-zinc-300 transition-colors">Privacy Policy & DPA</a>
            <a href="#compliance" className="hover:text-zinc-300 transition-colors">GDPR & DPDP Compliance</a>
            <a href="#compliance" className="hover:text-zinc-300 transition-colors">Data Residency (DE/FI/FR)</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
