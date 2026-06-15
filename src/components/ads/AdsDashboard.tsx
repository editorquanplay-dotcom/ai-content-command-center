"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';

type CampaignRow = {
  id: string;
  name: string;
  objective: string;
  status: string;
  spend: number;
  impressions: number;
  clicks: number;
  ctr: number;
  dailyBudget: number | null;
  aiOptimized: boolean;
  lastSyncAt: string | null;
  account: string;
};

type Summary = {
  total_campaigns: number;
  total_spend: number;
  total_impressions: number;
  total_clicks: number;
  avg_ctr: number;
  avg_cpc: number;
  status_breakdown: Record<string, number>;
};

const STATUS_COLORS: Record<string, string> = {
  ACTIVE: '#10B981',
  PAUSED: '#F59E0B',
  ARCHIVED: '#94A3B8',
  DELETED: '#EF4444',
};

function MetricCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="text-xs font-medium uppercase tracking-wider text-slate-500">{label}</div>
      <div className="mt-2 text-2xl font-bold text-slate-900">{value}</div>
      {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

function fmt(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString('vi-VN');
}

function fmtVND(n: number) {
  return n.toLocaleString('vi-VN') + ' ₫';
}

export default function AdsDashboard() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');

  async function load() {
    setLoading(true);
    try {
      const res = await fetch('/api/ads/dashboard');
      const data = await res.json();
      if (data.ok) {
        setSummary(data.summary);
        setCampaigns(data.campaigns || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  useEffect(() => {
    const timer = setInterval(load, 60000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quảng cáo Facebook Ads</h1>
          <div className="mt-1 flex items-center gap-3">
            <p className="text-sm text-slate-500">Dashboard tổng hợp hiệu suất quảng cáo</p>
            <span className="flex items-center gap-1.5 text-xs text-emerald-600">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              Tự động cập nhật mỗi 60s
            </span>
          </div>
        </div>
        <Link href="/ads/campaigns" className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
          Quản lý chiến dịch
        </Link>
      </div>

      {loading ? (
        <div className="py-20 text-center text-slate-400">Đang tải dữ liệu...</div>
      ) : !summary ? (
        <div className="py-20 text-center">
          <p className="text-slate-500">Chưa có tài khoản quảng cáo nào.</p>
          <p className="mt-2 text-sm text-slate-400">Vào Quản lý chiến dịch → Kết nối tài khoản Ads để bắt đầu.</p>
        </div>
      ) : (
        <>
          <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-5">
            <MetricCard label="Chiến dịch" value={String(summary.total_campaigns)} />
            <MetricCard label="Chi phí" value={fmtVND(summary.total_spend)} />
            <MetricCard label="Impressions" value={fmt(summary.total_impressions)} />
            <MetricCard label="Clicks" value={fmt(summary.total_clicks)} />
            <MetricCard label="CTR trung bình" value={`${summary.avg_ctr}%`} sub={`CPC: ${fmtVND(summary.avg_cpc)}`} />
          </div>

          <div className="mb-8 flex gap-3">
            {Object.entries(summary.status_breakdown).map(([status, count]) => (
              <div key={status} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm shadow-sm">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: STATUS_COLORS[status] || '#64748B' }} />
                <span className="text-slate-600">{status}</span>
                <span className="font-medium text-slate-900">{count}</span>
              </div>
            ))}
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-5 py-3">
              <h2 className="text-sm font-semibold text-slate-700">Chiến dịch gần đây</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-left text-xs uppercase text-slate-500">
                    <th className="px-5 py-3">Tên</th>
                    <th className="px-3 py-3">Trạng thái</th>
                    <th className="px-3 py-3">Mục tiêu</th>
                    <th className="px-3 py-3 text-right">Chi phí</th>
                    <th className="px-3 py-3 text-right">Impressions</th>
                    <th className="px-3 py-3 text-right">Clicks</th>
                    <th className="px-3 py-3 text-right">CTR</th>
                    <th className="px-3 py-3">AI</th>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.map((c) => (
                    <tr key={c.id} className="border-b border-slate-50 hover:bg-slate-50">
                      <td className="px-5 py-3 font-medium text-slate-900">{c.name}</td>
                      <td className="px-3 py-3">
                        <span className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs"
                          style={{ backgroundColor: `${STATUS_COLORS[c.status] || '#64748B'}15`, color: STATUS_COLORS[c.status] || '#64748B' }}>
                          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: STATUS_COLORS[c.status] || '#64748B' }} />
                          {c.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-slate-500">{c.objective.replace('OUTCOME_', '')}</td>
                      <td className="px-3 py-3 text-right text-slate-700">{fmtVND(c.spend)}</td>
                      <td className="px-3 py-3 text-right text-slate-700">{fmt(c.impressions)}</td>
                      <td className="px-3 py-3 text-right text-slate-700">{fmt(c.clicks)}</td>
                      <td className="px-3 py-3 text-right text-slate-700">{c.ctr}%</td>
                      <td className="px-3 py-3">{c.aiOptimized ? <span className="text-emerald-600">✓</span> : <span className="text-slate-300">—</span>}</td>
                    </tr>
                  ))}
                  {campaigns.length === 0 && (
                    <tr><td colSpan={8} className="px-5 py-8 text-center text-slate-400">Chưa có chiến dịch nào</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
