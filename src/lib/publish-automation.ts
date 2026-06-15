import { getChannelSettingsFromSheet, ChannelSetting } from '@/lib/channel-settings';
import { fetchContentCalendarFromSheet, updateContentPublishResult } from '@/lib/content-sheet-sync';

export type DuePublishItem = {
  post_id: string;
  channel_name: string;
  sheet_name?: string;
  platform: string;
  channel_id: string;
  page_id: string;
  token: string;
  access_token: string;
  cookie: string;
  message: string;
  caption: string;
  title?: string;
  media_url?: string;
  media_type: 'text' | 'image' | 'video' | 'link' | 'album';
  format?: string;
  schedule_date: string;
  time_post: string;
  scheduled_at: string;
  raw_status: string;
  n8n_secret?: string;
  google_api_key?: string;
  // Facebook Profile GraphQL fields
  fb_dtsg?: string;
  lsd?: string;
  jazoest?: string;
  fb_doc_id?: string;
  fb_friendly_name?: string;
  fb_variables?: string;
  fb_referer?: string;
  fb_user_agent?: string;
};

function normalizeKey(value: unknown) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function firstValue(row: Record<string, unknown> | undefined, names: string[]) {
  if (!row) return '';
  const direct = names.find((name) => row[name] !== undefined && row[name] !== null && String(row[name]).trim());
  if (direct) return String(row[direct] || '').trim();

  const normalizedNames = new Set(names.map(normalizeKey));
  for (const [key, value] of Object.entries(row)) {
    if (normalizedNames.has(normalizeKey(key)) && value !== undefined && value !== null && String(value).trim()) {
      return String(value).trim();
    }
  }
  return '';
}

export function normalizePublishPlatform(value: unknown, channelName = '') {
  const raw = `${value || ''} ${channelName || ''}`.toLowerCase();
  const key = normalizeKey(raw);

  if (key.includes('instagram') || key.includes('ig_')) return 'instagram';
  if (key.includes('youtube') || key.includes('ytb')) return 'youtube';
  if (key.includes('tiktok') || key.includes('tik_tok') || key.includes('reel') || key.includes('short')) return 'tiktok';
  if (key.includes('linkedin')) return 'linkedin';
  if (key.includes('facebook_profile') || key.includes('fb_profile') || key.includes('ca_nhan') || key.includes('profile')) return 'facebook_profile';
  if (key.includes('facebook') || key.includes('fanpage') || key.includes('page') || key.includes('trang')) return 'facebook_page';
  return String(value || '').trim() || 'unknown';
}

export function inferMediaType(format?: unknown, mediaUrl?: unknown): DuePublishItem['media_type'] {
  const value = normalizeKey(`${format || ''} ${mediaUrl || ''}`);
  if (value.includes('album') || value.includes('carousel')) return 'album';
  if (value.includes('video') || value.includes('reel') || value.includes('short') || value.includes('tiktok') || value.includes('mp4') || value.includes('mov')) return 'video';
  if (value.includes('anh') || value.includes('image') || value.includes('photo') || value.includes('jpg') || value.includes('jpeg') || value.includes('png') || value.includes('webp')) return 'image';
  if (value.includes('link') || String(mediaUrl || '').startsWith('http')) return mediaUrl ? 'link' : 'text';
  return mediaUrl ? 'link' : 'text';
}

function toIsoDate(value: unknown) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const vn = raw.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);
  if (vn) return `${vn[3]}-${String(vn[2]).padStart(2, '0')}-${String(vn[1]).padStart(2, '0')}`;
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return raw.slice(0, 10);
}

function toTime24(value: unknown) {
  const raw = String(value || '').trim();
  const match = raw.match(/(\d{1,2})[:hH](\d{1,2})/);
  if (match) return `${String(Math.min(23, Number(match[1]))).padStart(2, '0')}:${String(Math.min(59, Number(match[2]))).padStart(2, '0')}`;
  const hourOnly = raw.match(/^(\d{1,2})$/);
  if (hourOnly) return `${String(Math.min(23, Number(hourOnly[1]))).padStart(2, '0')}:00`;
  return '09:00';
}

export function buildVietnamScheduledAt(scheduleDate: unknown, timePost: unknown) {
  const date = toIsoDate(scheduleDate);
  const time = toTime24(timePost);
  if (!date) return null;
  const scheduledAt = new Date(`${date}T${time}:00+07:00`);
  if (Number.isNaN(scheduledAt.getTime())) return null;
  return scheduledAt;
}

function isDueStatus(status: unknown) {
  const key = normalizeKey(status);
  return ['scheduled', 'schedule', 'da_len_lich', 'len_lich'].includes(key);
}

function resolveChannelForPost(post: Record<string, unknown>, channels: ChannelSetting[]) {
  const channelName = String(post.channel_name || post.page || post.sheet_name || '').trim();
  const postKey = normalizeKey(channelName);
  const postSheetKey = normalizeKey(post.sheet_name || post.page || '');

  return channels.find((channel) => {
    const nameKey = normalizeKey(channel.name);
    const sheetKey = normalizeKey(channel.sheetName);
    return nameKey === postKey || sheetKey === postSheetKey || sheetKey === postKey || nameKey === postSheetKey;
  });
}

function readToken(channel?: ChannelSetting, post?: Record<string, unknown>) {
  return firstValue(post, ['token', 'access_token', 'page_token', 'long_lived_token']) || firstValue(channel?.raw, [
    'Token',
    'token',
    'ACCESS_TOKEN',
    'access_token',
    'page_token',
    'Page Token',
    'long_lived_token',
    'refresh_token',
    'credential',
    'credentials',
  ]);
}

function readCookie(channel?: ChannelSetting, post?: Record<string, unknown>) {
  return firstValue(post, ['cookie', 'session_cookie', 'curl_cookie']) || firstValue(channel?.raw, [
    'Cookie',
    'cookie',
    'COOKIE',
    'session_cookie',
    'session',
    'curl_cookie',
  ]);
}

function readFbDtsg(channel?: ChannelSetting, post?: Record<string, unknown>) {
  return firstValue(post, ['fb_dtsg', 'dtsg']) || firstValue(channel?.raw, ['fb_dtsg', 'FB_DTSG', 'dtsg']);
}

function readLsd(channel?: ChannelSetting, post?: Record<string, unknown>) {
  return firstValue(post, ['lsd', 'LSD']) || firstValue(channel?.raw, ['lsd', 'LSD']);
}

function readJazoest(channel?: ChannelSetting, post?: Record<string, unknown>) {
  return firstValue(post, ['jazoest', 'JAZOEST']) || firstValue(channel?.raw, ['jazoest', 'JAZOEST']);
}

function readFbDocId(channel?: ChannelSetting, post?: Record<string, unknown>) {
  return firstValue(post, ['fb_doc_id', 'doc_id']) || firstValue(channel?.raw, ['fb_doc_id', 'doc_id']);
}

function readFbFriendlyName(channel?: ChannelSetting, post?: Record<string, unknown>) {
  return firstValue(post, ['fb_friendly_name']) || firstValue(channel?.raw, ['fb_friendly_name']);
}

function readFbVariables(channel?: ChannelSetting, post?: Record<string, unknown>) {
  return firstValue(post, ['fb_variables', 'fb_variables_template']) || firstValue(channel?.raw, ['fb_variables_template', 'fb_variables']);
}

function readFbReferer(channel?: ChannelSetting, post?: Record<string, unknown>) {
  return firstValue(post, ['fb_referer']) || firstValue(channel?.raw, ['fb_referer']);
}

function readFbUserAgent(channel?: ChannelSetting, post?: Record<string, unknown>) {
  return firstValue(post, ['fb_user_agent']) || firstValue(channel?.raw, ['fb_user_agent']);
}

function readChannelId(channel?: ChannelSetting, post?: Record<string, unknown>) {
  return firstValue(post, ['id', 'page_id', 'channel_id', 'object_id']) || channel?.channelId || firstValue(channel?.raw, [
    'ID',
    'Id',
    'id',
    'Page ID',
    'page_id',
    'channel_id',
    'Channel ID',
    'facebook_page_id',
    'object_id',
    'social_id',
    'author_urn',
  ]);
}

export async function getDuePublishItems(limit = 20) {
  const [calendar, channelResult] = await Promise.all([
    fetchContentCalendarFromSheet(),
    getChannelSettingsFromSheet(),
  ]);

  const now = new Date();
  const posts = Array.isArray((calendar as any).items) ? (calendar as any).items as Record<string, unknown>[] : [];
  const channels = channelResult.items || [];
  const items: DuePublishItem[] = [];
  const skipped: Array<{ post_id?: string; reason: string }> = [];

  for (const post of posts) {
    const postId = String(post.post_id || '').trim();
    if (!postId) continue;
    if (!isDueStatus(post.status)) continue;

    const scheduledAt = buildVietnamScheduledAt(post.schedule_date || post['lịch_đăng'], post.time_post);
    if (!scheduledAt) {
      skipped.push({ post_id: postId, reason: 'missing_or_invalid_schedule' });
      continue;
    }
    if (scheduledAt.getTime() > now.getTime()) continue;

    const channel = resolveChannelForPost(post, channels);
    const channelName = String(post.channel_name || post.page || channel?.name || '').trim();
    const postPlatformRaw = String(post.platform || post['nền tảng'] || '').trim();
    const channelPlatformRaw = channel?.platform || '';
    const isGenericFb = /^facebook$/i.test(postPlatformRaw);
    const platformSource = (isGenericFb && channelPlatformRaw) ? channelPlatformRaw : (postPlatformRaw || channelPlatformRaw);
    const platform = normalizePublishPlatform(platformSource, channelName);
    const channelId = readChannelId(channel, post);
    const token = readToken(channel, post);
    const cookie = readCookie(channel, post);
    const message = String(post.content || post.message_log || post.caption || '').trim();
    const mediaUrl = String(post.media_url || post.media_link || '').trim();
    const format = String(post.format || post['định_dạng'] || '').trim();

    // Cookie-based platforms (facebook_profile, tiktok) only need cookie
    const isCookiePlatform = platform === 'facebook_profile' || platform === 'tiktok';
    if (!channel) skipped.push({ post_id: postId, reason: 'channel_not_found_in_settings' });
    if (!channelId && !isCookiePlatform) skipped.push({ post_id: postId, reason: 'missing_channel_id' });
    if (!token && !isCookiePlatform) skipped.push({ post_id: postId, reason: 'missing_token' });
    if (isCookiePlatform && !cookie && !token) skipped.push({ post_id: postId, reason: 'missing_cookie' });
    if (!message && !mediaUrl) skipped.push({ post_id: postId, reason: 'missing_message_and_media' });

    // Read FB Profile GraphQL fields
    const fb_dtsg = readFbDtsg(channel, post);
    const lsd_val = readLsd(channel, post);
    const jazoest_val = readJazoest(channel, post);

    items.push({
      post_id: postId,
      channel_name: channelName,
      sheet_name: String(post.sheet_name || channel?.sheetName || channelName).trim(),
      platform,
      channel_id: channelId,
      page_id: channelId,
      token,
      access_token: token,
      cookie,
      message,
      caption: message,
      title: String(post.title || post.hook || '').trim() || undefined,
      media_url: mediaUrl || undefined,
      media_type: inferMediaType(format, mediaUrl),
      format,
      schedule_date: toIsoDate(post.schedule_date || post['lịch_đăng']),
      time_post: toTime24(post.time_post),
      scheduled_at: scheduledAt.toISOString(),
      raw_status: String(post.status || ''),
      n8n_secret: process.env.N8N_WEBHOOK_SECRET || '',
      google_api_key: process.env.GOOGLE_API_KEY || '',
      // Facebook Profile GraphQL fields (from Sheet or post data)
      fb_dtsg: fb_dtsg || undefined,
      lsd: lsd_val || undefined,
      jazoest: jazoest_val || undefined,
      fb_doc_id: readFbDocId(channel, post) || undefined,
      fb_friendly_name: readFbFriendlyName(channel, post) || undefined,
      fb_variables: readFbVariables(channel, post) || undefined,
      fb_referer: readFbReferer(channel, post) || undefined,
      fb_user_agent: readFbUserAgent(channel, post) || undefined,
    });

    if (items.length >= limit) break;
  }

  return { ok: true, now: now.toISOString(), total: items.length, items, skipped };
}

export function canPublishItem(item: DuePublishItem) {
  const missing: string[] = [];
  const isCookiePlatform = item.platform === 'facebook_profile' || item.platform === 'tiktok';

  if (!item.post_id) missing.push('post_id');
  if (!item.channel_name) missing.push('channel_name');
  if (!item.platform || item.platform === 'unknown') missing.push('platform');

  // Cookie platforms don't need channel_id/token — they use cookie
  if (!isCookiePlatform) {
    if (!item.channel_id) missing.push('channel_id/id');
    if (!item.token) missing.push('token');
  } else if (item.platform === 'tiktok') {
    const hasEnvCookies = !!(process.env.TIKTOK_SESSION_COOKIES || process.env.TIKTOK_SESSIONID);
    if (!item.cookie && !item.token && !hasEnvCookies) missing.push('cookie_or_token');
  } else {
    if (!item.cookie && !item.token) missing.push('cookie_or_token');
  }

  if (!item.message && !item.media_url) missing.push('message_or_media_url');
  if ((item.platform === 'tiktok' || item.platform === 'youtube') && !item.media_url) missing.push('media_url_for_video_platform');
  return { ok: missing.length === 0, missing };
}

export async function markPublishing(item: DuePublishItem) {
  return updateContentPublishResult({
    post_id: item.post_id,
    channel_name: item.channel_name,
    sheet_name: item.sheet_name || item.channel_name,
    platform: item.platform,
    status: 'publishing',
    status_column: getPlatformStatusColumn(item.platform),
    platform_status: 'Publishing',
    result_link: '',
    message: item.message,
    media_link: item.media_url || '',
    schedule_date: item.schedule_date,
    time_post: item.time_post,
    format: item.format || 'Text',
  });
}

export async function markPublishDone(item: DuePublishItem, result: Record<string, unknown>) {
  const publishedUrl = String(result.publishedUrl || result.published_url || result.url || result.permalink_url || '').trim();
  const externalPostId = String(result.externalPostId || result.external_post_id || result.id || '').trim();
  return updateContentPublishResult({
    post_id: item.post_id,
    channel_name: item.channel_name,
    sheet_name: item.sheet_name || item.channel_name,
    platform: item.platform,
    status: 'posted',
    status_column: getPlatformStatusColumn(item.platform),
    platform_status: 'Posted',
    result_link: publishedUrl || externalPostId,
    external_post_id: externalPostId,
    message: item.message,
    media_link: item.media_url || '',
    schedule_date: item.schedule_date,
    time_post: item.time_post,
    format: item.format || 'Text',
  });
}

export async function markPublishFailed(item: DuePublishItem, error: string) {
  return updateContentPublishResult({
    post_id: item.post_id,
    channel_name: item.channel_name,
    sheet_name: item.sheet_name || item.channel_name,
    platform: item.platform,
    status: 'failed',
    status_column: getPlatformStatusColumn(item.platform),
    platform_status: 'Failed',
    result_link: '',
    message_log: item.message,
    message: item.message,
    media_link: item.media_url || '',
    schedule_date: item.schedule_date,
    time_post: item.time_post,
    format: item.format || 'Text',
    error_message: error,
  });
}

function getPlatformStatusColumn(platform: string) {
  const key = normalizePublishPlatform(platform);
  if (key === 'tiktok') return 'status_tiktok';
  if (key === 'youtube') return 'status_ytb';
  if (key === 'instagram') return 'status_ig';
  if (key === 'linkedin') return 'status_linkedin';
  if (key === 'facebook_page' || key === 'facebook_profile') return 'status_fb';
  return 'status';
}
