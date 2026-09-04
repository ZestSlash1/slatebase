'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Button } from '@slatebase/ui';

export const Navbar: React.FC = () => {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/[0.06] bg-[#0A0A0B]/80 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="hidden sm:flex items-center bg-white px-3 py-1.5 rounded-lg shadow-sm group-hover:bg-white/95 transition-all">
            <img
              src="/brand/Slatebase_Lockup.svg"
              alt="Slatebase"
              className="h-6 w-auto object-contain"
            />
          </div>
          <div className="flex sm:hidden items-center bg-white p-1.5 rounded-lg shadow-sm group-hover:bg-white/95 transition-all">
            <img
              src="/brand/Slatebase_Mark.svg"
              alt="Slatebase"
              className="h-6 w-6 object-contain"
            />
          </div>
          <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            v1.0
          </span>
        </Link>

        {/* Navigation Links */}
        <nav className="hidden md:flex items-center gap-8 text-sm text-zinc-400 font-medium">
          <Link href="/#features" className="hover:text-zinc-100 transition-colors">Features</Link>
          <Link href="/#architecture" className="hover:text-zinc-100 transition-colors">Architecture</Link>
          <Link href="/#pricing" className="hover:text-zinc-100 transition-colors">Pricing</Link>
          <Link href="/status" className="hover:text-zinc-100 transition-colors">Status</Link>
          <a href="https://appwrite.io/docs" target="_blank" rel="noreferrer" className="hover:text-zinc-100 transition-colors">Docs</a>
        </nav>

        {/* Right CTA */}
        <div className="flex items-center gap-3">
          <Link href="/dashboard">
            <Button variant="ghost" size="sm" className="hidden sm:inline-flex text-zinc-300">
              Sign In
            </Button>
          </Link>
          <Link href="/dashboard">
            <Button variant="primary" size="sm" className="gap-1.5">
              Launch Console
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
      </div>
    </header>
  );
};
