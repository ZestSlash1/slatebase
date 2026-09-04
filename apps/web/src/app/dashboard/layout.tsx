import React from 'react';
import { CommandPalette } from '../../components/CommandPalette';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#0A0A0B] text-zinc-100 flex flex-col selection:bg-indigo-500/30 selection:text-indigo-200">
      <CommandPalette />
      {children}
    </div>
  );
}
