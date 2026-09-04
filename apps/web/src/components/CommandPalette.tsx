'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import {
  Search,
  Database,
  Users,
  HardDrive,
  Cpu,
  FileText,
  Settings,
  PlusCircle,
  Key,
  ExternalLink,
  Layers
} from 'lucide-react';

export const CommandPalette: React.FC<{ currentSlug?: string }> = ({ currentSlug: propSlug }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const router = useRouter();
  const pathname = usePathname();

  const pathParts = pathname?.split('/') || [];
  const extractedSlug = pathParts[1] === 'dashboard' && pathParts[2] && pathParts[2] !== 'new' ? pathParts[2] : undefined;
  const currentSlug = propSlug || extractedSlug || 'acme-api';

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const commands = [
    {
      category: 'Navigation',
      items: [
        { name: 'Project Overview', icon: Layers, path: `/dashboard/${currentSlug}` },
        { name: 'Database & Collections', icon: Database, path: `/dashboard/${currentSlug}/database` },
        { name: 'Auth & Users', icon: Users, path: `/dashboard/${currentSlug}/auth` },
        { name: 'Storage Buckets', icon: HardDrive, path: `/dashboard/${currentSlug}/storage` },
        { name: 'Serverless Functions', icon: Cpu, path: `/dashboard/${currentSlug}/functions` },
        { name: 'Live Logs Stream', icon: FileText, path: `/dashboard/${currentSlug}/logs` },
        { name: 'Settings & Billing', icon: Settings, path: `/dashboard/${currentSlug}/settings` },
      ],
    },
    {
      category: 'Actions',
      items: [
        { name: 'Provision New Project Stack', icon: PlusCircle, path: '/dashboard/new' },
        { name: 'Copy Production API Key', icon: Key, action: () => alert('Copied API key: sb_live_9f83a7c1b5204d88e2a198c0b7849e21') },
        { name: 'Appwrite Core Documentation', icon: ExternalLink, action: () => window.open('https://appwrite.io/docs', '_blank') },
      ],
    },
  ];

  const filteredCommands = commands.map((cat) => ({
    ...cat,
    items: cat.items.filter((item) =>
      item.name.toLowerCase().includes(query.toLowerCase())
    ),
  })).filter((cat) => cat.items.length > 0);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-24 p-4">
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity"
        onClick={() => setIsOpen(false)}
      />

      <div className="relative w-full max-w-xl rounded-xl bg-[#141417] border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.8)] overflow-hidden z-10 animate-in zoom-in-95 duration-100">
        <div className="flex items-center px-4 border-b border-white/[0.08]">
          <Search className="w-4 h-4 text-zinc-400 mr-3" />
          <input
            type="text"
            placeholder="Type a command or search console..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            className="w-full bg-transparent py-3.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-zinc-400 bg-zinc-800 rounded border border-white/10">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {filteredCommands.length === 0 ? (
            <div className="py-8 text-center text-xs text-zinc-500">
              No matching commands or navigation routes found.
            </div>
          ) : (
            filteredCommands.map((cat) => (
              <div key={cat.category} className="mb-2">
                <div className="px-2 py-1 text-[10px] font-semibold tracking-wider text-zinc-500 uppercase font-mono">
                  {cat.category}
                </div>
                {cat.items.map((item) => (
                  <button
                    key={item.name}
                    onClick={() => {
                      setIsOpen(false);
                      if (item.action) {
                        item.action();
                      } else if (item.path) {
                        router.push(item.path);
                      }
                    }}
                    className="w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-left text-xs text-zinc-300 hover:text-white hover:bg-white/[0.06] transition-colors group"
                  >
                    <item.icon className="w-4 h-4 text-zinc-400 group-hover:text-indigo-400 transition-colors" />
                    <span>{item.name}</span>
                  </button>
                ))}
              </div>
            ))
          )}
        </div>

        <div className="px-4 py-2 border-t border-white/[0.06] bg-[#101012] flex items-center justify-between text-[11px] text-zinc-500">
          <span>Navigate with arrows or click</span>
          <span className="font-mono">Slatebase Control Plane</span>
        </div>
      </div>
    </div>
  );
};
