'use client';

import React, { useState, useEffect, use } from 'react';
import {
  Plus,
  Search,
  MoreVertical
} from 'lucide-react';
import { db, Tenant } from '@slatebase/db';
import {
  Button,
  Badge,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Switch,
  Dialog,
  Input
} from '@slatebase/ui';
import { DashboardSidebar } from '../../../../components/DashboardSidebar';
import { DashboardHeader } from '../../../../components/DashboardHeader';
import { fetchTenantStatus, fetchTenants } from '../../../../lib/api';

export default function AuthConsolePage({ params }: { params: Promise<{ slug: string }> }) {
  const unwrappedParams = use(params);
  const slug = unwrappedParams.slug;
  const [tenant, setTenant] = useState<Tenant>(() => db.getTenantBySlug(slug) || db.getTenants()[0]);
  const [allTenants, setAllTenants] = useState<Tenant[]>(() => db.getTenants());

  useEffect(() => {
    async function loadData() {
      try {
        const [statusData, tenantsData] = await Promise.all([
          fetchTenantStatus(slug).catch(() => null),
          fetchTenants().catch(() => ({ tenants: db.getTenants(), isLiveBackend: false })),
        ]);
        if (statusData?.tenant) setTenant(statusData.tenant);
        if (tenantsData?.tenants) setAllTenants(tenantsData.tenants);
      } catch {
        // Fallback
      }
    }
    loadData();
  }, [slug]);

  const [search, setSearch] = useState('');
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');

  // Auth Provider Toggles
  const [providers, setProviders] = useState({
    emailPassword: true,
    magicLink: true,
    github: true,
    google: true,
    apple: false,
  });

  const [users, setUsers] = useState([
    { id: 'usr_89201', name: 'Alex Rivera', email: 'alex@slatebase.dev', provider: 'Email', status: 'verified', joined: '2026-08-01' },
    { id: 'usr_89202', name: 'Sophia Chen', email: 'sophia@acmeventures.com', provider: 'GitHub', status: 'verified', joined: '2026-08-12' },
    { id: 'usr_89203', name: 'Liam O\'Connor', email: 'liam@dublin.ie', provider: 'Google', status: 'verified', joined: '2026-08-18' },
    { id: 'usr_89204', name: 'Emma Watson', email: 'emma@oxford.uk', provider: 'Magic Link', status: 'unverified', joined: '2026-09-02' },
  ]);

  const handleCreateUser = () => {
    if (!newEmail) return;
    setUsers([
      {
        id: `usr_${Math.floor(Math.random() * 90000 + 10000)}`,
        name: newName || newEmail.split('@')[0],
        email: newEmail,
        provider: 'Email',
        status: 'verified',
        joined: new Date().toISOString().split('T')[0],
      },
      ...users,
    ]);
    setNewEmail('');
    setNewName('');
    setIsAddUserOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-[#0A0A0B]">
      <DashboardSidebar currentTenant={tenant} allTenants={allTenants} />

      <div className="flex-1 flex flex-col min-w-0">
        <DashboardHeader tenant={tenant} />

        <main className="p-6 lg:p-8 space-y-6 max-w-7xl">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-white">Authentication & Identity</h1>
                <Badge variant="teal">Appwrite Auth Core</Badge>
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                Manage user directories, OAuth identity providers, magic links, and session security.
              </p>
            </div>

            <Button
              variant="primary"
              size="sm"
              className="gap-1.5 text-xs"
              onClick={() => setIsAddUserOpen(true)}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Invite User</span>
            </Button>
          </div>

          {/* Provider Toggles Bar */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Enabled Auth Methods</CardTitle>
              <CardDescription>Toggle identity providers for your tenant application</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                <div className="p-3 rounded-lg bg-[#16161C] border border-white/[0.04] flex items-center justify-between">
                  <span className="text-xs text-zinc-200">Email / Password</span>
                  <Switch
                    checked={providers.emailPassword}
                    onCheckedChange={(c) => setProviders({ ...providers, emailPassword: c })}
                  />
                </div>
                <div className="p-3 rounded-lg bg-[#16161C] border border-white/[0.04] flex items-center justify-between">
                  <span className="text-xs text-zinc-200">Magic Link</span>
                  <Switch
                    checked={providers.magicLink}
                    onCheckedChange={(c) => setProviders({ ...providers, magicLink: c })}
                  />
                </div>
                <div className="p-3 rounded-lg bg-[#16161C] border border-white/[0.04] flex items-center justify-between">
                  <span className="text-xs text-zinc-200">GitHub OAuth</span>
                  <Switch
                    checked={providers.github}
                    onCheckedChange={(c) => setProviders({ ...providers, github: c })}
                  />
                </div>
                <div className="p-3 rounded-lg bg-[#16161C] border border-white/[0.04] flex items-center justify-between">
                  <span className="text-xs text-zinc-200">Google OAuth</span>
                  <Switch
                    checked={providers.google}
                    onCheckedChange={(c) => setProviders({ ...providers, google: c })}
                  />
                </div>
                <div className="p-3 rounded-lg bg-[#16161C] border border-white/[0.04] flex items-center justify-between">
                  <span className="text-xs text-zinc-200">Apple OAuth</span>
                  <Switch
                    checked={providers.apple}
                    onCheckedChange={(c) => setProviders({ ...providers, apple: c })}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* User Directory Table */}
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-[#121216] border border-white/[0.06] flex items-center justify-between">
              <div className="flex items-center gap-2 flex-1">
                <Search className="w-4 h-4 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Search users by name, email, or user ID..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full bg-transparent text-xs text-white placeholder:text-zinc-600 focus:outline-none"
                />
              </div>
              <Badge variant="outline" className="font-mono text-[10px]">
                {users.length} Users Total
              </Badge>
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User ID</TableHead>
                  <TableHead>Full Name</TableHead>
                  <TableHead>Email Address</TableHead>
                  <TableHead>Auth Provider</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Joined Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users
                  .filter((u) =>
                    u.email.toLowerCase().includes(search.toLowerCase()) ||
                    u.name.toLowerCase().includes(search.toLowerCase())
                  )
                  .map((u) => (
                    <TableRow key={u.id}>
                      <TableCell className="font-mono text-indigo-400 font-semibold">{u.id}</TableCell>
                      <TableCell className="text-white font-medium">{u.name}</TableCell>
                      <TableCell>{u.email}</TableCell>
                      <TableCell className="text-zinc-400">{u.provider}</TableCell>
                      <TableCell>
                        <Badge variant={u.status === 'verified' ? 'success' : 'warning'} dot>
                          {u.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-zinc-500">{u.joined}</TableCell>
                      <TableCell className="text-right">
                        <button className="p-1 hover:text-white rounded hover:bg-white/5 transition-colors">
                          <MoreVertical className="w-4 h-4 text-zinc-500" />
                        </button>
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </div>
        </main>
      </div>

      {/* Add User Dialog */}
      <Dialog
        isOpen={isAddUserOpen}
        onClose={() => setIsAddUserOpen(false)}
        title="Invite New User"
        description="Creates an account in your tenant database and issues credentials."
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">Full Name</label>
            <Input
              placeholder="e.g. Elena Rostova"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">Email Address</label>
            <Input
              placeholder="elena@example.com"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setIsAddUserOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleCreateUser}>
              Create User
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
