'use client';

import React, { useState, useEffect, use } from 'react';
import {
  Plus,
  Search,
  MoreVertical,
  Code2
} from 'lucide-react';
import { db, Tenant } from '@slatebase/db';
import {
  Button,
  Badge,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Dialog
} from '@slatebase/ui';
import { DashboardSidebar } from '../../../../components/DashboardSidebar';
import { DashboardHeader } from '../../../../components/DashboardHeader';
import { fetchTenantStatus, fetchTenants } from '../../../../lib/api';

export default function DatabaseConsolePage({ params }: { params: Promise<{ slug: string }> }) {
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

  const [activeCollection, setActiveCollection] = useState('orders');
  const [searchQuery, setSearchQuery] = useState('');
  const [isNewDocOpen, setIsNewDocOpen] = useState(false);
  const [newDocPayload, setNewDocPayload] = useState('{\n  "customerEmail": "sarah@acme.com",\n  "amount": 249.00,\n  "status": "completed",\n  "currency": "EUR"\n}');

  // Sample Documents
  const [documents, setDocuments] = useState([
    { id: 'doc_ord_9012', customerEmail: 'sarah@acme.com', amount: '€249.00', status: 'completed', createdAt: '2026-09-04 11:20:14' },
    { id: 'doc_ord_9013', customerEmail: 'marcus@startup.de', amount: '€1,200.00', status: 'completed', createdAt: '2026-09-04 11:15:02' },
    { id: 'doc_ord_9014', customerEmail: 'elena@nordic.io', amount: '€89.00', status: 'pending', createdAt: '2026-09-04 11:02:40' },
    { id: 'doc_ord_9015', customerEmail: 'hugo@paris.fr', amount: '€450.00', status: 'completed', createdAt: '2026-09-04 10:45:11' },
    { id: 'doc_ord_9016', customerEmail: 'johan@helsinki.fi', amount: '€320.00', status: 'refunded', createdAt: '2026-09-04 09:30:22' },
  ]);

  const collections = [
    { id: 'orders', name: 'orders', count: 1420, size: '2.4 MB' },
    { id: 'customers', name: 'customers', count: 890, size: '1.1 MB' },
    { id: 'products', name: 'products', count: 120, size: '420 KB' },
    { id: 'audit_logs', name: 'audit_logs', count: 18920, size: '14.8 MB' },
  ];

  const handleAddDocument = () => {
    try {
      const parsed = JSON.parse(newDocPayload);
      setDocuments([
        {
          id: `doc_ord_${Math.floor(Math.random() * 9000 + 1000)}`,
          customerEmail: parsed.customerEmail || 'test@user.io',
          amount: `€${parsed.amount || 99}.00`,
          status: parsed.status || 'completed',
          createdAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
        },
        ...documents,
      ]);
      setIsNewDocOpen(false);
    } catch {
      alert('Invalid JSON document payload');
    }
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
                <h1 className="text-xl font-bold tracking-tight text-white">Document Database</h1>
                <Badge variant="teal">Appwrite MariaDB Engine</Badge>
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                Schema validation, indexing, and row-level access control on your dedicated MariaDB instance.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                <Code2 className="w-3.5 h-3.5" />
                <span>Query Console</span>
              </Button>
              <Button
                variant="primary"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={() => setIsNewDocOpen(true)}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Document</span>
              </Button>
            </div>
          </div>

          {/* Database Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Collections Sidebar */}
            <div className="lg:col-span-3 space-y-3">
              <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider font-mono flex items-center justify-between">
                <span>Collections</span>
                <span className="text-[10px] text-zinc-600">{collections.length} Total</span>
              </div>

              <div className="space-y-1">
                {collections.map((col) => (
                  <button
                    key={col.id}
                    onClick={() => setActiveCollection(col.id)}
                    className={`w-full p-3 rounded-xl text-left border transition-all flex items-center justify-between ${
                      activeCollection === col.id
                        ? 'bg-[#181822] border-indigo-500/50 shadow-sm'
                        : 'bg-[#121216] border-white/[0.04] hover:border-white/10'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-semibold text-white font-mono">{col.name}</div>
                      <div className="text-[10px] text-zinc-500 mt-0.5">{col.count} documents</div>
                    </div>
                    <span className="text-[10px] font-mono text-zinc-500">{col.size}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Document Browser Table */}
            <div className="lg:col-span-9 space-y-4">
              <div className="p-3 rounded-xl bg-[#121216] border border-white/[0.06] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-1">
                  <Search className="w-4 h-4 text-zinc-400" />
                  <input
                    type="text"
                    placeholder="Search documents by ID or customer email..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-transparent text-xs text-white placeholder:text-zinc-600 focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="font-mono text-[10px]">
                    Collection: {activeCollection}
                  </Badge>
                </div>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Document ID</TableHead>
                    <TableHead>Customer Email</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created At</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {documents
                    .filter((d) =>
                      d.customerEmail.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      d.id.toLowerCase().includes(searchQuery.toLowerCase())
                    )
                    .map((doc) => (
                      <TableRow key={doc.id}>
                        <TableCell className="font-mono text-indigo-400 font-semibold">{doc.id}</TableCell>
                        <TableCell>{doc.customerEmail}</TableCell>
                        <TableCell className="font-semibold text-white">{doc.amount}</TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              doc.status === 'completed'
                                ? 'success'
                                : doc.status === 'pending'
                                ? 'warning'
                                : 'error'
                            }
                            dot
                          >
                            {doc.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-zinc-500">{doc.createdAt}</TableCell>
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
          </div>
        </main>
      </div>

      {/* New Document Dialog */}
      <Dialog
        isOpen={isNewDocOpen}
        onClose={() => setIsNewDocOpen(false)}
        title="Insert New Document"
        description={`Add a JSON payload to collection [${activeCollection}].`}
      >
        <div className="space-y-4">
          <textarea
            value={newDocPayload}
            onChange={(e) => setNewDocPayload(e.target.value)}
            rows={7}
            className="w-full rounded-lg bg-[#0E0E12] p-3 text-xs font-mono text-zinc-200 border border-white/10 focus:outline-none focus:border-indigo-500"
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setIsNewDocOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleAddDocument}>
              Insert Document
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
