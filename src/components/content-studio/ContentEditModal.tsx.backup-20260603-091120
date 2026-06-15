
"use client";

import { useState } from 'react';
import { normalizeTime24 } from '@/lib/content-studio-time';
import { CalendarIcon, ClockIcon, TagIcon, XIcon } from '@/components/ui/AppIcons';

export type EditableContentItem = {
  post_id?: string;
  channel_name?: string;
  page?: string;
  platform?: string;
  title?: string;
  hook?: string;
  content?: string;
  message_log?: string;
  cta?: string;
  hashtags?: string;
  status?: string;
  format?: string;
  định_dạng?: string;
  schedule_date?: string;
  lịch_đăng?: string;
  time_post?: string;
  media_link?: string;
};

type Props = { item: EditableContentItem; onClose: () => void; onSaved: (item: EditableContentItem) => void; };
const FORMATS = ['Text', 'Ảnh', 'Video', 'Reel/Short/Tiktok', 'Carousel', 'Link'];
const STATUSES = ['draft', 'scheduled', 'pending_review', 'approved', 'posted', 'fix'];

function getDate(item: EditableContentItem) { return String(item.schedule_date || item['lịch_đăng'] || new Date().toISOString().slice(0, 10)).slice(0, 10); }
function getContent(item: EditableContentItem) { return String(item.content || item.message_log || ''); }

export default function ContentEditModal({ item, onClose, onSaved }: Props) {
  const [form, setForm] = useState({
    ...item,
    channel_name: item.channel_name || item.page || '',
    content: getContent(item),
    schedule_date: getDate(item),
    time_post: normalizeTime24(item.time_post),
    format: item.format || item['định_dạng'] || 'Text',
    status: item.status || 'draft',
    media_link: item.media_link || '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const update = (key: string, value: string) => setForm((previous) => ({ ...previous, [key]: value }));

  async function save() {
    setSaving(true);
    setError('');
    try {
      const response = await fetch('/api/content-studio/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ ...form, content: form.content, time_post: normalizeTime24(form.time_post) }),
      });
      const data = await response.json();
      if (!response.ok || data?.ok === false) throw new Error(data?.error || 'Không lưu được nội dung');
      onSaved(data.item || form);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được nội dung');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[99999] bg-slate-950/50 backdrop-blur-sm p-4">
      <div className="mx-auto flex h-full max-w-5xl flex-col overflow-hidden rounded-[32px] border border-white/60 bg-white shadow-[0_30px_120px_rgba(15,23,42,0.18)]">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              <TagIcon className="h-4 w-4" /> Chỉnh sửa lịch đăng
            </div>
            <h3 className="mt-3 text-2xl font-bold text-slate-950">{form.channel_name || 'Nội dung'}</h3>
            <p className="mt-1 text-sm text-slate-500">Post ID: {form.post_id}</p>
          </div>
          <button onClick={onClose} className="rounded-full border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-50 hover:text-slate-950"><XIcon className="h-5 w-5" /></button>
        </div>

        {error ? <div className="mx-6 mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}

        <div className="min-h-0 flex-1 overflow-y-auto p-6">
          <div className="grid gap-4 lg:grid-cols-2">
            <label className="grid gap-2 text-sm font-semibold text-slate-700">
              Kênh đăng
              <input value={form.channel_name || ''} onChange={(event) => update('channel_name', event.target.value)} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-900 focus:bg-white" />
            </label>
            <div className="grid gap-2 text-sm font-semibold text-slate-700">
              <span>Thời gian đăng</span>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3"><CalendarIcon className="h-4 w-4 text-slate-500" /><input type="date" value={String(form.schedule_date || '').slice(0, 10)} onChange={(event) => update('schedule_date', event.target.value)} className="w-full bg-transparent text-sm font-normal outline-none" /></label>
                <label className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3"><ClockIcon className="h-4 w-4 text-slate-500" /><input value={form.time_post || ''} inputMode="numeric" maxLength={5} placeholder="09:00" onBlur={(event) => update('time_post', normalizeTime24(event.target.value))} onChange={(event) => update('time_post', event.target.value)} className="w-full bg-transparent text-sm font-normal outline-none" /></label>
              </div>
            </div>
            <label className="grid gap-2 text-sm font-semibold text-slate-700">
              Định dạng
              <select value={form.format || 'Text'} onChange={(event) => update('format', event.target.value)} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-900 focus:bg-white">{FORMATS.map((format) => <option key={format}>{format}</option>)}</select>
            </label>
            <label className="grid gap-2 text-sm font-semibold text-slate-700">
              Trạng thái
              <select value={form.status || 'draft'} onChange={(event) => update('status', event.target.value)} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-900 focus:bg-white">{STATUSES.map((status) => <option key={status}>{status}</option>)}</select>
            </label>
            <label className="grid gap-2 text-sm font-semibold text-slate-700 lg:col-span-2">
              Link media
              <input value={form.media_link || ''} onChange={(event) => update('media_link', event.target.value)} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-900 focus:bg-white" placeholder="Google Drive / link ảnh / link video..." />
            </label>
            <label className="grid gap-2 text-sm font-semibold text-slate-700 lg:col-span-2">
              Nội dung
              <textarea value={form.content || ''} onChange={(event) => update('content', event.target.value)} className="min-h-80 rounded-3xl border border-slate-200 bg-slate-50 px-4 py-4 font-normal leading-7 outline-none focus:border-slate-900 focus:bg-white" />
            </label>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 px-6 py-5">
          <button type="button" onClick={onClose} disabled={saving} className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50">Hủy</button>
          <button type="button" onClick={save} disabled={saving} className="rounded-2xl bg-slate-950 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-slate-950/15 transition hover:-translate-y-0.5 disabled:opacity-50">{saving ? 'Đang lưu...' : 'Lưu'}</button>
        </div>
      </div>
    </div>
  );
}
