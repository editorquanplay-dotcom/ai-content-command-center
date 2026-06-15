"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type ContentItem = {
  postId: string;
  page: string;
  platform: string;
  scheduleDate: string;
  scheduleTime: string;
  statusLabel: string;
  format: string;
  updatedAt: string;
  mainContent: string;
  mediaUrl: string;
  designerBrief: string;
  publicLink: string;
  sourceFlow: string;
};

type ApiResult = {
  ok: boolean;
  error?: string;
  warning?: string;
  setupRequired?: boolean;
  stats: Record<string, number>;
  filters: { pages: string[]; platforms: string[]; statuses: string[] };
  items: ContentItem[];
};

function removeVietnameseMarks(value: string) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

function statusClass(status: string) {
  const value = removeVietnameseMarks(status);
  if (value.includes("da dang") || value.includes("posted")) return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (value.includes("len lich") || value.includes("scheduled")) return "bg-blue-50 text-blue-700 border-blue-200";
  if (value.includes("duyet") || value.includes("approved")) return "bg-violet-50 text-violet-700 border-violet-200";
  if (value.includes("loi") || value.includes("failed")) return "bg-red-50 text-red-700 border-red-200";
  return "bg-slate-50 text-slate-700 border-slate-200";
}

export default function ContentLibraryPage() {
  const [data, setData] = useState<ApiResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [platform, setPlatform] = useState("");
  const [page, setPage] = useState("");

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    if (platform) params.set("platform", platform);
    if (page) params.set("page", page);
    params.set("limit", "300");
    return params.toString();
  }, [q, status, platform, page]);

  async function loadData() {
    try {
      setLoading(true);
      setError("");
      const response = await fetch(`/api/content-library?${queryString}`, { cache: "no-store" });
      const json = await response.json();
      if (!response.ok || !json.ok) throw new Error(json.error || "Không đọc được kho nội dung");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không đọc được kho nội dung");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadData(); }, [queryString]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">Content Library</p>
          <h1 className="text-2xl font-bold">Kho nội dung</h1>
          <p className="mt-2 text-sm text-slate-600">Dữ liệu đọc từ Calendar page trong file quản lý content.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={loadData} className="rounded-lg border px-4 py-2 text-sm font-medium bg-white hover:bg-slate-50">Làm mới</button>
          <Link href="/content-studio" className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white">Tạo content AI</Link>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <div className="card p-4"><p className="text-sm text-slate-500">Tổng nội dung</p><p className="mt-2 text-2xl font-bold">{data?.stats.total ?? 0}</p></div>
        <div className="card p-4"><p className="text-sm text-slate-500">Đã lên lịch</p><p className="mt-2 text-2xl font-bold">{data?.stats.scheduled ?? 0}</p></div>
        <div className="card p-4"><p className="text-sm text-slate-500">Đã đăng</p><p className="mt-2 text-2xl font-bold">{data?.stats.posted ?? 0}</p></div>
        <div className="card p-4"><p className="text-sm text-slate-500">Lỗi</p><p className="mt-2 text-2xl font-bold">{data?.stats.failed ?? 0}</p></div>
      </div>

      <div className="card p-4 space-y-4">
        <div className="grid gap-3 md:grid-cols-4">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm post_id, kênh, nội dung..." className="rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-900" />
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-900"><option value="">Tất cả trạng thái</option>{data?.filters.statuses.map((item) => <option key={item} value={item}>{item}</option>)}</select>
          <select value={platform} onChange={(e) => setPlatform(e.target.value)} className="rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-900"><option value="">Tất cả nền tảng</option>{data?.filters.platforms.map((item) => <option key={item} value={item}>{item}</option>)}</select>
          <select value={page} onChange={(e) => setPage(e.target.value)} className="rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-900"><option value="">Tất cả kênh</option>{data?.filters.pages.map((item) => <option key={item} value={item}>{item}</option>)}</select>
        </div>
        <p className="text-sm text-slate-500">Đang hiển thị {data?.stats.filtered ?? 0} nội dung phù hợp.</p>
      </div>

      {loading ? <div className="card p-6 text-sm text-slate-600">Đang tải kho nội dung...</div> : null}
      {data?.warning ? <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">{data.warning}<div className="mt-2 font-mono text-xs">CONTENT_SHEET_ID=&quot;12X7PWEpE6ktR7K51xxd3a8AV6qv26sVAgEebJmKx4sw&quot;</div></div> : null}
      {error ? <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}

      <div className="space-y-3">
        {data?.items.map((item) => (
          <div key={item.postId || `${item.page}-${item.updatedAt}`} className="card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{item.postId || "Chưa có post_id"}</span>
                  <span className={`rounded-full border px-2 py-1 text-xs ${statusClass(item.statusLabel)}`}>{item.statusLabel}</span>
                  {item.format ? <span className="rounded-full border border-slate-200 px-2 py-1 text-xs text-slate-600">{item.format}</span> : null}
                </div>
                <p className="text-sm text-slate-600">{item.page || "Chưa có kênh"} {item.platform ? `- ${item.platform}` : ""}</p>
                {(item.scheduleDate || item.scheduleTime) ? <p className="text-sm text-slate-500">Lịch đăng: {item.scheduleDate} {item.scheduleTime}</p> : null}
              </div>
              <div className="flex flex-wrap gap-2">
                {item.publicLink ? <a href={item.publicLink} target="_blank" rel="noreferrer" className="rounded-lg border px-3 py-2 text-sm hover:bg-slate-50">Xem bài đăng</a> : null}
                {item.mediaUrl ? <a href={item.mediaUrl} target="_blank" rel="noreferrer" className="rounded-lg border px-3 py-2 text-sm hover:bg-slate-50">Xem media</a> : null}
              </div>
            </div>
            {item.mainContent ? <div className="mt-4 rounded-lg bg-slate-50 p-4 text-sm leading-6 text-slate-700 whitespace-pre-wrap">{item.mainContent.length > 900 ? `${item.mainContent.slice(0, 900)}...` : item.mainContent}</div> : <div className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">Chưa có nội dung hiển thị.</div>}
            {item.designerBrief ? <details className="mt-3 rounded-lg border p-3 text-sm"><summary className="cursor-pointer font-medium">Brief thiết kế</summary><div className="mt-3 whitespace-pre-wrap text-slate-700">{item.designerBrief}</div></details> : null}
            <div className="mt-4 text-xs text-slate-400">Cập nhật: {item.updatedAt || "Chưa có"} {item.sourceFlow ? `- ${item.sourceFlow}` : ""}</div>
          </div>
        ))}
      </div>

      {!loading && !error && data?.items.length === 0 ? <div className="card p-6 text-sm text-slate-600">Chưa có nội dung phù hợp với bộ lọc.</div> : null}
    </div>
  );
}