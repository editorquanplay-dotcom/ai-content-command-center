"use client";

import { useEffect, useState } from 'react';
import CampaignForm from './CampaignForm';

type Campaign = {
  id: string;
  name: string;
  objective: string;
  status: string;
  spend: number;
  impressions: number;
  clicks: number;
  externalId?: string;
  dailyBudget?: number;
  aiOptimized: boolean;
  adAccount?: { name: string; accountId: string };
};

type AdAccount = { id: string; accountId: string; name: string; currency: string; status: string };

const OBJECTIVES = [
  { value: 'OUTCOME_TRAFFIC', label: 'Traffic' },
  { value: 'OUTCOME_LEADS', label: 'Lead Generation' },
  { value: 'OUTCOME_SALES', label: 'Sales' },
  { value: 'OUTCOME_AWARENESS', label: 'Brand Awareness' },
  { value: 'OUTCOME_ENGAGEMENT', label: 'Engagement' },
];

export default function CampaignList() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [accounts, setAccounts] = useState<AdAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showConnect, setShowConnect] = useState(false);
  const [connectToken, setConnectToken] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [connectMsg, setConnectMsg] = useState('');
  const [publishing, setPublishing] = useState<string | null>(null);
  const [syncingAccount, setSyncingAccount] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const [campRes, accRes] = await Promise.all([
        fetch('/api/ads/campaigns').then(r => r.json()),
        fetch('/api/ads/accounts').then(r => r.json()),
      ]);
      setCampaigns(campRes.campaigns || []);
      setAccounts(accRes.accounts || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  useEffect(() => {
    const timer = setInterval(load, 60000);
    return () => clearInterval(timer);
  }, []);

  async function connectAccount() {
    if (!connectToken.trim()) return;
    setConnecting(true);
    setConnectMsg('');
    try {
      const res = await fetch('/api/ads/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ access_token: connectToken }),
      });
      const data = await res.json();
      if (data.ok) {
        setConnectToken('');
        setShowConnect(false);
        setConnectMsg(`Đã kết nối ${data.accounts?.length || 0} tài khoản`);
        load();
      } else {
        setConnectMsg(data.error || 'Lỗi kết nối');
      }
    } finally {
      setConnecting(false);
      setTimeout(() => setConnectMsg(''), 5000);
    }
  }

  async function publishCampaign(id: string) {
    setPublishing(id);
    try {
      const res = await fetch('/api/ads/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ campaign_id: id }),
      });
      const data = await res.json();
      if (data.ok) load();
      else setConnectMsg(data.error || 'Lỗi publish');
    } finally {
      setPublishing(null);
    }
  }

  async function syncInsights(accountId: string) {
    setSyncingAccount(accountId);
    try {
      const res = await fetch(`/api/ads/insights?account_id=${accountId}`);
      const data = await res.json();
      if (data.ok) load();
    } finally {
      setSyncingAccount(null);
    }
  }

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quản lý chiến dịch quảng cáo</h1>
          <span className="flex items-center gap-1.5 text-xs text-emerald-600 mt-1">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            Tự động cập nhật mỗi 60s
          </span>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowConnect(!showConnect)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">
            {showConnect ? 'Đóng' : '+ Kết nối tài khoản'}
          </button>
          <button onClick={() => setShowForm(!showForm)} className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
            {showForm ? 'Đóng' : '+ Tạo chiến dịch'}
          </button>
        </div>
      </div>

      {connectMsg && (
        <div className="mb-4 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm text-blue-700">{connectMsg}</div>
      )}

      {showConnect && (
        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <h3 className="font-semibold text-amber-800">Kết nối tài khoản Ads</h3>
          <p className="mt-1 text-sm text-amber-700">Nhập Facebook Access Token có quyền ads_management để thêm tài khoản mới.</p>
          <div className="mt-3 flex gap-2">
            <input
              type="text"
              placeholder="Paste access token..."
              value={connectToken}
              onChange={(e) => setConnectToken(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && connectAccount()}
              className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            <button onClick={connectAccount} disabled={connecting}
              className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50">
              {connecting ? 'Đang kết nối...' : 'Kết nối'}
            </button>
          </div>
        </div>
      )}

      {accounts.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-3">
          {accounts.map((a) => (
            <div key={a.id} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm shadow-sm">
              <span className="font-medium text-slate-900">{a.name}</span>
              <span className="text-slate-400">{a.accountId}</span>
              <button onClick={() => syncInsights(a.accountId)} disabled={syncingAccount === a.accountId}
                className="text-blue-600 hover:text-blue-800 disabled:opacity-50">
                {syncingAccount === a.accountId ? 'Syncing...' : 'Sync'}
              </button>
            </div>
          ))}
        </div>
      )}

      {showForm && accounts.length > 0 && (
        <CampaignForm accounts={accounts} objectives={OBJECTIVES} onCreated={() => { setShowForm(false); load(); }} />
      )}

      {loading ? (
        <div className="py-20 text-center text-slate-400">Đang tải...</div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs uppercase text-slate-500">
                  <th className="px-5 py-3">Tên</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Objective</th>
                  <th className="px-3 py-3 text-right">Budget/ngày</th>
                  <th className="px-3 py-3 text-right">Chi phí</th>
                  <th className="px-3 py-3 text-right">Clicks</th>
                  <th className="px-3 py-3">Facebook</th>
                  <th className="px-3 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {campaigns.map((c) => (
                  <tr key={c.id} className="border-b border-slate-50 hover:bg-slate-50">
                    <td className="px-5 py-3 font-medium text-slate-900">{c.name}</td>
                    <td className="px-3 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${c.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                        {c.status}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-slate-500">{c.objective.replace('OUTCOME_', '')}</td>
                    <td className="px-3 py-3 text-right text-slate-700">{c.dailyBudget ? `${Number(c.dailyBudget).toLocaleString('vi-VN')} ₫` : '—'}</td>
                    <td className="px-3 py-3 text-right text-slate-700">{Number(c.spend).toLocaleString('vi-VN')} ₫</td>
                    <td className="px-3 py-3 text-right text-slate-700">{c.clicks}</td>
                    <td className="px-3 py-3">{c.externalId ? <span className="text-emerald-600 text-xs">Synced</span> : <span className="text-slate-400 text-xs">Local</span>}</td>
                    <td className="px-3 py-3">
                      {!c.externalId && (
                        <button onClick={() => publishCampaign(c.id)} disabled={publishing === c.id}
                          className="text-blue-600 hover:text-blue-800 text-xs disabled:opacity-50">
                          {publishing === c.id ? 'Đang đẩy...' : 'Push to FB'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {campaigns.length === 0 && (
                  <tr><td colSpan={8} className="px-5 py-8 text-center text-slate-400">Chưa có chiến dịch nào</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
