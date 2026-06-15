import { ContentChannel } from '@/lib/content-studio-schema';

export const DEFAULT_CHANNELS: ContentChannel[] = [
  { channel_name: 'Lê Thị Thu Hương', platform: 'facebook_profile', group: 'Facebook cá nhân', active: true, needs_update: true, missing_fields: ['id', 'token'] },
  { channel_name: 'Hương WellTech', platform: 'facebook_profile', group: 'Facebook cá nhân', active: true, needs_update: true, missing_fields: ['id', 'token'] },
  { channel_name: 'Bác sĩ Hương Y học lối sống', platform: 'facebook_page', group: 'Fanpage', active: true, needs_update: true, missing_fields: ['id', 'token'] },
  { channel_name: 'Bác sĩ tốt nhất là chính mình', platform: 'facebook_page', group: 'Fanpage', active: true, needs_update: true, missing_fields: ['id', 'token'] },
  { channel_name: 'Coach Sức Khỏe 4.0', platform: 'facebook_page', group: 'Fanpage', active: true, needs_update: true, missing_fields: ['id', 'token'] },
  { channel_name: 'Học viện WellTech', platform: 'facebook_page', group: 'Fanpage', active: true, needs_update: true, missing_fields: ['id', 'token'] },
  { channel_name: 'AI Y khoa và Phòng khám thông minh', platform: 'facebook_page', group: 'Fanpage', active: true, needs_update: true, missing_fields: ['id', 'token'] },
  { channel_name: 'AI Y khoa dễ hiểu', platform: 'facebook_page', group: 'Fanpage', active: true, needs_update: true, missing_fields: ['id', 'token'] },
  { channel_name: 'Cộng đồng Sức khỏe Chủ động Việt Nam', platform: 'facebook_page', group: 'Fanpage', active: true, needs_update: true, missing_fields: ['id', 'token'] },
  { channel_name: 'Sức khỏe kỷ nguyên AI', platform: 'tiktok', group: 'TikTok / Reels', active: true, needs_update: true, missing_fields: ['id', 'token'] },
  { channel_name: 'Bác sĩ Hương không thuốc', platform: 'tiktok', group: 'TikTok / Reels', active: true, needs_update: true, missing_fields: ['id', 'token'] },
  { channel_name: 'Giảm cân từ gốc', platform: 'tiktok', group: 'TikTok / Reels', active: true, needs_update: true, missing_fields: ['id', 'token'] },
  { channel_name: 'Học viện Công nghệ Sức khỏe Việt Nam', platform: 'youtube', group: 'YouTube', active: true, needs_update: true, missing_fields: ['id', 'token'] },
  { channel_name: 'Kênh YouTube Bác sĩ Hương', platform: 'youtube', group: 'YouTube', active: true, needs_update: true, missing_fields: ['id', 'token'] },
  { channel_name: 'Kênh AI Phòng khám thông minh', platform: 'youtube', group: 'YouTube', active: true, needs_update: true, missing_fields: ['id', 'token'] },
];

export function normalizeChannelName(value: unknown) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

export function normalizeChannelKey(value: unknown) {
  return normalizeChannelName(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

const GROUP_LABEL_KEYS = new Set([
  'facebook_ca_nhan',
  'facebook_ca_nhan_xay_trust_1_1',
  'fanpage',
  'facebook_fanpage',
  'facebook_page',
  'facebook',
  'kenh_dang',
  'kenh_dang_bai',
  'tiktok',
  'tiktok_reels',
  'reels',
  'shorts',
  'youtube',
  'linkedin',
  'google_sheet',
  'nhom_facebook_ca_nhan',
  'nhom_7_trang_fanpage',
  'nhom_tiktok_reels',
  'nhom_youtube'
]);

export function isChannelGroupLabel(value: unknown) {
  const name = normalizeChannelName(value);
  if (!name) return true;

  const key = normalizeChannelKey(name);
  if (GROUP_LABEL_KEYS.has(key)) return true;

  // Các dòng nhóm trong sheet thường bắt đầu bằng "NHÓM ..."; không phải kênh đăng thật.
  if (/^nhom(_|$)/.test(key)) return true;

  // Các dòng hướng dẫn/test trống dễ lọt vào dropdown.
  if (key.startsWith('chon_') || key === 'undefined' || key === 'null') return true;

  return false;
}

function normalizeActive(value: unknown) {
  const key = normalizeChannelKey(value);
  if (!key) return true;
  return !['false', '0', 'no', 'khong', 'inactive', 'off', 'ngung', 'an'].includes(key);
}

export function uniqueChannels(channels: ContentChannel[]) {
  const seen = new Set<string>();
  const result: ContentChannel[] = [];

  for (const channel of channels || []) {
    const name = normalizeChannelName(channel.channel_name || channel.page || channel.sheet_name);
    if (!name || isChannelGroupLabel(name)) continue;
    if (channel.active === false || normalizeActive((channel as any).active) === false) continue;

    const key = normalizeChannelKey(name);
    if (!key || seen.has(key)) continue;
    seen.add(key);

    const id = normalizeChannelName(channel.id || channel.channel_id || channel.page_id);
    const hasId = channel.has_id ?? Boolean(id);
    const hasToken = channel.has_token ?? ['provided', 'valid', 'ok', 'connected'].includes(normalizeChannelKey(channel.token_status || ''));

    const missingFields = Array.from(new Set([
      ...(Array.isArray(channel.missing_fields) ? channel.missing_fields : []),
      ...(!hasId ? ['id'] : []),
      ...(!hasToken ? ['token'] : []),
    ]));

    result.push({
      ...channel,
      channel_name: name,
      page: normalizeChannelName(channel.page || name),
      id,
      channel_id: normalizeChannelName(channel.channel_id || id),
      page_id: normalizeChannelName(channel.page_id || id),
      sheet_name: normalizeChannelName(channel.sheet_name || name),
      group: normalizeChannelName(channel.group || 'Kênh đăng'),
      active: true,
      has_id: hasId,
      has_token: hasToken,
      token_status: channel.token_status || (hasToken ? 'provided' : 'missing'),
      missing_fields: missingFields,
      needs_update: missingFields.length > 0,
    });
  }

  return result;
}
