
"use client";

import { useEffect, useMemo, useState } from 'react';
import ContentEditModal, { EditableContentItem } from '@/components/content-studio/ContentEditModal';
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon, ClockIcon, RefreshIcon } from '@/components/ui/AppIcons';
import { buildMonthGrid, itemDateKey, monthTitle, WEEKDAY_LABELS } from '@/lib/content-calendar-utils';
import { normalizeTime24, localDateKey } from '@/lib/content-studio-time';

type CalendarItem = EditableContentItem;

const STATUS_STYLES: Record<string, { bg: string; text: string; dot: string; border: string }> = {
  scheduled: { bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500', border: 'border-blue-200' },
  draft: { bg: 'bg-slate-100', text: 'text-slate-700', dot: 'bg-slate-500', border: 'border-slate-200' },
  approved: { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500', border: 'border-emerald-200' },
  posted: { bg: 'bg-teal-50', text: 'text-teal-700', dot: 'bg-teal-500', border: 'border-teal-200' },
  pending_review: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500', border: 'border-amber-200' },
  fix: { bg: 'bg-rose-50', text: 'text-rose-700', dot: 'bg-rose-500', border: 'border-rose-200' },
};

const CHANNEL_COLORS = [
  ['from-blue-600 to-indigo-700', 'ring-blue-100'],
  ['from-fuchsia-600 to-pink-600', 'ring-fuchsia-100'],
  ['from-emerald-600 to-teal-600', 'ring-emerald-100'],
  ['from-orange-500 to-amber-500', 'ring-orange-100'],
  ['from-violet-600 to-purple-600', 'ring-violet-100'],
  ['from-cyan-600 to-sky-600', 'ring-cyan-100'],
];

function channelIndex(name: string) {
  const text = String(name || '');
  return Array.from(text).reduce((sum, char) => sum + char.charCodeAt(0), 0) % CHANNEL_COLORS.length;
}

function channelStyle(name?: string) {
  return CHANNEL_COLORS[channelIndex(String(name || ''))];
}

function getPreview(item: CalendarItem) {
  const text = String(item.content || item.message_log || '').trim();
  return text.length > 85 ? `${text.slice(0, 85)}...` : text;
}

export default function CalendarBoard({ compact = false }: { compact?: boolean }) {
  const [items, setItems] = useState<CalendarItem[]>([]);
  const [editingItem, setEditingItem] = useState<CalendarItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [viewDate, setViewDate] = useState(new Date());

  const cells = useMemo(() => buildMonthGrid(viewDate), [viewDate]);
  const title = useMemo(() => monthTitle(viewDate), [viewDate]);

  async function loadCalendar() {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/content-studio/calendar', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok || data?.ok === false) throw new Error(data?.error || 'Không đọc được lịch đăng');
      setItems(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không đọc được lịch đăng');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadCalendar(); }, []);

  async function handleDrop(event: React.DragEvent<HTMLDivElement>, dateKey: string) {
    event.preventDefault();
    const postId = event.dataTransfer.getData('post_id');
    if (!postId) return;
    const item = items.find((entry) => entry.post_id === postId);
    const time = normalizeTime24(item?.time_post || '09:00');
    setItems((previous) => previous.map((entry) => entry.post_id === postId ? { ...entry, schedule_date: dateKey, lịch_đăng: dateKey, time_post: time } : entry));
    try {
      const response = await fetch('/api/content-studio/reschedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ post_id: postId, schedule_date: dateKey, time_post: time }),
      });
      const data = await response.json();
      if (!response.ok || data?.ok === false) throw new Error(data?.error || 'Không cập nhật được lịch');
      setMessage('Đã cập nhật thành công.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không cập nhật được lịch');
      await loadCalendar();
    }
  }

  function handleSaved(item: EditableContentItem) {
    setEditingItem(null);
    setMessage('Đã lưu thành công.');
    setItems((previous) => previous.map((entry) => (entry.post_id === item.post_id ? { ...entry, ...item } : entry)));
    loadCalendar();
  }

  const monthItems = items.filter((item) => {
    const key = itemDateKey(item);
    const [year, month] = key.split('-').map(Number);
    return year === viewDate.getFullYear() && month === viewDate.getMonth() + 1;
  });

  const channelSummary = Array.from(new Set(monthItems.map((item) => item.channel_name || item.page).filter(Boolean))).slice(0, 6);

  return (
    <section className="overflow-hidden rounded-[32px] border border-white/70 bg-white/90 shadow-[0_25px_80px_rgba(15,23,42,0.08)] backdrop-blur-sm">
      <div className="border-b border-slate-100 bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.08),_transparent_30%),radial-gradient(circle_at_top_right,_rgba(168,85,247,0.08),_transparent_25%)] px-3 py-4 lg:px-6 lg:py-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600 shadow-sm lg:inline-flex">
              <CalendarIcon className="h-4 w-4" /> Lịch đăng cả tháng
            </div>
            <h2 className="text-lg font-bold text-slate-950 lg:mt-3 lg:text-2xl">Calendar đăng bài</h2>
            <p className="mt-1 hidden text-sm text-slate-500 lg:block">Kéo thả card để đổi ngày. Bấm vào card để mở popup chỉnh sửa nhanh.</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 lg:gap-2">
            <button type="button" onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1))} className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 shadow-sm transition hover:bg-slate-50 lg:rounded-2xl lg:p-3"><ChevronLeftIcon className="h-4 w-4 lg:h-5 lg:w-5" /></button>
            <div className="rounded-xl bg-slate-950 px-3 py-2 text-xs font-semibold text-white shadow-lg shadow-slate-950/15 whitespace-nowrap lg:rounded-2xl lg:px-5 lg:py-3 lg:text-sm">{title}</div>
            <button type="button" onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1))} className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 shadow-sm transition hover:bg-slate-50 lg:rounded-2xl lg:p-3"><ChevronRightIcon className="h-4 w-4 lg:h-5 lg:w-5" /></button>
            <button type="button" onClick={() => setViewDate(new Date())} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 whitespace-nowrap lg:rounded-2xl lg:px-4 lg:py-3 lg:text-sm">Hôm nay</button>
            <button type="button" onClick={loadCalendar} disabled={loading} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap lg:gap-2 lg:rounded-2xl lg:px-4 lg:py-3 lg:text-sm"><RefreshIcon className="h-3.5 w-3.5 lg:h-4 lg:w-4" /> {loading ? 'Tải...' : 'Tải lại'}</button>
          </div>
        </div>

        {channelSummary.length > 0 ? (
          <div className="mt-5 flex flex-wrap gap-2">
            {channelSummary.map((channel) => {
              const [gradient] = channelStyle(channel);
              return <span key={channel} className={`inline-flex items-center gap-2 rounded-full bg-gradient-to-r ${gradient} px-3 py-1.5 text-xs font-semibold text-white shadow-sm`}>{channel}</span>;
            })}
          </div>
        ) : null}
      </div>

      <div className="px-6 pt-4">
        {message ? <div className="mb-4 flex items-center justify-between rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700"><span>{message}</span><button type="button" onClick={() => setMessage('')} className="ml-2 rounded-full p-1 hover:bg-emerald-100"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg></button></div> : null}
        {error ? <div className="mb-4 flex items-center justify-between rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700"><span>{error}</span><button type="button" onClick={() => setError('')} className="ml-2 rounded-full p-1 hover:bg-red-100"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg></button></div> : null}
      </div>

      <div className="px-3 pb-6 lg:px-6">
        <div className="calendar-grid-wrapper">
        <div className="mb-3 grid grid-cols-7 gap-2 lg:gap-3">
          {WEEKDAY_LABELS.map((label) => <div key={label} className="rounded-2xl bg-slate-100 px-2 py-2 text-center text-xs font-bold uppercase tracking-wide text-slate-500 lg:px-3">{label}</div>)}
        </div>

        <div className="grid grid-cols-7 gap-2 lg:gap-3">
          {cells.map((cell) => {
            const dayItems = items.filter((item) => itemDateKey(item) === cell.key);
            const isToday = cell.key === localDateKey(new Date());
            return (
              <div
                key={cell.key}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => handleDrop(event, cell.key)}
                className={`group min-h-[180px] rounded-[28px] border p-3 transition ${compact ? 'min-h-[160px]' : 'min-h-[210px]'} ${cell.inCurrentMonth ? 'border-slate-200 bg-white' : 'border-slate-100 bg-slate-50/80'} ${isToday ? 'ring-2 ring-slate-900/10' : ''}`}
              >
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div>
                    <div className={`text-lg font-bold ${cell.inCurrentMonth ? 'text-slate-950' : 'text-slate-400'}`}>{String(cell.dayNumber).padStart(2, '0')}</div>
                    <div className="text-xs text-slate-400">{cell.key}</div>
                  </div>
                  {isToday ? <span className="rounded-full bg-slate-950 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">Today</span> : null}
                </div>

                <div className="grid gap-2">
                  {dayItems.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 px-3 py-5 text-center text-xs text-slate-400">Kéo content vào đây</div>
                  ) : dayItems.map((item) => {
                    const statusStyle = STATUS_STYLES[item.status || 'draft'] || STATUS_STYLES.draft;
                    const [gradient, ring] = channelStyle(item.channel_name || item.page);
                    return (
                      <article
                        key={item.post_id}
                        draggable
                        onClick={() => setEditingItem(item)}
                        onDragStart={(event) => event.dataTransfer.setData('post_id', String(item.post_id || ''))}
                        className={`cursor-pointer overflow-hidden rounded-3xl border ${statusStyle.border} bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md active:cursor-grabbing`}
                      >
                        <div className={`bg-gradient-to-r ${gradient} px-3 py-2 text-white`}>
                          <div className="flex items-center justify-between gap-2">
                            <div className="line-clamp-2 text-xs font-bold leading-5">{item.channel_name || item.page || 'Kênh đăng'}</div>
                          </div>
                        </div>
                        <div className="p-3">
                          <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 ${statusStyle.bg} ${statusStyle.text}`}><span className={`h-2 w-2 rounded-full ${statusStyle.dot}`} /> {item.status || 'draft'}</span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-1 text-indigo-700"><ClockIcon className="h-3.5 w-3.5" /> {normalizeTime24(item.time_post)}</span>
                          </div>
                          <p className="line-clamp-3 text-sm leading-6 text-slate-600">{getPreview(item)}</p>
                          <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                            <span className="truncate">{item.post_id}</span>
                            <span className="whitespace-nowrap">{item.format || item['định_dạng'] || 'Text'}</span>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        </div>{/* end calendar-grid-wrapper */}
      </div>

      {editingItem ? <ContentEditModal item={editingItem} onClose={() => setEditingItem(null)} onSaved={handleSaved} /> : null}
    </section>
  );
}
