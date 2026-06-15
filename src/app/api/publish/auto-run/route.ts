import { NextResponse } from 'next/server';
import { getDuePublishItems, canPublishItem, markPublishing, markPublishDone, markPublishFailed, DuePublishItem } from '@/lib/publish-automation';
import { publishToFacebookPage } from '@/lib/facebook-page-publish';
import { readSessionCache, extractSessionTokens, discoverDocId, updateDocIdInSheet, publishToFacebookProfileGraphQL } from '@/lib/facebook-profile-publish';
import { initTikTokDirectPost, refreshTikTokToken, checkTikTokPublishStatus } from '@/lib/tiktok-publish';
import { publishToTikTokViaCookies } from '@/lib/tiktok-cookie-publish';
import { uploadYouTubeVideo, refreshYouTubeToken } from '@/lib/youtube-publish';
import { callN8nPublishWebhook } from '@/lib/n8n';
import { getChannelSettingsFromSheet } from '@/lib/channel-settings';
import { firstValue } from '@/lib/google-sheet-csv';
import * as fs from 'fs';
import * as path from 'path';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const MAX_ATTEMPTS = 3;
const DEDUP_WINDOW_MS = 2 * 60 * 60 * 1000; // 2 hours
const LOCK_TIMEOUT_MS = 90_000; // 90s safety timeout for lock

let runLock = false;
let lockStartedAt = 0;

// File-based dedup log — survives PM2 restarts
const DEDUP_FILE = path.join(process.cwd(), '.publish-dedup.json');
type DedupEntry = { at: number; ok: boolean; attempts: number; error?: string };
let dedupCache: Record<string, DedupEntry> = {};

function loadDedup() {
  try {
    if (fs.existsSync(DEDUP_FILE)) {
      const raw = JSON.parse(fs.readFileSync(DEDUP_FILE, 'utf-8'));
      const now = Date.now();
      dedupCache = {};
      for (const [k, v] of Object.entries(raw)) {
        const entry = v as DedupEntry;
        if (now - entry.at < DEDUP_WINDOW_MS) dedupCache[k] = entry;
      }
    }
  } catch { dedupCache = {}; }
}

function saveDedup() {
  try { fs.writeFileSync(DEDUP_FILE, JSON.stringify(dedupCache, null, 2)); } catch {}
}

function trackItem(postId: string, ok: boolean, attempts: number, error?: string) {
  dedupCache[postId] = { at: Date.now(), ok, attempts, error };
  saveDedup();
}

function isAuthorized(req: Request) {
  const secret = process.env.N8N_WEBHOOK_SECRET || '';
  if (!secret) return true;
  const appSecret = req.headers.get('x-app-secret') || req.headers.get('x-n8n-secret') || '';
  if (appSecret === secret) return true;
  const authHeader = req.headers.get('authorization') || '';
  if (authHeader === `Bearer ${secret}`) return true;
  return false;
}

async function retrySheetUpdate(fn: () => Promise<any>, label: string, retries = 2): Promise<boolean> {
  for (let i = 0; i <= retries; i++) {
    try {
      await fn();
      return true;
    } catch (e) {
      console.error(`[auto-run] ${label} attempt ${i + 1}/${retries + 1} failed:`, e instanceof Error ? e.message : e);
      if (i < retries) await new Promise(r => setTimeout(r, 2000));
    }
  }
  return false;
}

async function publishSingleItem(item: DuePublishItem): Promise<{ ok: boolean; post_id: string; error?: string; result?: any; status_updated?: boolean }> {
  const validation = canPublishItem(item);
  if (!validation.ok) {
    const error = 'Missing: ' + validation.missing.join(', ');
    const updated = await retrySheetUpdate(() => markPublishFailed(item, error), `markFailed(${item.post_id})`);
    return { ok: false, post_id: item.post_id, error, status_updated: updated };
  }

  try {
    await markPublishing(item).catch(() => null);

    // Facebook Page: direct Graph API
    if (item.platform === 'facebook_page' && item.token && item.page_id) {
      const fbResult = await publishToFacebookPage({
        pageId: item.page_id,
        accessToken: item.token,
        message: item.message,
        mediaUrl: item.media_url,
        mediaType: item.media_type,
        link: item.media_type === 'link' ? item.media_url : undefined,
      });
      if (!fbResult.ok) {
        const updated = await retrySheetUpdate(() => markPublishFailed(item, fbResult.error || 'Facebook API failed'), `markFailed(${item.post_id})`);
        return { ok: false, post_id: item.post_id, error: fbResult.error, status_updated: updated };
      }
      const updated = await retrySheetUpdate(() => markPublishDone(item, fbResult as Record<string, unknown>), `markDone(${item.post_id})`);
      return { ok: true, post_id: item.post_id, result: fbResult, status_updated: updated };
    }

    // Facebook Profile: apply session cache
    if (item.platform === 'facebook_profile') {
      const fbUserId = item.channel_id || item.page_id || '';
      const cached = readSessionCache(fbUserId);
      if (cached) {
        if (cached.cookie) item.cookie = cached.cookie;
        if (cached.fb_dtsg) item.fb_dtsg = cached.fb_dtsg;
        if (cached.lsd) item.lsd = cached.lsd;
        if (cached.jazoest) item.jazoest = cached.jazoest;
        if (cached.userAgent) item.fb_user_agent = cached.userAgent;
        if (cached.fb_doc_id) item.fb_doc_id = cached.fb_doc_id;
      }

      if (item.cookie && item.cookie.includes('c_user') && !item.fb_dtsg) {
        const tokens = await extractSessionTokens(item.cookie, item.fb_user_agent);
        if (tokens.ok) {
          item.fb_dtsg = tokens.fb_dtsg || '';
          if (!item.lsd) item.lsd = tokens.lsd || '';
          if (!item.jazoest) item.jazoest = tokens.jazoest || '';
        } else if (tokens.session_expired) {
          const updated = await retrySheetUpdate(() => markPublishFailed(item, 'Session expired'), `markFailed(${item.post_id})`);
          return { ok: false, post_id: item.post_id, error: 'Session expired', status_updated: updated };
        }
      }

      if (item.cookie && !item.fb_doc_id) {
        const discovery = await discoverDocId(item.cookie, fbUserId, item.fb_user_agent);
        if (discovery.ok && discovery.doc_id) {
          item.fb_doc_id = discovery.doc_id;
          const webhookUrl = process.env.N8N_CHANNEL_UPSERT_WEBHOOK_URL || 'https://hoctoanchuong1.io.vn/webhook/app-channel-upsert';
          const secret = process.env.N8N_WEBHOOK_SECRET || '';
          await updateDocIdInSheet(discovery.doc_id, item.channel_name, fbUserId, webhookUrl, secret).catch(() => null);
        }
      }

      const mediaType = String(item.media_type || 'text').toLowerCase();
      const isVideo = mediaType === 'video';

      if (!isVideo && item.cookie && item.fb_dtsg) {
        let mediaUrls: string[] | undefined;
        if (mediaType === 'album' && item.media_url) {
          mediaUrls = String(item.media_url).split(',').map((u: string) => u.trim()).filter(Boolean);
        }

        const graphqlResult = await publishToFacebookProfileGraphQL({
          cookie: item.cookie,
          fb_dtsg: item.fb_dtsg,
          lsd: item.lsd || '',
          jazoest: item.jazoest || '',
          userId: fbUserId,
          message: item.message || item.caption || item.title || '',
          mediaUrl: (mediaType === 'image' || mediaType === 'photo') ? item.media_url : undefined,
          mediaType: (mediaType === 'image' || mediaType === 'photo') ? 'photo' : undefined,
          mediaUrls,
          docId: item.fb_doc_id || undefined,
          userAgent: item.fb_user_agent || undefined,
        });

        if (graphqlResult.session_expired) {
          const updated = await retrySheetUpdate(() => markPublishFailed(item, 'Session expired during GraphQL post'), `markFailed(${item.post_id})`);
          return { ok: false, post_id: item.post_id, error: 'Session expired', status_updated: updated };
        }
        if (!graphqlResult.ok) {
          const updated = await retrySheetUpdate(() => markPublishFailed(item, graphqlResult.error || 'GraphQL post failed'), `markFailed(${item.post_id})`);
          return { ok: false, post_id: item.post_id, error: graphqlResult.error, status_updated: updated };
        }

        const updated = await retrySheetUpdate(() => markPublishDone(item, graphqlResult as unknown as Record<string, unknown>), `markDone(${item.post_id})`);
        return { ok: true, post_id: item.post_id, result: graphqlResult, status_updated: updated };
      }
    }

    // TikTok: direct API upload
    if (item.platform === 'tiktok' && item.media_url && item.media_type === 'video') {
      let tiktokToken = firstValue(item as any, ['tiktok_access_token', 'access_token', 'token']);
      const tiktokRefresh = firstValue(item as any, ['tiktok_refresh_token']);

      if (!tiktokToken && tiktokRefresh) {
        const clientKey = process.env.TIKTOK_CLIENT_KEY || '';
        const clientSecret = process.env.TIKTOK_CLIENT_SECRET || '';
        if (clientKey && clientSecret) {
          const refreshResult = await refreshTikTokToken(clientKey, clientSecret, tiktokRefresh);
          if (refreshResult.ok) tiktokToken = refreshResult.access_token!;
        }
      }

      if (tiktokToken) {
        const ttResult = await initTikTokDirectPost({
          accessToken: tiktokToken,
          caption: item.message || item.caption || item.title || '',
          videoUrl: item.media_url,
        });

        if (!ttResult.ok) {
          const updated = await retrySheetUpdate(() => markPublishFailed(item, ttResult.error || 'TikTok upload failed'), `markFailed(${item.post_id})`);
          return { ok: false, post_id: item.post_id, error: ttResult.error, status_updated: updated };
        }

        if (ttResult.publish_id) {
          await new Promise(r => setTimeout(r, 5000));
          const status = await checkTikTokPublishStatus(tiktokToken, ttResult.publish_id).catch(() => null);
          console.log(`[auto-run] TikTok publish status: ${JSON.stringify(status)}`);
        }

        const updated = await retrySheetUpdate(() => markPublishDone(item, ttResult as unknown as Record<string, unknown>), `markDone(${item.post_id})`);
        return { ok: true, post_id: item.post_id, result: ttResult, status_updated: updated };
      }

      // Fallback: cookie-based TikTok upload via Puppeteer
      const tiktokCookies = item.cookie || process.env.TIKTOK_SESSION_COOKIES || '';
      const tiktokSessionId = process.env.TIKTOK_SESSIONID || '';
      if (tiktokCookies || tiktokSessionId) {
        console.log(`[auto-run] TikTok: using cookie-based upload for ${item.post_id}`);
        const cookieResult = await publishToTikTokViaCookies({
          caption: item.message || item.caption || item.title || '',
          videoUrl: item.media_url,
          cookies: tiktokCookies || undefined,
          sessionId: tiktokSessionId || undefined,
        });

        if (!cookieResult.ok) {
          const updated = await retrySheetUpdate(() => markPublishFailed(item, cookieResult.error || 'TikTok cookie upload failed'), `markFailed(${item.post_id})`);
          return { ok: false, post_id: item.post_id, error: cookieResult.error, status_updated: updated };
        }

        const updated = await retrySheetUpdate(() => markPublishDone(item, cookieResult as unknown as Record<string, unknown>), `markDone(${item.post_id})`);
        return { ok: true, post_id: item.post_id, result: cookieResult, status_updated: updated };
      }
    }

    // YouTube: direct API upload
    if (item.platform === 'youtube' && item.media_url && item.media_type === 'video') {
      let ytToken = firstValue(item as any, ['youtube_access_token', 'access_token', 'token']);
      const ytRefresh = firstValue(item as any, ['youtube_refresh_token']);
      const ytPlaylist = firstValue(item as any, ['youtube_playlist_id', 'playlist_id']);

      if (!ytToken && ytRefresh) {
        const clientId = process.env.YOUTUBE_CLIENT_ID || '';
        const clientSecret = process.env.YOUTUBE_CLIENT_SECRET || '';
        if (clientId && clientSecret) {
          const refreshResult = await refreshYouTubeToken(clientId, clientSecret, ytRefresh);
          if (refreshResult.ok) ytToken = refreshResult.access_token!;
        }
      }

      if (ytToken) {
        const isShort = (item.format || '').toLowerCase().includes('short') ||
                        (item.channel_name || '').toLowerCase().includes('short');

        const ytResult = await uploadYouTubeVideo({
          accessToken: ytToken,
          title: item.title || item.caption || item.message || 'Untitled',
          description: item.message || item.caption || '',
          videoUrl: item.media_url,
          isShort,
          playlistId: ytPlaylist || undefined,
        });

        if (!ytResult.ok) {
          const updated = await retrySheetUpdate(() => markPublishFailed(item, ytResult.error || 'YouTube upload failed'), `markFailed(${item.post_id})`);
          return { ok: false, post_id: item.post_id, error: ytResult.error, status_updated: updated };
        }

        const updated = await retrySheetUpdate(() => markPublishDone(item, ytResult as unknown as Record<string, unknown>), `markDone(${item.post_id})`);
        return { ok: true, post_id: item.post_id, result: ytResult, status_updated: updated };
      }
    }

    // Fallback: send to n8n webhook
    const result = await callN8nPublishWebhook(item) as Record<string, unknown>;
    if (result?.ok === false) {
      const error = String(result.error || result.message || 'n8n returned failed status');
      const updated = await retrySheetUpdate(() => markPublishFailed(item, error), `markFailed(${item.post_id})`);
      return { ok: false, post_id: item.post_id, error, status_updated: updated };
    }
    const updated = await retrySheetUpdate(() => markPublishDone(item, result), `markDone(${item.post_id})`);
    return { ok: true, post_id: item.post_id, result, status_updated: updated };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const updated = await retrySheetUpdate(() => markPublishFailed(item, message), `markFailed(${item.post_id})`);
    return { ok: false, post_id: item.post_id, error: message, status_updated: updated };
  }
}

export async function GET(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  // Safety: release stale lock after timeout
  if (runLock && Date.now() - lockStartedAt > LOCK_TIMEOUT_MS) {
    console.warn('[auto-run] Stale lock detected, releasing');
    runLock = false;
  }

  if (runLock) {
    return NextResponse.json({ ok: true, message: 'Another auto-run is in progress, skipping', total: 0, results: [] });
  }

  const url = new URL(req.url);
  const limit = Math.max(1, Math.min(20, Number(url.searchParams.get('limit') || 10)));
  const dryRun = url.searchParams.get('dry_run') === '1';

  runLock = true;
  lockStartedAt = Date.now();
  loadDedup();

  try {
    const data = await getDuePublishItems(limit);
    if (!data.items.length) {
      return NextResponse.json({ ok: true, message: 'No due posts', total: 0, results: [] });
    }

    if (dryRun) {
      return NextResponse.json({ ok: true, dry_run: true, total: data.items.length, items: data.items.map(i => ({ post_id: i.post_id, channel: i.channel_name, platform: i.platform, schedule: i.scheduled_at })) });
    }

    // Enrich items with channel settings
    let channels: any[] = [];
    try {
      const ch = await getChannelSettingsFromSheet();
      channels = ch.items || [];
    } catch { /* best effort */ }

    const results = [];
    for (const item of data.items) {
      const tracked = dedupCache[item.post_id];

      // Skip already successfully published
      if (tracked?.ok) {
        console.log(`[auto-run] SKIP ${item.post_id}: already published (dedup)`);
        results.push({ ok: true, post_id: item.post_id, skipped: 'already_published' });
        continue;
      }

      // Skip exceeded max attempts
      if (tracked && tracked.attempts >= MAX_ATTEMPTS) {
        console.log(`[auto-run] SKIP ${item.post_id}: exceeded ${MAX_ATTEMPTS} attempts`);
        results.push({ ok: false, post_id: item.post_id, error: `exceeded_max_attempts (${MAX_ATTEMPTS})` });
        continue;
      }

      // Enrich from channel settings if needed
      if (channels.length && (!item.token || !item.channel_id)) {
        const norm = (s: string) => s.trim().toLowerCase().normalize('NFC');
        const match = channels.find((ch: any) =>
          (item.channel_id && (ch.channelId === item.channel_id || ch.pageId === item.channel_id)) ||
          (item.channel_name && norm(ch.name) === norm(item.channel_name)) ||
          (item.channel_name && norm(ch.name).includes(norm(item.channel_name)))
        );
        if (match) {
          if (!item.token && match.raw) {
            const rawToken = String(match.raw['Token'] || match.raw['token'] || match.raw['access_token'] || '').trim();
            if (rawToken) { item.token = rawToken; item.access_token = rawToken; }
          }
          if (!item.channel_id && match.channelId) { item.channel_id = match.channelId; item.page_id = match.channelId; }
          if (match.platform === 'facebook_profile' && match.raw) {
            if (!item.cookie) item.cookie = firstValue(match.raw, ['Cookie', 'cookie', 'COOKIE', 'session_cookie']);
            if (!item.fb_dtsg) item.fb_dtsg = firstValue(match.raw, ['fb_dtsg', 'FB_DTSG', 'dtsg']);
            if (!item.lsd) item.lsd = firstValue(match.raw, ['lsd', 'LSD']);
            if (!item.jazoest) item.jazoest = firstValue(match.raw, ['jazoest', 'JAZOEST']);
            if (!item.fb_doc_id) item.fb_doc_id = firstValue(match.raw, ['fb_doc_id', 'doc_id']);
          }
          if (match.platform === 'tiktok' && match.raw) {
            const raw = match.raw as Record<string, string>;
            if (!raw['tiktok_access_token']) {
              (item as any).tiktok_access_token = firstValue(match.raw, ['tiktok_access_token', 'access_token', 'token']);
            }
            (item as any).tiktok_refresh_token = firstValue(match.raw, ['tiktok_refresh_token', 'refresh_token']);
            if (!item.cookie) item.cookie = firstValue(match.raw, ['Cookie', 'cookie', 'COOKIE', 'session_cookie', 'tiktok_cookies']);
          }
          if (match.platform === 'youtube' && match.raw) {
            (item as any).youtube_access_token = firstValue(match.raw, ['youtube_access_token', 'access_token', 'token']);
            (item as any).youtube_refresh_token = firstValue(match.raw, ['youtube_refresh_token', 'refresh_token']);
            (item as any).youtube_playlist_id = firstValue(match.raw, ['youtube_playlist_id', 'playlist_id', 'playlist']);
          }
        }
      }

      const attempts = (tracked?.attempts || 0) + 1;
      console.log(`[auto-run] Publishing: ${item.post_id} | ${item.platform} | ${item.channel_name} | attempt=${attempts}`);
      const result = await publishSingleItem(item);
      trackItem(item.post_id, result.ok, attempts, result.error);
      results.push(result);
      console.log(`[auto-run] Result: ${item.post_id} | ok=${result.ok} | status_updated=${result.status_updated}${result.error ? ' | ' + result.error : ''}`);
    }

    const succeeded = results.filter(r => r.ok).length;
    const failed = results.filter(r => !r.ok).length;

    return NextResponse.json({ ok: true, total: results.length, succeeded, failed, results });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : String(error) }, { status: 500 });
  } finally {
    runLock = false;
  }
}
