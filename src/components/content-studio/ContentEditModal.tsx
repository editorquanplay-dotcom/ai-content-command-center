
"use client";

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { normalizeTime24 } from '@/lib/content-studio-time';
import { CalendarIcon, ClockIcon, SendIcon, TagIcon, XIcon } from '@/components/ui/AppIcons';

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
  channel_id?: string;
  page_id?: string;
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
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const update = (key: string, value: string) => setForm((previous) => ({ ...previous, [key]: value }));

  async function save() {
    setSaving(true);
    setError('');
    setSuccessMsg('');
    try {
      const response = await fetch('/api/content-studio/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ ...form, content: form.content, time_post: normalizeTime24(form.time_post) }),
      });
      const data = await response.json();
      if (!response.ok || data?.ok === false) throw new Error(data?.error || 'Không lưu được nội dung');
      setSuccessMsg('Đã lưu thành công!');
      onSaved(data.item || form);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được nội dung');
    } finally {
      setSaving(false);
    }
  }

  async function publishNow() {
    setPublishing(true);
    setError('');
    setSuccessMsg('');
    try {
      // First save any changes
      const saveRes = await fetch('/api/content-studio/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ ...form, content: form.content, time_post: normalizeTime24(form.time_post), status: 'scheduled' }),
      });
      const saveData = await saveRes.json();
      if (!saveRes.ok || saveData?.ok === false) throw new Error(saveData?.error || 'Không lưu được trước khi đăng');

      // Lookup channel token from settings if not available
      let channelId = form.channel_id || form.page_id || '';
      let token = '';
      let platform = form.platform || 'facebook_page';
      try {
        const chRes = await fetch('/api/channel-settings');
        if (chRes.ok) {
          const chData = await chRes.json();
          const channels = chData?.items || [];
          const match = channels.find((ch: any) =>
            (channelId && (ch.channelId === channelId || ch.pageId === channelId)) ||
            (form.channel_name && ch.name === form.channel_name)
          );
          if (match) {
            channelId = channelId || match.channelId || '';
            token = match.raw?.Token || match.raw?.token || match.raw?.access_token || '';
            if (!platform || platform === 'unknown') platform = match.platform || platform;
          }
        }
      } catch { /* best effort */ }

      // Then call publish API
      const publishRes = await fetch('/api/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          post_id: form.post_id || `PUB-${Date.now()}`,
          channel_name: form.channel_name || '',
          platform,
          channel_id: channelId,
          page_id: channelId,
          token,
          message: form.content || '',
          media_url: form.media_link || '',
          media_type: detectMediaType(form.format, form.media_link),
          schedule_date: form.schedule_date || '',
          time_post: normalizeTime24(form.time_post),
        }),
      });
      const publishData = await publishRes.json();
      if (!publishRes.ok || publishData?.ok === false) {
        throw new Error(publishData?.error || 'Đăng bài thất bại');
      }
      setSuccessMsg('Đã gửi yêu cầu đăng bài thành công! Hệ thống đang xử lý...');
      update('status', 'posted');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng bài thất bại');
    } finally {
      setPublishing(false);
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[99999] flex items-end justify-center bg-slate-950/50 backdrop-blur-sm lg:items-center lg:p-4" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="flex max-h-full w-full flex-col overflow-hidden rounded-t-[24px] border border-white/60 bg-white shadow-[0_30px_120px_rgba(15,23,42,0.18)] lg:max-h-[90vh] lg:max-w-5xl lg:rounded-[32px]">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-4 lg:gap-4 lg:px-6 lg:py-5">
          <div className="min-w-0">
            <div className="hidden items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 lg:inline-flex">
              <TagIcon className="h-4 w-4" /> Chỉnh sửa lịch đăng
            </div>
            <h3 className="truncate text-lg font-bold text-slate-950 lg:mt-3 lg:text-2xl">{form.channel_name || 'Nội dung'}</h3>
            <p className="mt-0.5 text-xs text-slate-500 lg:mt-1 lg:text-sm">Post ID: {form.post_id}</p>
          </div>
          <button onClick={onClose} className="shrink-0 rounded-full border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-50 hover:text-slate-950"><XIcon className="h-5 w-5" /></button>
        </div>

        {error ? (
          <div className="mx-6 mt-4 flex items-center justify-between rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
            <span>{error}</span>
            <button onClick={() => setError('')} className="ml-2 rounded-full p-1 hover:bg-red-100"><XIcon className="h-4 w-4" /></button>
          </div>
        ) : null}
        {successMsg ? (
          <div className="mx-6 mt-4 flex items-center justify-between rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            <span>{successMsg}</span>
            <button onClick={() => setSuccessMsg('')} className="ml-2 rounded-full p-1 hover:bg-emerald-100"><XIcon className="h-4 w-4" /></button>
          </div>
        ) : null}

        <div className="min-h-0 flex-1 overflow-y-auto p-3 lg:p-6">
          <div className="grid gap-3 lg:grid-cols-2">
            <label className="grid gap-1 text-sm font-semibold text-slate-700">
              Kênh đăng
              <input value={form.channel_name || ''} onChange={(event) => update('channel_name', event.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-normal outline-none focus:border-slate-900 focus:bg-white" />
            </label>
            <div className="grid gap-1 text-sm font-semibold text-slate-700">
              <span>Thời gian đăng</span>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"><CalendarIcon className="h-4 w-4 text-slate-500" /><input type="date" value={String(form.schedule_date || '').slice(0, 10)} onChange={(event) => update('schedule_date', event.target.value)} className="w-full bg-transparent text-sm font-normal outline-none" /></label>
                <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"><ClockIcon className="h-4 w-4 text-slate-500" /><input type="time" value={form.time_post || ''} onChange={(event) => update('time_post', event.target.value)} className="w-full bg-transparent text-sm font-normal outline-none" /></label>
              </div>
            </div>
            <label className="grid gap-1 text-sm font-semibold text-slate-700">
              Định dạng
              <select value={form.format || 'Text'} onChange={(event) => update('format', event.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-normal outline-none focus:border-slate-900 focus:bg-white">{FORMATS.map((format) => <option key={format}>{format}</option>)}</select>
            </label>
            <label className="grid gap-1 text-sm font-semibold text-slate-700">
              Trạng thái
              <select value={form.status || 'draft'} onChange={(event) => update('status', event.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-normal outline-none focus:border-slate-900 focus:bg-white">{STATUSES.map((status) => <option key={status}>{status}</option>)}</select>
            </label>
            <label className="grid gap-1 text-sm font-semibold text-slate-700 lg:col-span-2">
              Link media
              <input value={form.media_link || ''} onChange={(event) => update('media_link', event.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-normal outline-none focus:border-slate-900 focus:bg-white" placeholder="Google Drive / link ảnh / link video..." />
            </label>
            <label className="grid gap-1 text-sm font-semibold text-slate-700 lg:col-span-2">
              Nội dung
              <textarea value={form.content || ''} onChange={(event) => update('content', event.target.value)} className="min-h-52 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal leading-7 outline-none focus:border-slate-900 focus:bg-white" />
            </label>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-3 py-3 pwa-safe-bottom lg:gap-3 lg:px-6 lg:py-5">
          <button type="button" onClick={publishNow} disabled={publishing || saving || !form.content?.trim()} className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2.5 text-xs font-semibold text-white shadow-lg shadow-blue-600/15 transition hover:bg-blue-700 disabled:opacity-50 lg:gap-2 lg:rounded-2xl lg:px-5 lg:py-3 lg:text-sm">
            <SendIcon className="h-4 w-4" /> {publishing ? 'Đang đăng...' : 'Đăng ngay'}
          </button>
          <div className="flex gap-2 lg:gap-3">
            <button type="button" onClick={onClose} disabled={saving || publishing} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 lg:rounded-2xl lg:px-5 lg:py-3 lg:text-sm">Hủy</button>
            <button type="button" onClick={save} disabled={saving || publishing} className="rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-slate-950/15 transition disabled:opacity-50 lg:rounded-2xl lg:px-6 lg:py-3 lg:text-sm">{saving ? 'Đang lưu...' : 'Lưu'}</button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

function detectMediaType(format?: string, mediaLink?: string): string {
  const f = (format || '').toLowerCase();
  const m = (mediaLink || '').toLowerCase();
  if (f.includes('video') || f.includes('reel') || f.includes('short') || m.includes('.mp4') || m.includes('.mov')) return 'video';
  if (f === 'ảnh' || f === 'carousel' || m.includes('.jpg') || m.includes('.png') || m.includes('.jpeg') || m.includes('.webp')) return 'image';
  if (m) return 'image';
  return 'text';
}
