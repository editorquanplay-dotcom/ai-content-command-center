
"use client";

import { useEffect, useMemo, useState } from 'react';
import WeeklyCalendarBoard from '@/components/dashboard/WeeklyCalendarBoard';
import MasterContentDashboardPanel from '@/components/dashboard/MasterContentDashboardPanel';
import { CalendarIcon, CheckIcon, DashboardIcon, LayoutIcon, RefreshIcon, SparklesIcon, TrendIcon } from '@/components/ui/AppIcons';
import { itemDateKey } from '@/lib/content-calendar-utils';

const STATUS_COLORS: Record<string, string> = {
  scheduled: '#3B82F6',
  draft: '#94A3B8',
  approved: '#10B981',
  posted: '#14B8A6',
  pending_review: '#F59E0B',
  fix: '#F43F5E',
};

const BAR_COLORS = ['#1D4ED8', '#2563EB', '#4F46E5', '#7C3AED', '#0F766E', '#EA580C', '#F59E0B'];
const WEEK_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

type Item = { post_id?: string; channel_name?: string; page?: string; content?: string; message_log?: string; status?: string; schedule_date?: string; lịch_đăng?: string; time_post?: string; };

function startOfWeek(date: Date) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = next.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  next.setDate(next.getDate() + diff);
  return next;
}

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function weekDates() {
  const start = startOfWeek(new Date());
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
    return localDateKey(date);
  });
}

function buildStatusCounts(items: Item[]) {
  const map = new Map<string, number>();
  items.forEach((item) => {
    const status = item.status || 'draft';
    map.set(status, (map.get(status) || 0) + 1);
  });
  return Array.from(map.entries()).map(([status, count]) => ({ status, count, color: STATUS_COLORS[status] || '#64748B' }));
}

function buildConicGradient(parts: { count: number; color: string }[], total: number) {
  if (!total) return '#E2E8F0';
  let current = 0;
  return `conic-gradient(${parts.map((part) => {
    const start = (current / total) * 100;
    current += part.count;
    const end = (current / total) * 100;
    return `${part.color} ${start}% ${end}%`;
  }).join(', ')})`;
}

export default function DashboardOverview() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);

  async function loadData() {
    setLoading(true);
    try {
      const response = await fetch('/api/content-studio/calendar', { cache: 'no-store' });
      const data = await response.json();
      setItems(Array.isArray(data.items) ? data.items : []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadData(); }, []);

  const week = useMemo(() => weekDates(), []);
  const statusCounts = useMemo(() => buildStatusCounts(items), [items]);
  const total = items.length;
  const scheduled = items.filter((item) => item.status === 'scheduled').length;
  const draft = items.filter((item) => !item.status || item.status === 'draft').length;
  const approved = items.filter((item) => item.status === 'approved').length;
  const channelCount = new Set(items.map((item) => item.channel_name || item.page).filter(Boolean)).size;
  const dailyCounts = week.map((date) => items.filter((item) => itemDateKey(item) === date).length);
  const maxDaily = Math.max(1, ...dailyCounts);
  const conic = buildConicGradient(statusCounts, total);

  return (
    <main className="px-3 py-4">
      <div className="overflow-hidden rounded-[34px] border border-white/70 bg-white shadow-[0_25px_80px_rgba(15,23,42,0.08)]">
        <div className="bg-[radial-gradient(circle_at_top_left,_rgba(29,78,216,0.12),_transparent_28%),radial-gradient(circle_at_top_right,_rgba(168,85,247,0.10),_transparent_24%)] px-6 py-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600 shadow-sm"><DashboardIcon className="h-4 w-4" /> Bảng điều khiển tổng quan</div>
              <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-950">Dashboard tổng quan</h1>
              <p className="mt-2 max-w-4xl text-sm leading-6 text-slate-600">Bố cục mới theo phong cách class hiện đại: theo dõi nhanh hiệu suất nội dung, phân tích trạng thái và điều phối lịch đăng cả tháng ngay trên dashboard.</p>
            </div>
            <button type="button" onClick={loadData} disabled={loading} className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:bg-slate-50 disabled:opacity-50"><RefreshIcon className="h-4 w-4" /> {loading ? 'Đang tải...' : 'Tải lại'}</button>
          </div>
        </div>

        <div className="px-6 py-6">
          <div className="grid gap-4 xl:grid-cols-4">
            {[
              ['Nội dung đã tạo', total, <SparklesIcon className="h-5 w-5" key="1" />, 'from-slate-950 to-slate-800'],
              ['Đã lên lịch', scheduled, <CalendarIcon className="h-5 w-5" key="2" />, 'from-blue-600 to-indigo-600'],
              ['Draft', draft, <LayoutIcon className="h-5 w-5" key="3" />, 'from-slate-600 to-slate-500'],
              ['Kênh có nội dung', channelCount, <TrendIcon className="h-5 w-5" key="4" />, 'from-emerald-600 to-teal-600'],
            ].map(([label, value, icon, gradient]) => (
              <div key={String(label)} className="overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-sm">
                <div className={`h-2 bg-gradient-to-r ${gradient}`} />
                <div className="p-5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm text-slate-500">{label}</span>
                    <span className={`inline-flex rounded-2xl bg-gradient-to-r ${gradient} p-2 text-white shadow-sm`}>{icon}</span>
                  </div>
                  <div className="mt-4 text-4xl font-bold tracking-tight text-slate-950">{value}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-[1.05fr_1.35fr]">
            <section className="rounded-[30px] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-500"><CheckIcon className="h-4 w-4" /> Phân bổ trạng thái</div>
              <h2 className="mt-2 text-2xl font-bold text-slate-950">Tỷ lệ trạng thái nội dung</h2>
              <div className="mt-6 grid gap-6 md:grid-cols-[240px_1fr]">
                <div className="relative mx-auto h-56 w-56 rounded-full" style={{ background: conic }}>
                  <div className="absolute inset-[24px] flex items-center justify-center rounded-full bg-white shadow-inner">
                    <div className="text-center"><div className="text-3xl font-bold text-slate-950">{total}</div><div className="text-xs uppercase tracking-wide text-slate-400">Content</div></div>
                  </div>
                </div>
                <div className="grid content-start gap-3">
                  {statusCounts.length === 0 ? <div className="rounded-2xl bg-slate-50 px-4 py-4 text-sm text-slate-500">Chưa có dữ liệu nội dung</div> : statusCounts.map((entry) => (
                    <div key={entry.status} className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm shadow-sm">
                      <div className="flex items-center gap-3"><span className="h-3 w-3 rounded-full" style={{ backgroundColor: entry.color }} /><span className="font-medium text-slate-700">{entry.status}</span></div>
                      <strong className="text-slate-950">{entry.count}</strong>
                    </div>
                  ))}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-4 text-sm"><div className="text-emerald-700">Approved</div><div className="mt-1 text-2xl font-bold text-emerald-900">{approved}</div></div>
                    <div className="rounded-2xl border border-blue-100 bg-blue-50 px-4 py-4 text-sm"><div className="text-blue-700">Scheduled</div><div className="mt-1 text-2xl font-bold text-blue-900">{scheduled}</div></div>
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-[30px] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-500"><TrendIcon className="h-4 w-4" /> Nhịp độ tạo nội dung</div>
              <h2 className="mt-2 text-2xl font-bold text-slate-950">Nội dung tạo theo ngày</h2>
              <div className="mt-6 rounded-[28px] border border-slate-100 bg-[linear-gradient(180deg,#F8FAFC_0%,#FFFFFF_100%)] p-5">
                <div className="flex h-72 items-end gap-4">
                  {dailyCounts.map((count, index) => (
                    <div key={WEEK_LABELS[index]} className="flex h-full flex-1 flex-col justify-end">
                      <div className="mb-2 text-center text-sm font-semibold text-slate-800">{count}</div>
                      <div className="rounded-t-[20px] shadow-sm transition hover:-translate-y-1" style={{ height: `${Math.max(10, (count / maxDaily) * 210)}px`, background: `linear-gradient(180deg, ${BAR_COLORS[index]} 0%, ${BAR_COLORS[Math.min(index + 1, BAR_COLORS.length - 1)]} 100%)` }} />
                      <div className="mt-3 text-center text-sm font-medium text-slate-500">{WEEK_LABELS[index]}</div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>

          <div className="mt-5"><MasterContentDashboardPanel /></div>

          <div className="mt-5"><WeeklyCalendarBoard /></div>
        </div>
      </div>
    </main>
  );
}
