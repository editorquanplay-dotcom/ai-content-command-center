
import { normalizeDateIso, normalizeTime24 } from '@/lib/content-studio-time';

export type ContentFormat = 'Text' | 'Ảnh' | 'Video' | 'Reel/Short/Tiktok' | 'Carousel' | 'Link';
export type ContentStatus = 'draft' | 'scheduled' | 'approved' | 'posted' | 'fix' | 'pending_review';

export type ContentChannel = {
  channel_name: string;
  page?: string;
  platform?: string;
  group?: string;
  active?: boolean;
  id?: string;
  channel_id?: string;
  page_id?: string;
  sheet_name?: string;
  token_status?: string;
  token_masked?: string;
  has_token?: boolean;
  has_id?: boolean;
  missing_fields?: string[];
  needs_update?: boolean;
};

export type ContentStudioPayload = {
  post_id?: string;
  channel_name: string;
  sheet_name?: string;
  platform?: string;
  content: string;
  title?: string;
  hook?: string;
  cta?: string;
  hashtags?: string;
  format: ContentFormat | string;
  media_link?: string;
  schedule_date?: string;
  time_post?: string;
  status?: ContentStatus | string;
  source?: string;
  goal?: string;
  audience?: string;
  note?: string;
};

export function normalizeStatus(status?: string): string {
  const value = String(status || '').trim().toLowerCase();
  if (!value) return 'draft';
  if (['schedule', 'scheduled', 'đã lên lịch', 'len lich'].includes(value)) return 'scheduled';
  if (['approved', 'duyet', 'đã duyệt'].includes(value)) return 'approved';
  if (['posted', 'done', 'published', 'đã đăng'].includes(value)) return 'posted';
  if (['fix', 'sửa', 'sua'].includes(value)) return 'fix';
  if (['pending_review', 'review', 'chờ duyệt', 'cho duyet'].includes(value)) return 'pending_review';
  return value;
}

export function normalizeFormat(format?: string): string {
  const value = String(format || '').trim();
  if (!value) return 'Text';
  const lower = value.toLowerCase();
  if (lower.includes('reel') || lower.includes('short') || lower.includes('tiktok')) return 'Reel/Short/Tiktok';
  if (lower.includes('video')) return 'Video';
  if (lower.includes('ảnh') || lower.includes('anh') || lower.includes('image')) return 'Ảnh';
  if (lower.includes('carousel')) return 'Carousel';
  if (lower.includes('link')) return 'Link';
  return value;
}

export function normalizePlatform(platform?: string): string {
  const value = String(platform || '').trim().toLowerCase();
  if (!value) return 'facebook';
  if (value.includes('facebook') || value.includes('fb')) return 'facebook';
  if (value.includes('tiktok') || value.includes('tik tok')) return 'tiktok';
  if (value.includes('youtube') || value.includes('yt')) return 'youtube';
  if (value.includes('instagram') || value.includes('ig')) return 'facebook';
  return value;
}

export function normalizeContentPayload(payload: Partial<ContentStudioPayload>): ContentStudioPayload {
  const channelName = String(payload.channel_name || payload.sheet_name || '').trim();
  return {
    ...payload,
    channel_name: channelName,
    sheet_name: String(payload.sheet_name || channelName).trim(),
    platform: normalizePlatform(payload.platform),
    content: String(payload.content || '').trim(),
    format: normalizeFormat(payload.format),
    media_link: String(payload.media_link || '').trim(),
    schedule_date: normalizeDateIso(payload.schedule_date),
    time_post: normalizeTime24(payload.time_post),
    status: normalizeStatus(payload.status),
  } as ContentStudioPayload;
}

export function validateContentPayload(payload: Partial<ContentStudioPayload>) {
  const missing: string[] = [];
  if (!String(payload.channel_name || '').trim()) missing.push('channel_name');
  if (!String(payload.content || '').trim()) missing.push('content');
  if (!String(payload.format || '').trim()) missing.push('format');
  return { ok: missing.length === 0, missing };
}
