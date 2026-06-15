import { getChannelSettingsFromSheet } from '@/lib/channel-settings';

let cachedMap: Record<string, string> = {};
let cachedAt = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

export async function getPageTokenMap(): Promise<Record<string, string>> {
  if (Date.now() - cachedAt < CACHE_TTL && Object.keys(cachedMap).length > 0) {
    return cachedMap;
  }

  try {
    const settings = await getChannelSettingsFromSheet();
    const map: Record<string, string> = {};

    for (const ch of settings.items) {
      if ((ch.platform === 'facebook_page' || ch.platform === 'fanpage') && ch.hasToken && ch.hasId) {
        const token = ch.raw?.token || ch.raw?.access_token || ch.raw?.Token || ch.raw?.ACCESS_TOKEN || '';
        if (token && ch.pageId) {
          map[ch.pageId] = String(token);
          map[`${ch.pageId}_name`] = ch.name;
        }
      }
    }

    cachedMap = map;
    cachedAt = Date.now();
    return map;
  } catch (e) {
    console.error('[page-token-map] Error loading:', e);
    return cachedMap;
  }
}
