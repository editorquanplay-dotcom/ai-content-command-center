
import { DEFAULT_CHANNELS, uniqueChannels } from '@/lib/content-channel-options';
import { ContentChannel, ContentStudioPayload, normalizeContentPayload, normalizePlatform } from '@/lib/content-studio-schema';
import { makeShortPostId } from '@/lib/content-studio-post-id';

export type ContentSyncResult = {
  ok: boolean;
  synced: boolean;
  item: ContentStudioPayload & { post_id: string };
  apps_script_result?: unknown;
  warning?: string;
};

function getContentWebAppUrl() {
  return (process.env.CONTENT_WEBAPP_URL || process.env.CONTENT_SYNC_WEBAPP_URL || process.env.CONTENT_SHEET_WEBAPP_URL || '').trim();
}

function getContentWebAppSecret() {
  return (process.env.CONTENT_WEBAPP_SECRET || process.env.CONTENT_SYNC_SECRET || process.env.CONTENT_SHEET_WEBAPP_SECRET || '').trim();
}

async function fetchWithRetry(url: string, options: RequestInit, retries = 2, delayMs = 2000): Promise<Response> {
  let lastError: Error | null = null;
  for (let i = 0; i <= retries; i++) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 25000);
      const response = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timeout);
      return response;
    } catch (e) {
      lastError = e instanceof Error ? e : new Error(String(e));
      if (i < retries) await new Promise(r => setTimeout(r, delayMs));
    }
  }
  throw lastError || new Error('fetch failed after retries');
}

export async function callContentWebApp(payload: Record<string, unknown>) {
  const url = getContentWebAppUrl();
  const secret = getContentWebAppSecret();
  if (!url) return { ok: false, configured: false, warning: 'CONTENT_WEBAPP_URL is not configured.' };

  const response = await fetchWithRetry(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ secret, ...payload }),
    cache: 'no-store',
  });

  const text = await response.text();
  let data: any = text;
  try { data = JSON.parse(text); } catch {}
  if (!response.ok || data?.ok === false) throw new Error(data?.message || data?.error || `Content WebApp failed. Status ${response.status}`);
  return { ok: true, configured: true, data };
}

export function buildContentSheetPayload(payload: ContentStudioPayload) {
  const normalized = normalizeContentPayload(payload);
  const postId = normalized.post_id || makeShortPostId(normalized.channel_name);
  return {
    ...normalized,
    post_id: postId,
    page: normalized.channel_name,
    channel_name: normalized.channel_name,
    sheet_name: normalized.sheet_name || normalized.channel_name,
    message_log: normalized.content,
    'nen tang': normalizePlatform(normalized.platform),
    'nền tảng': normalizePlatform(normalized.platform),
    định_dạng: normalized.format,
    lịch_đăng: normalized.schedule_date,
    source: normalized.source || 'content_studio',
    updated_at: new Date().toISOString(),
  };
}

export async function syncContentPostToSheet(payload: ContentStudioPayload): Promise<ContentSyncResult> {
  const item = buildContentSheetPayload(payload);
  const result = await callContentWebApp({ action: 'upsert_content_post', item });
  if (!result.configured) return { ok: true, synced: false, item, warning: result.warning };
  return { ok: true, synced: true, item, apps_script_result: result.data };
}

export async function fetchContentCalendarFromSheet() {
  const result = await callContentWebApp({ action: 'list_content_posts' });
  if (!result.configured) return { ok: true, synced: false, items: [], warning: result.warning };
  return { ok: true, synced: true, items: Array.isArray(result.data.items) ? result.data.items : [] };
}

export async function rescheduleContentPost(postId: string, scheduleDate: string, timePost: string) {
  const result = await callContentWebApp({ action: 'reschedule_content_post', post_id: postId, schedule_date: scheduleDate, time_post: timePost });
  if (!result.configured) return { ok: true, synced: false, warning: result.warning };
  return { ok: true, synced: true, result: result.data };
}

export async function fetchContentChannels(): Promise<{ ok: boolean; channels: ContentChannel[]; source: string }> {
  try {
    const result = await callContentWebApp({ action: 'list_channels' });
    if (result.configured && Array.isArray(result.data.channels) && result.data.channels.length > 0) {
      return { ok: true, channels: uniqueChannels(result.data.channels), source: 'webapp' };
    }
  } catch {}
  return { ok: true, channels: uniqueChannels(DEFAULT_CHANNELS), source: 'fallback' };
}


export type PublishResultSheetPayload = Record<string, unknown> & {
  post_id: string;
  channel_name: string;
  sheet_name?: string;
  platform?: string;
  status?: string;
  status_column?: string;
  platform_status?: string;
  result_link?: string;
  message?: string;
  media_link?: string;
  schedule_date?: string;
  time_post?: string;
  format?: string;
};

export async function updateContentPublishResult(payload: PublishResultSheetPayload) {
  const item = {
    ...payload,
    page: payload.channel_name,
    sheet_name: payload.sheet_name || payload.channel_name,
    content: String(payload.message || payload.message_log || ''),
    message_log: String(payload.message || payload.message_log || ''),
    media_link: String(payload.media_link || ''),
    format: String(payload.format || 'Text'),
    định_dạng: String(payload.format || 'Text'),
    updated_at: new Date().toISOString(),
  };

  const result = await callContentWebApp({ action: 'upsert_content_post', item });
  if (!result.configured) return { ok: true, synced: false, warning: result.warning };
  return { ok: true, synced: true, result: result.data };
}
