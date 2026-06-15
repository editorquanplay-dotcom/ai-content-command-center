"use client";

import { useState } from 'react';

type Props = {
  accounts: { id: string; accountId: string; name: string }[];
  objectives: { value: string; label: string }[];
  onCreated: () => void;
};

export default function CampaignForm({ accounts, objectives, onCreated }: Props) {
  const [name, setName] = useState('');
  const [accountId, setAccountId] = useState(accounts[0]?.accountId || '');
  const [objective, setObjective] = useState('OUTCOME_TRAFFIC');
  const [dailyBudget, setDailyBudget] = useState('');
  const [pushToFb, setPushToFb] = useState(false);
  const [aiContent, setAiContent] = useState('');
  const [aiResult, setAiResult] = useState<any>(null);
  const [optimizing, setOptimizing] = useState(false);
  const [saving, setSaving] = useState(false);

  async function optimizeWithAI() {
    if (!aiContent.trim()) return;
    setOptimizing(true);
    try {
      const res = await fetch('/api/ads/ai-optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: aiContent, objective }),
      });
      const data = await res.json();
      if (data.ok) setAiResult(data.optimization);
    } finally {
      setOptimizing(false);
    }
  }

  async function submit() {
    if (!name.trim() || !accountId) return;
    setSaving(true);
    try {
      const res = await fetch('/api/ads/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account_id: accountId,
          name,
          objective,
          daily_budget: dailyBudget ? parseInt(dailyBudget) : undefined,
          push_to_facebook: pushToFb,
          status: 'PAUSED',
        }),
      });
      const data = await res.json();
      if (data.ok) onCreated();
      else alert(data.error || 'Lỗi tạo chiến dịch');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mb-6 rounded-2xl border border-slate-700/50 bg-slate-800/60 p-6">
      <h3 className="mb-4 text-lg font-semibold">Tạo chiến dịch mới</h3>

      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs text-slate-400">Tài khoản Ads</label>
          <select value={accountId} onChange={(e) => setAccountId(e.target.value)}
            className="w-full rounded-xl border border-slate-600 bg-slate-900 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none">
            {accounts.map((a) => <option key={a.accountId} value={a.accountId}>{a.name} ({a.accountId})</option>)}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-400">Tên chiến dịch</label>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="VD: Summer Sale 2026"
            className="w-full rounded-xl border border-slate-600 bg-slate-900 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none" />
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-400">Mục tiêu</label>
          <select value={objective} onChange={(e) => setObjective(e.target.value)}
            className="w-full rounded-xl border border-slate-600 bg-slate-900 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none">
            {objectives.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-400">Budget/ngày (VND)</label>
          <input type="number" value={dailyBudget} onChange={(e) => setDailyBudget(e.target.value)} placeholder="500000"
            className="w-full rounded-xl border border-slate-600 bg-slate-900 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none" />
        </div>
      </div>

      {/* AI Optimization */}
      <div className="mt-5 rounded-xl border border-purple-500/30 bg-purple-900/20 p-4">
        <h4 className="text-sm font-semibold text-purple-300">AI Tối ưu nội dung quảng cáo</h4>
        <textarea value={aiContent} onChange={(e) => setAiContent(e.target.value)} rows={3}
          placeholder="Nhập nội dung quảng cáo gốc để AI tạo biến thể A/B test..."
          className="mt-2 w-full rounded-xl border border-slate-600 bg-slate-900 px-4 py-2 text-sm focus:border-purple-500 focus:outline-none" />
        <button onClick={optimizeWithAI} disabled={optimizing || !aiContent.trim()}
          className="mt-2 rounded-lg bg-purple-600 px-4 py-1.5 text-xs font-medium hover:bg-purple-700 disabled:opacity-50">
          {optimizing ? 'Đang tối ưu...' : 'Tối ưu bằng AI'}
        </button>

        {aiResult?.variants && (
          <div className="mt-4 space-y-3">
            {aiResult.variants.map((v: any, i: number) => (
              <div key={i} className="rounded-lg border border-slate-600/50 bg-slate-800/80 p-3">
                <div className="text-xs text-purple-300">Biến thể {i + 1}</div>
                <div className="mt-1 font-medium">{v.headline}</div>
                <div className="mt-1 text-sm text-slate-300">{v.body}</div>
                <div className="mt-1 flex gap-2 text-xs text-slate-400">
                  <span>CTA: {v.call_to_action}</span>
                  <span>•</span>
                  <span>{v.estimated_appeal}</span>
                </div>
              </div>
            ))}
            {aiResult.budget_suggestion && (
              <div className="text-xs text-slate-400">Budget gợi ý: {aiResult.budget_suggestion}</div>
            )}
          </div>
        )}
      </div>

      <div className="mt-5 flex items-center gap-4">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={pushToFb} onChange={(e) => setPushToFb(e.target.checked)}
            className="rounded border-slate-600" />
          <span className="text-slate-300">Đẩy lên Facebook ngay</span>
        </label>

        <div className="flex-1" />

        <button onClick={submit} disabled={saving || !name.trim()}
          className="rounded-xl bg-blue-600 px-6 py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-50">
          {saving ? 'Đang tạo...' : 'Tạo chiến dịch'}
        </button>
      </div>
    </div>
  );
}
