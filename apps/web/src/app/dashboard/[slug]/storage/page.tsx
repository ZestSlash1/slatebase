'use client';

import React, { useState, useEffect, use } from 'react';
import {
  UploadCloud,
  File,
  Download,
  Search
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
  TableCell
} from '@slatebase/ui';
import { DashboardSidebar } from '../../../../components/DashboardSidebar';
import { DashboardHeader } from '../../../../components/DashboardHeader';
import { fetchTenantStatus, fetchTenants } from '../../../../lib/api';

export default function StorageConsolePage({ params }: { params: Promise<{ slug: string }> }) {
  const unwrappedParams = use(params);
  const slug = unwrappedParams.slug;

  const [tenant, setTenant] = useState<Tenant>(() => db.getTenantBySlug(slug) || db.getTenants()[0]);
  const [allTenants, setAllTenants] = useState<Tenant[]>(() => db.getTenants());
  const [activeBucket, setActiveBucket] = useState('assets');
  const [search, setSearch] = useState('');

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
        // Fallback to local db state
      }
    }
    loadData();
  }, [slug]);

  const buckets = [
    { id: 'assets', name: 'assets', filesCount: 340, totalSize: '1.2 GB', access: 'Public Read' },
    { id: 'documents', name: 'documents', filesCount: 88, totalSize: '480 MB', access: 'Authenticated Only' },
    { id: 'backups', name: 'backups', filesCount: 12, totalSize: '2.8 GB', access: 'Private Admin' },
  ];

  const [files, setFiles] = useState([
    { id: 'file_01', name: 'hero-banner.png', size: '2.4 MB', type: 'image/png', bucket: 'assets', uploaded: '2026-09-03' },
    { id: 'file_02', name: 'onboarding-flow.mov', size: '28.1 MB', type: 'video/quicktime', bucket: 'assets', uploaded: '2026-09-02' },
    { id: 'file_03', name: 'user-contract-2026.pdf', size: '420 KB', type: 'application/pdf', bucket: 'documents', uploaded: '2026-09-01' },
    { id: 'file_04', name: 'db-snapshot-daily.tar.gz', size: '1.4 GB', type: 'application/gzip', bucket: 'backups', uploaded: '2026-09-04' },
  ]);

  const handleSimulateUpload = () => {
    const newFile = {
      id: `file_${Math.floor(Math.random() * 900 + 100)}`,
      name: `asset-${Date.now().toString().slice(-4)}.webp`,
      size: '640 KB',
      type: 'image/webp',
      bucket: activeBucket,
      uploaded: new Date().toISOString().split('T')[0],
    };
    setFiles([newFile, ...files]);
  };

  const filteredFiles = files
    .filter((f) => f.bucket === activeBucket)
    .filter((f) => !search || f.name.toLowerCase().includes(search.toLowerCase()));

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
                <h1 className="text-xl font-bold tracking-tight text-white">S3-Compatible Object Storage</h1>
                <Badge variant="teal">MinIO S3 Backend</Badge>
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                Zero-egress local NVMe object storage with S3 protocol parity and image optimization.
              </p>
            </div>

            <Button
              variant="primary"
              size="sm"
              className="gap-1.5 text-xs"
              onClick={handleSimulateUpload}
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>Upload File</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Buckets List */}
            <div className="lg:col-span-3 space-y-3">
              <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider font-mono flex items-center justify-between">
                <span>Storage Buckets</span>
                <span className="text-[10px] text-zinc-600">{buckets.length} Total</span>
              </div>

              <div className="space-y-1.5">
                {buckets.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => setActiveBucket(b.id)}
                    className={`w-full p-3 rounded-xl text-left border transition-all ${
                      activeBucket === b.id
                        ? 'bg-[#181822] border-indigo-500/50 shadow-sm'
                        : 'bg-[#121216] border-white/[0.04] hover:border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white font-mono">{b.name}</span>
                      <span className="text-[10px] font-mono text-zinc-400">{b.totalSize}</span>
                    </div>
                    <div className="text-[10px] text-zinc-500 mt-1">
                      {b.filesCount} files · {b.access}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Files Explorer */}
            <div className="lg:col-span-9 space-y-4">
              {/* Dropzone */}
              <div
                onClick={handleSimulateUpload}
                className="p-6 rounded-xl border border-dashed border-white/20 hover:border-indigo-400/50 bg-[#101014] text-center cursor-pointer transition-all group"
              >
                <UploadCloud className="w-8 h-8 text-zinc-500 group-hover:text-indigo-400 mx-auto mb-2 transition-colors" />
                <div className="text-xs font-semibold text-zinc-200">
                  Drop files here or click to upload to bucket <span className="font-mono text-indigo-400">[{activeBucket}]</span>
                </div>
                <div className="text-[11px] text-zinc-500 mt-0.5">
                  Images, videos, documents up to 50MB per file
                </div>
              </div>

              {/* Search Filter Bar */}
              <div className="p-3 rounded-xl bg-[#121216] border border-white/[0.06] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-1">
                  <Search className="w-4 h-4 text-zinc-400" />
                  <input
                    type="text"
                    placeholder={`Search files in bucket [${activeBucket}]...`}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full bg-transparent text-xs text-white placeholder:text-zinc-600 focus:outline-none"
                  />
                </div>
                <span className="text-[11px] font-mono text-zinc-500">
                  {filteredFiles.length} {filteredFiles.length === 1 ? 'file' : 'files'}
                </span>
              </div>

              {/* Table */}
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>File Name</TableHead>
                    <TableHead>MIME Type</TableHead>
                    <TableHead>Size</TableHead>
                    <TableHead>Bucket</TableHead>
                    <TableHead>Uploaded At</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredFiles.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-xs text-zinc-500">
                        {search ? `No files matching "${search}" found in bucket [${activeBucket}].` : `No files stored in bucket [${activeBucket}].`}
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredFiles.map((file) => (
                      <TableRow key={file.id}>
                        <TableCell className="font-medium text-white flex items-center gap-2">
                          <File className="w-4 h-4 text-indigo-400" />
                          <span>{file.name}</span>
                        </TableCell>
                        <TableCell className="text-zinc-400 font-mono text-[11px]">{file.type}</TableCell>
                        <TableCell className="font-mono">{file.size}</TableCell>
                        <TableCell className="text-zinc-400 font-mono">{file.bucket}</TableCell>
                        <TableCell className="text-zinc-500">{file.uploaded}</TableCell>
                        <TableCell className="text-right">
                          <button className="p-1 hover:text-white rounded hover:bg-white/5 transition-colors" title="Download file">
                            <Download className="w-3.5 h-3.5 text-zinc-400" />
                          </button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
