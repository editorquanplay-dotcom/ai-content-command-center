"use client";

import { useEffect, useState } from 'react';

type Snapshot = {
  id: string;
  pageId: string;
  pageName: string;
  date: string;
  followers: number;
  followersNew: number;
  reach: number;
  impressions: number;
  engagement: number;
  views: number;
  comments: number;
  reactions: number;
};

type PostInsight = {
  id: string;
  pageId: string;
  postId: string;
  postMessage: string;
  postType: string;
  publishedAt: string;
  reach: number;
  impressions: number;
  engagement: number;
  clicks: number;
  comments: number;
  shares: number;
  reactions: number;
};

type Analysis = {
  summary: string;
  trends: { metric: string; direction: string; change_pct: number; note: string }[];
  predictions: { metric: string; next_week: string; confidence: string }[];
  top_content_insights: string[];
  recommendations: string[];
};

type PageInfo = { pageId: string; pageName: string };

function MetricCard({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-xs font-medium uppercase tracking-wider text-slate-500">{label}</div>
      <div className="mt-1 text-xl font-bold" style={{ color: color || '#0f172a' }}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

function fmt(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString('vi-VN');
}

export default function PageAnalytics() {
  const [allSnapshots, setAllSnapshots] = useState<Snapshot[]>([]);
  const [allPosts, setAllPosts] = useState<PostInsight[]>([]);
  const [pages, setPages] = useState<PageInfo[]>([]);
  const [selectedPage, setSelectedPage] = useState<string>('all');
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [tab, setTab] = useState<'overview' | 'posts' | 'ai'>('overview');

  async function load() {
    try {
      const [snapRes, postRes] = await Promise.all([
        fetch('/api/analytics/page').then((r) => r.json()),
        fetch('/api/analytics/posts').then((r) => r.json()),
      ]);

      if (snapRes.ok) {
        const all = Object.values(snapRes.pages || {}).flat() as Snapshot[];
        all.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        setAllSnapshots(all);

        const pageMap = new Map<string, string>();
        for (const s of all) {
          if (s.pageId && s.pageName && !pageMap.has(s.pageId)) {
            pageMap.set(s.pageId, s.pageName);
          }
        }
        setPages(Array.from(pageMap.entries()).map(([pageId, pageName]) => ({ pageId, pageName })));
      }
      if (postRes.ok) setAllPosts(postRes.posts || []);
    } finally {
      setLoading(false);
    }
  }

  async function runAiAnalysis() {
    setAnalyzing(true);
    try {
      const res = await fetch('/api/analytics/ai-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          days: 14,
          ...(selectedPage !== 'all' ? { page_id: selectedPage } : {}),
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setAnalysis(data.analysis);
        setTab('ai');
      }
    } finally {
      setAnalyzing(false);
    }
  }

  useEffect(() => {
    load();
    const interval = setInterval(load, 60_000);
    return () => clearInterval(interval);
  }, []);

  const snapshots = selectedPage === 'all' ? allSnapshots : allSnapshots.filter((s) => s.pageId === selectedPage);
  const posts = selectedPage === 'all' ? allPosts : allPosts.filter((p) => p.pageId === selectedPage);

  const selectedPageName = selectedPage === 'all'
    ? 'Tất cả Page'
    : pages.find((p) => p.pageId === selectedPage)?.pageName || selectedPage;

  const totals = snapshots.reduce(
    (acc, s) => ({
      reach: acc.reach + s.reach,
      impressions: acc.impressions + s.impressions,
      engagement: acc.engagement + s.engagement,
      views: acc.views + s.views,
      followers: Math.max(acc.followers, s.followers),
      followersNew: acc.followersNew + s.followersNew,
      reactions: acc.reactions + s.reactions,
    }),
    { reach: 0, impressions: 0, engagement: 0, views: 0, followers: 0, followersNew: 0, reactions: 0 },
  );

  const totalComments = posts.reduce((a, p) => a + p.comments, 0);

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Phân tích Page</h1>
          <div className="mt-1 flex items-center gap-3">
            <p className="text-sm text-slate-500">Báo cáo tổng hợp hệ thống social</p>
            <span className="flex items-center gap-1.5 text-xs text-emerald-600">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              Tự động cập nhật mỗi 60s
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <select value={selectedPage} onChange={(e) => { setSelectedPage(e.target.value); setAnalysis(null); }}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 focus:border-blue-500 focus:outline-none">
            <option value="all">Tất cả Page ({pages.length})</option>
            {pages.map((p) => (
              <option key={p.pageId} value={p.pageId}>{p.pageName}</option>
            ))}
          </select>
          <button onClick={runAiAnalysis} disabled={analyzing}
            className="rounded-xl border border-purple-300 bg-purple-50 px-4 py-2 text-sm text-purple-700 hover:bg-purple-100 disabled:opacity-50">
            {analyzing ? 'Đang phân tích...' : `AI Đánh giá${selectedPage !== 'all' ? ` ${selectedPageName}` : ''}`}
          </button>
        </div>
      </div>

      {/* Page summary cards */}
      {selectedPage === 'all' && pages.length > 1 && (
        <div className="mb-6 flex flex-wrap gap-3">
          {pages.map((p) => {
            const pageSnaps = allSnapshots.filter((s) => s.pageId === p.pageId);
            const pageFollowers = Math.max(0, ...pageSnaps.map((s) => s.followers));
            const pageReach = pageSnaps.reduce((a, s) => a + s.reach, 0);
            return (
              <button key={p.pageId} onClick={() => setSelectedPage(p.pageId)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-left shadow-sm hover:shadow-md transition">
                <div className="text-sm font-semibold text-slate-900">{p.pageName}</div>
                <div className="mt-1 flex gap-4 text-xs text-slate-500">
                  <span>{fmt(pageFollowers)} followers</span>
                  <span>{fmt(pageReach)} reach</span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Current page indicator */}
      {selectedPage !== 'all' && (
        <div className="mb-4 flex items-center gap-2">
          <button onClick={() => setSelectedPage('all')} className="text-xs text-blue-600 hover:underline">← Tất cả Page</button>
          <span className="text-sm font-medium text-slate-700">Đang xem: {selectedPageName}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="mb-6 flex gap-1 rounded-xl bg-slate-100 p-1 w-fit">
        {[
          { key: 'overview', label: 'Tổng quan' },
          { key: 'posts', label: 'Bài đăng' },
          { key: 'ai', label: 'AI Insights' },
        ].map((t) => (
          <button key={t.key} onClick={() => setTab(t.key as any)}
            className={`rounded-lg px-4 py-1.5 text-sm ${tab === t.key ? 'bg-white font-medium text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-20 text-center text-slate-400">Đang tải dữ liệu...</div>
      ) : tab === 'overview' ? (
        <>
          <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4 xl:grid-cols-7">
            <MetricCard label="Followers" value={fmt(totals.followers)} sub={`+${fmt(totals.followersNew)} mới`} color="#3B82F6" />
            <MetricCard label="Tiếp cận" value={fmt(totals.reach)} color="#10B981" />
            <MetricCard label="Impressions" value={fmt(totals.impressions)} color="#8B5CF6" />
            <MetricCard label="Tương tác" value={fmt(totals.engagement)} color="#F59E0B" />
            <MetricCard label="Lượt xem" value={fmt(totals.views)} color="#06B6D4" />
            <MetricCard label="Reactions" value={fmt(totals.reactions)} color="#EC4899" />
            <MetricCard label="Comments" value={fmt(totalComments)} color="#EF4444" />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-4 text-sm font-semibold text-slate-700">Xu hướng hàng ngày — {selectedPageName}</h3>
            <div className="flex items-end gap-1" style={{ height: 150 }}>
              {snapshots.slice(0, 14).reverse().map((s) => {
                const max = Math.max(...snapshots.slice(0, 14).map((x) => x.reach || 1));
                const h = Math.max(4, (s.reach / max) * 130);
                return (
                  <div key={s.id} className="flex flex-1 flex-col items-center gap-1">
                    <div className="w-full rounded-t bg-blue-500 transition-all hover:bg-blue-400" style={{ height: h }}
                      title={`${s.pageName} | ${s.date}: reach=${s.reach}`} />
                    <div className="text-[9px] text-slate-500">{new Date(s.date).getDate()}</div>
                  </div>
                );
              })}
            </div>
            {snapshots.length === 0 && <div className="py-10 text-center text-slate-400">Chưa có dữ liệu. Hệ thống tự động đồng bộ mỗi 2 phút.</div>}
          </div>
        </>
      ) : tab === 'posts' ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs uppercase text-slate-500">
                  <th className="px-4 py-3 w-[300px]">Nội dung</th>
                  <th className="px-3 py-3">Page</th>
                  <th className="px-3 py-3">Ngày đăng</th>
                  <th className="px-3 py-3 text-right">Reactions</th>
                  <th className="px-3 py-3 text-right">Comments</th>
                  <th className="px-3 py-3 text-right">Shares</th>
                  <th className="px-3 py-3 text-right">Clicks</th>
                  <th className="px-3 py-3 text-right">Reach</th>
                </tr>
              </thead>
              <tbody>
                {posts.map((p) => {
                  const pageName = pages.find((pg) => pg.pageId === p.pageId)?.pageName || p.pageId;
                  return (
                    <tr key={p.id} className="border-b border-slate-50 hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="truncate max-w-[280px] text-slate-700">{p.postMessage || '(no text)'}</div>
                      </td>
                      <td className="px-3 py-3 text-xs text-blue-600">{pageName}</td>
                      <td className="px-3 py-3 text-xs text-slate-500">
                        {p.publishedAt ? new Date(p.publishedAt).toLocaleDateString('vi-VN') : '—'}
                      </td>
                      <td className="px-3 py-3 text-right text-pink-600">{p.reactions}</td>
                      <td className="px-3 py-3 text-right text-red-600">{p.comments}</td>
                      <td className="px-3 py-3 text-right text-blue-600">{p.shares}</td>
                      <td className="px-3 py-3 text-right text-slate-700">{p.clicks}</td>
                      <td className="px-3 py-3 text-right text-emerald-600">{fmt(p.reach)}</td>
                    </tr>
                  );
                })}
                {posts.length === 0 && (
                  <tr><td colSpan={8} className="px-4 py-10 text-center text-slate-400">Chưa có dữ liệu bài đăng</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {!analysis ? (
            <div className="py-20 text-center text-slate-400">
              Chọn Page và bấm &quot;AI Đánh giá&quot; để phân tích dữ liệu
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-purple-200 bg-purple-50 p-5">
                <h3 className="text-sm font-semibold text-purple-700 mb-2">Phân tích: {selectedPageName}</h3>
                <p className="text-sm text-slate-700">{analysis.summary}</p>
              </div>

              {analysis.trends.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="text-sm font-semibold text-slate-700 mb-3">Xu hướng</h3>
                  <div className="space-y-2">
                    {analysis.trends.map((t, i) => (
                      <div key={i} className="flex items-center gap-3 text-sm">
                        <span className={`text-lg ${t.direction === 'up' ? 'text-emerald-600' : t.direction === 'down' ? 'text-red-600' : 'text-slate-400'}`}>
                          {t.direction === 'up' ? '↑' : t.direction === 'down' ? '↓' : '→'}
                        </span>
                        <span className="font-medium text-slate-900 w-28">{t.metric}</span>
                        <span className={`${t.change_pct > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                          {t.change_pct > 0 ? '+' : ''}{t.change_pct}%
                        </span>
                        <span className="text-slate-500 text-xs">{t.note}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {analysis.predictions.length > 0 && (
                <div className="rounded-2xl border border-cyan-200 bg-cyan-50 p-5">
                  <h3 className="text-sm font-semibold text-cyan-700 mb-3">Dự đoán tuần tới</h3>
                  <div className="space-y-2">
                    {analysis.predictions.map((p, i) => (
                      <div key={i} className="flex items-center gap-3 text-sm">
                        <span className="font-medium text-slate-900 w-28">{p.metric}</span>
                        <span className="text-slate-700">{p.next_week}</span>
                        <span className={`text-xs rounded px-1.5 py-0.5 ${
                          p.confidence === 'high' ? 'bg-emerald-100 text-emerald-700' :
                          p.confidence === 'medium' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'
                        }`}>{p.confidence}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {analysis.recommendations.length > 0 && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                  <h3 className="text-sm font-semibold text-emerald-700 mb-3">Đề xuất hành động</h3>
                  <ul className="space-y-1.5 text-sm text-slate-700">
                    {analysis.recommendations.map((r, i) => <li key={i}>• {r}</li>)}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
