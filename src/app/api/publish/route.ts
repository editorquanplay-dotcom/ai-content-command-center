import { NextResponse } from 'next/server';
import { z } from 'zod';
import { callN8nPublishWebhook } from '@/lib/n8n';
import { canPublishItem, DuePublishItem, markPublishDone, markPublishFailed, markPublishing, normalizePublishPlatform } from '@/lib/publish-automation';
import { publishToFacebookPage } from '@/lib/facebook-page-publish';
import { discoverDocId, updateDocIdInSheet, invalidateDocIdCache, readSessionCache, extractSessionTokens, publishToFacebookProfileGraphQL } from '@/lib/facebook-profile-publish';
import { getChannelSettingsFromSheet } from '@/lib/channel-settings';
import { firstValue } from '@/lib/google-sheet-csv';

function normalizeMediaTypeForSchema(value: unknown) {
  const raw = String(value || "text").trim().toLowerCase();

  if (["text", "txt", "bài viết", "bai viet", "nội dung", "noi dung"].includes(raw)) return "text";
  if (["image", "photo", "ảnh", "anh", "hình ảnh", "hinh anh"].includes(raw)) return "image";
  if (["album", "folder", "drive_folder", "nhiều ảnh", "nhieu anh"].includes(raw)) return "album";
  if (["video", "reel", "reels", "short", "shorts", "tiktok"].includes(raw)) return "video";
  if (["link", "url"].includes(raw)) return "link";

  return raw;
}


function normalizeMediaTypeValue(value: any) {
  const raw = String(value || "").trim().toLowerCase();

  if (!raw) return "text";

  if (["text", "txt", "bài viết", "bai viet", "nội dung", "noi dung"].includes(raw)) return "text";
  if (["image", "photo", "ảnh", "anh", "hình ảnh", "hinh anh"].includes(raw)) return "image";
  if (["album", "folder", "drive_folder", "nhiều ảnh", "nhieu anh"].includes(raw)) return "album";
  if (["video", "reel", "reels", "short", "shorts", "tiktok"].includes(raw)) return "video";
  if (["link", "url"].includes(raw)) return "link";

  return raw;
}

function normalizePublishPayload(input: any) {
  const body = input && typeof input === "object" ? input : {};

  const postId = String(
    body.post_id ||
    body.id ||
    body.content_id ||
    body.postId ||
    ""
  ).trim();

  const channelName = String(
    body.channel_name ||
    body.channel ||
    body.page ||
    body.page_name ||
    body.display_name ||
    ""
  ).trim();

  let platform = String(
    body.platform ||
    body["nền tảng"] ||
    body["nen_tang"] ||
    body.Platform ||
    body.channel_platform ||
    ""
  ).trim();

  const message = String(
    body.message ||
    body.message_log ||
    body.content ||
    body.caption ||
    body.text ||
    body.body ||
    ""
  ).trim();

  const mediaUrl = String(
    body.media_url ||
    body.media_link ||
    body.drive_url ||
    body.drive_folder_url ||
    ""
  ).trim();

  const rawFormat =
    body.media_type ||
    body.format ||
    body["định_dạng"] ||
    body["dinh_dang"] ||
    body.type ||
    "text";

  const mediaType = normalizeMediaTypeValue(rawFormat);

  if (!platform && channelName) {
    const key = channelName.toLowerCase();
    if (key.includes("jay mark")) platform = "facebook_profile";
  }

  return {
    ...body,

    id: body.id || postId,
    post_id: postId,

    channel: body.channel || channelName,
    page: body.page || channelName,
    channel_name: channelName,

    platform,
    "nền tảng": body["nền tảng"] || platform,

    message,
    content: body.content || message,
    caption: body.caption || message,
    message_log: body.message_log || message,

    format: body.format || body["định_dạng"] || rawFormat || "Text",
    "định_dạng": body["định_dạng"] || body.format || rawFormat || "Text",

    media_type: mediaType,
    media_url: mediaUrl,
    media_link: body.media_link || mediaUrl,

    status: body.status || "scheduled",
    trigger: body.trigger || "manual"
  };
}




export const dynamic = 'force-dynamic';

const PublishSchema = z.object({
  post_id: z.string().min(1),
  channel_name: z.string().min(1),
  sheet_name: z.string().optional(),
  platform: z.string().min(1),
  channel_id: z.string().optional().default(''),
  page_id: z.string().optional().default(''),
  token: z.string().optional().default(''),
  access_token: z.string().optional().default(''),
  cookie: z.string().optional().default(''),
  message: z.string().optional().default(''),
  caption: z.string().optional().default(''),
  title: z.string().optional(),
  media_url: z.string().optional(),
  media_type: z.preprocess(normalizeMediaTypeForSchema, z.enum(['text', 'image', 'video', 'link', 'album'])).optional().default('text'),
  format: z.string().optional(),
  schedule_date: z.string().optional().default(''),
  time_post: z.string().optional().default('09:00'),
  scheduled_at: z.string().optional().default(''),
  raw_status: z.string().optional().default(''),
  fb_dtsg: z.string().optional(),
  lsd: z.string().optional(),
  jazoest: z.string().optional(),
  fb_doc_id: z.string().optional(),
  fb_friendly_name: z.string().optional(),
  fb_variables: z.string().optional(),
  fb_referer: z.string().optional(),
  fb_user_agent: z.string().optional(),
});

function isAuthorized(req: Request) {
  const secret = process.env.N8N_WEBHOOK_SECRET || '';
  if (!secret) return true;
  if (req.headers.get('x-app-secret') === secret || req.headers.get('x-n8n-secret') === secret) return true;
  const origin = req.headers.get('origin') || '';
  const referer = req.headers.get('referer') || '';
  const host = req.headers.get('host') || '';
  if (host && (origin.includes(host) || referer.includes(host))) return true;
  return false;
}


function readFbSessionCacheAny(userId: string) {
  try {
    const fs = require("fs");
    const cachePath = "/tmp/fb-session-cache.json";

    if (!fs.existsSync(cachePath)) {
      console.log("[fb-session] Cache file not found:", cachePath);
      return null;
    }

    const raw = fs.readFileSync(cachePath, "utf8");
    const parsed = JSON.parse(raw || "{}");

    const uid = String(userId || "").trim();

    function normalizeSession(x: any) {
      if (!x || typeof x !== "object") return null;

      return {
        cookie: x.cookie || x.Cookie || x.fb_cookie || "",
        fb_dtsg: x.fb_dtsg || x.fbDtsg || x.dtsg || x.fbDTSG || "",
        lsd: x.lsd || x.LSD || "",
        jazoest: x.jazoest || x.JAZOEST || "",
        userId: String(x.userId || x.user_id || x.fb_user_id || x.__user || x.av || uid || "").trim(),
        fb_doc_id: x.fb_doc_id || x.doc_id || x.fbDocId || x.document_id || "",
        fb_friendly_name: x.fb_friendly_name || x.friendly_name || x.fb_api_req_friendly_name || "FBSessionCapture",
        fb_variables: x.fb_variables || x.variables || ""
      };
    }

    // Dạng 1: file là session trực tiếp
    const direct = normalizeSession(parsed);
    if (direct && (!uid || !direct.userId || direct.userId === uid)) {
      return direct;
    }

    // Dạng 2: file là object keyed by userId
    if (uid && parsed[uid]) {
      const byKey = normalizeSession(parsed[uid]);
      if (byKey) return byKey;
    }

    // Dạng 3: file có sessions object
    if (parsed.sessions && typeof parsed.sessions === "object") {
      if (uid && parsed.sessions[uid]) {
        const bySessionKey = normalizeSession(parsed.sessions[uid]);
        if (bySessionKey) return bySessionKey;
      }

      for (const value of Object.values(parsed.sessions)) {
        const session = normalizeSession(value);
        if (session && (!uid || session.userId === uid)) return session;
      }
    }

    // Dạng 4: file là array
    if (Array.isArray(parsed)) {
      for (const value of parsed) {
        const session = normalizeSession(value);
        if (session && (!uid || session.userId === uid)) return session;
      }
    }

    console.log("[fb-session] Cache exists but no matching session for user", uid);
    return null;
  } catch (error) {
    console.log("[fb-session] Cache read error:", error instanceof Error ? error.message : String(error));
    return null;
  }
}

function applyFbSessionCacheToItem(item: any) {
  if (!item || item.platform !== "facebook_profile") return item;

  const fbUserId = String(
    item.fb_profile_user_id ||
    item.fb_user_id ||
    item.channel_id ||
    item.page_id ||
    item.id ||
    ""
  ).trim();

  const cached = readFbSessionCacheAny(fbUserId);

  if (!cached) {
    console.log("[fb-session] No session cache found for user " + fbUserId);
    return item;
  }

  item.cookie = item.cookie || item.Cookie || cached.cookie || "";
  item.fb_dtsg = item.fb_dtsg || cached.fb_dtsg || "";
  item.lsd = item.lsd || cached.lsd || "";
  item.jazoest = item.jazoest || cached.jazoest || "";
  item.fb_doc_id = item.fb_doc_id || item.doc_id || cached.fb_doc_id || "";
  item.doc_id = item.doc_id || item.fb_doc_id || cached.fb_doc_id || "";
  item.fb_friendly_name = item.fb_friendly_name || cached.fb_friendly_name || "FBSessionCapture";
  item.fb_variables = item.fb_variables || cached.fb_variables || "";
  item.fb_profile_user_id = item.fb_profile_user_id || cached.userId || fbUserId;
  item.fb_user_id = item.fb_user_id || cached.userId || fbUserId;

  item.has_cookie = Boolean(item.cookie);
  item.has_fb_dtsg = Boolean(item.fb_dtsg);
  item.has_lsd = Boolean(item.lsd);
  item.has_jazoest = Boolean(item.jazoest);

  console.log(
    "[fb-session] Cache hit:",
    "user=" + (cached.userId || fbUserId),
    "doc_id=" + (item.fb_doc_id || "EMPTY"),
    "has_cookie=" + Boolean(item.cookie),
    "has_fb_dtsg=" + Boolean(item.fb_dtsg),
    "has_lsd=" + Boolean(item.lsd),
    "has_jazoest=" + Boolean(item.jazoest)
  );

  return item;
}


export async function POST(req: Request) {
  if (!isAuthorized(req)) return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });

  const rawBody = await req.json().catch(() => ({}));
  const body = normalizePublishPayload(rawBody);
  const parsed = PublishSchema.safeParse(body);
  if (!parsed.success) {
    console.error('[publish] Payload invalid after normalize:', JSON.stringify({
      raw_keys: rawBody && typeof rawBody === 'object' ? Object.keys(rawBody) : [],
      normalized: body,
      details: parsed.error.flatten()
    }));
    return NextResponse.json({ ok: false, error: 'Payload không hợp lệ', details: parsed.error.flatten() }, { status: 400 });
  }

  const item = {
    ...parsed.data,
    page_id: parsed.data.page_id || parsed.data.channel_id,
    token: parsed.data.token || parsed.data.access_token,
    access_token: parsed.data.access_token || parsed.data.token,
    cookie: parsed.data.cookie || '',
    caption: parsed.data.caption || parsed.data.message,
    message: parsed.data.message || parsed.data.caption,
    fb_dtsg: parsed.data.fb_dtsg || '',
    lsd: parsed.data.lsd || '',
    jazoest: parsed.data.jazoest || '',
  } as DuePublishItem;

  // Auto-lookup channel token/id from Google Sheets when missing
  if ((item.channel_name || item.channel_id || item.page_id) && (!item.token || !item.channel_id)) {
    try {
      const { items: channels } = await getChannelSettingsFromSheet();
      const norm = (s: string) => s.trim().toLowerCase().normalize('NFC');
      const stripDiacritics = (s: string) => norm(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
      const normalizedName = norm(item.channel_name || '');
      const strippedName = stripDiacritics(item.channel_name || '');
      const lookupId = (item.channel_id || item.page_id || '').trim();
      const match = channels.find((ch) =>
        (lookupId && (ch.channelId === lookupId || ch.pageId === lookupId)) ||
        (normalizedName && norm(ch.name) === normalizedName) ||
        (strippedName && stripDiacritics(ch.name) === strippedName) ||
        (normalizedName && norm(ch.name).includes(normalizedName)) ||
        (normalizedName && normalizedName.includes(norm(ch.name)))
      );
      if (match) {
        if (!item.token && match.raw) {
          const rawToken = String(match.raw['Token'] || match.raw['token'] || match.raw['access_token'] || match.raw['ACCESS_TOKEN'] || '').trim();
          if (rawToken) { item.token = rawToken; item.access_token = rawToken; }
        }
        if (!item.channel_id && match.channelId) { item.channel_id = match.channelId; item.page_id = match.channelId; }
        if (!item.platform || item.platform === 'unknown') { item.platform = match.platform; }

        if (match.platform === 'facebook_profile' && match.raw) {
          const r = match.raw;
          console.log('[publish] Sheet raw keys for', match.name, ':', Object.keys(r).join(', '));
          if (!item.cookie) item.cookie = firstValue(r, ['Cookie', 'cookie', 'COOKIE', 'session_cookie']);
          if (!item.fb_dtsg) item.fb_dtsg = firstValue(r, ['fb_dtsg', 'FB_DTSG', 'fbDtsg', 'dtsg']);
          if (!item.lsd) item.lsd = firstValue(r, ['lsd', 'LSD', 'Lsd']);
          if (!item.jazoest) item.jazoest = firstValue(r, ['jazoest', 'JAZOEST', 'Jazoest']);
          if (!item.fb_doc_id) item.fb_doc_id = firstValue(r, ['fb_doc_id', 'FB_DOC_ID', 'doc_id']);
          if (!item.fb_variables) item.fb_variables = firstValue(r, ['fb_variables_template', 'fb_variables', 'FB_VARIABLES']);
          if (!item.fb_referer) item.fb_referer = firstValue(r, ['fb_referer', 'FB_REFERER', 'referer']);
          if (!item.fb_user_agent) item.fb_user_agent = firstValue(r, ['fb_user_agent', 'FB_USER_AGENT', 'user_agent']);
          console.log('[publish] After Sheet lookup: cookie=' + (item.cookie ? 'YES(' + item.cookie.length + ')' : 'EMPTY') +
            ' fb_dtsg=' + (item.fb_dtsg ? 'YES' : 'EMPTY') +
            ' lsd=' + (item.lsd ? 'YES' : 'EMPTY') +
            ' jazoest=' + (item.jazoest ? 'YES' : 'EMPTY') +
            ' fb_doc_id=' + (item.fb_doc_id || 'EMPTY'));
        }
      }
    } catch { /* channel lookup is best-effort */ }
  }

  // Facebook Profile: apply server-side session cache (always prefer cached session data)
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
      console.log('[publish] Session cache applied: cookie=' + (item.cookie ? 'YES(' + item.cookie.length + ')' : 'EMPTY') +
        ' fb_dtsg=' + (item.fb_dtsg ? 'YES' : 'EMPTY'));
    } else {
      console.log('[publish] No session cache found for user ' + fbUserId);
    }
  }

  // Facebook Profile: auto-extract fb_dtsg/lsd/jazoest from cookie if still missing
  if (item.platform === 'facebook_profile' && item.cookie && item.cookie.includes('c_user') && !item.fb_dtsg) {
    console.log('[publish] fb_dtsg missing — auto-extracting from cookie...');
    const tokens = await extractSessionTokens(item.cookie, item.fb_user_agent);
    if (tokens.ok) {
      item.fb_dtsg = tokens.fb_dtsg || '';
      if (!item.lsd) item.lsd = tokens.lsd || '';
      if (!item.jazoest) item.jazoest = tokens.jazoest || '';
      console.log('[publish] Auto-extracted: fb_dtsg=YES lsd=' + (item.lsd ? 'YES' : 'NO') + ' jazoest=' + (item.jazoest ? 'YES' : 'NO'));
    } else if (tokens.session_expired) {
      await markPublishFailed(item, 'Session expired').catch(() => null);
      return NextResponse.json({
        ok: false, error: 'Facebook session expired. Vui lòng cập nhật cookie mới.',
        session_expired: true, action_required: 'RE_CAPTURE_COOKIE',
      }, { status: 401 });
    } else {
      console.log('[publish] Auto-extract failed: ' + tokens.error);
    }
  }

  const validation = canPublishItem(item);
  if (!validation.ok) {
    const error = 'Thiếu dữ liệu đăng bài: ' + validation.missing.join(', ');
    await markPublishFailed(item, error).catch(() => null);
    return NextResponse.json({ ok: false, error, missing: validation.missing }, { status: 400 });
  }

  try {
    await markPublishing(item).catch(() => null);

    if (item.platform === 'facebook_page' && item.token && item.page_id) {
      const fbResult = await publishToFacebookPage({
        pageId: item.page_id, accessToken: item.token, message: item.message,
        mediaUrl: item.media_url, mediaType: item.media_type,
        link: item.media_type === 'link' ? item.media_url : undefined,
      });
      if (!fbResult.ok) {
        await markPublishFailed(item, fbResult.error || 'Facebook API failed').catch(() => null);
        return NextResponse.json({ ok: false, error: fbResult.error, facebook: fbResult }, { status: 502 });
      }
      await markPublishDone(item, fbResult as Record<string, unknown>).catch(() => null);
      return NextResponse.json({ ok: true, post_id: item.post_id, facebook: fbResult });
    }

    if (item.platform === 'facebook_profile' && item.cookie) {
      const fbUserId = item.channel_id || item.page_id || '';
      if (!item.fb_doc_id) {
        const discovery = await discoverDocId(item.cookie, fbUserId, item.fb_user_agent);
        if (discovery.session_expired) {
          await markPublishFailed(item, 'Session expired').catch(() => null);
          return NextResponse.json({
            ok: false, error: 'Facebook session expired. Please re-capture cookie.',
            session_expired: true, action_required: 'RE_CAPTURE_COOKIE',
          }, { status: 401 });
        }
        if (discovery.ok && discovery.doc_id) {
        item.fb_doc_id = discovery.doc_id;
        const webhookUrl = process.env.N8N_CHANNEL_UPSERT_WEBHOOK_URL || 'https://hoctoanchuong1.io.vn/webhook/app-channel-upsert';
        const secret = process.env.N8N_WEBHOOK_SECRET || '';
        await updateDocIdInSheet(discovery.doc_id, item.channel_name, fbUserId, webhookUrl, secret).catch(() => null);
      }
      }
    }

    applyFbSessionCacheToItem(item);

    if (item.platform === 'facebook_profile' && item.cookie && item.fb_dtsg) {
      const fbUserId = item.fb_user_id || item.channel_id || item.page_id || '';
      const mediaType = String(item.media_type || 'text').toLowerCase();
      const isVideo = mediaType === 'video';

      if (!isVideo) {
        console.log('[publish] Using direct GraphQL for profile post (mediaType=' + mediaType + ')');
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
          await markPublishFailed(item, 'Session expired during GraphQL post').catch(() => null);
          return NextResponse.json({
            ok: false, error: 'Facebook session expired. Vui lòng cập nhật cookie mới.',
            session_expired: true, action_required: 'RE_CAPTURE_COOKIE',
          }, { status: 401 });
        }

        if (!graphqlResult.ok) {
          await markPublishFailed(item, graphqlResult.error || 'GraphQL post failed').catch(() => null);
          return NextResponse.json({ ok: false, error: graphqlResult.error, graphql: graphqlResult }, { status: 502 });
        }

        await markPublishDone(item, graphqlResult as unknown as Record<string, unknown>).catch(() => null);
        return NextResponse.json({ ok: true, post_id: item.post_id, graphql: graphqlResult });
      }
    }

    if (item.platform === 'facebook_profile') {
      const profileComposerVariables = String(item.fb_variables || item.fb_variables_template || item.variables || '').trim();

      if (!profileComposerVariables) {
        item.publish_mode = 'n8n_session';
        item.fb_variables = '';
        item.fb_variables_template = '';
        item.variables = '';

        if (!item.fb_friendly_name || item.fb_friendly_name === 'ComposerStoryCreateMutation') {
          item.fb_friendly_name = 'FBSessionCapture';
        }
      } else {
        item.publish_mode = item.publish_mode || 'n8n_graphql';
      }

      item.publish_executor = 'n8n';
      item.requires_server_publish = false;
      item.fb_user_id = item.fb_user_id || item.channel_id || item.page_id || '';
      item.channel_id = item.channel_id || item.fb_user_id || item.page_id || '';
      item.page_id = item.page_id || item.fb_user_id || item.channel_id || '';
      item.message = item.message || item.caption || item.title || '';
    }

    if (item.platform === 'facebook_profile') {
      item.fb_dtsg = item.fb_dtsg || item.dtsg || item.dtsgToken || item.fb_dtsg_token || '';
      item.dtsg = item.dtsg || item.fb_dtsg || '';
      item.dtsgToken = item.dtsgToken || item.fb_dtsg || '';
      item.fb_dtsg_token = item.fb_dtsg_token || item.fb_dtsg || '';

      item.lsd = item.lsd || item.fb_lsd || '';
      item.jazoest = item.jazoest || item.fb_jazoest || '';

      item.fb_profile_user_id = item.fb_profile_user_id || item.fb_user_id || item.channel_id || item.page_id || '';
      item.fb_user_id = item.fb_user_id || item.fb_profile_user_id || item.channel_id || item.page_id || '';
      item.channel_id = item.channel_id || item.fb_profile_user_id || item.fb_user_id || '';
      item.page_id = item.page_id || item.fb_profile_user_id || item.fb_user_id || '';

      item.fb_session_payload = {
        cookie: item.cookie || item.Cookie || '',
        fb_dtsg: item.fb_dtsg || '',
        dtsg: item.fb_dtsg || '',
        dtsgToken: item.fb_dtsg || '',
        fb_dtsg_token: item.fb_dtsg || '',
        lsd: item.lsd || '',
        jazoest: item.jazoest || '',
        fb_user_id: item.fb_user_id || item.fb_profile_user_id || '',
        fb_profile_user_id: item.fb_profile_user_id || item.fb_user_id || '',
        fb_referer: item.fb_referer || '',
        fb_user_agent: item.fb_user_agent || ''
      };

      console.log('[publish] Final FB session before n8n:', JSON.stringify({
        post_id: item.post_id,
        has_fb_dtsg: Boolean(item.fb_dtsg),
        fb_dtsg_len: String(item.fb_dtsg || '').length,
        has_lsd: Boolean(item.lsd),
        has_jazoest: Boolean(item.jazoest),
        has_fb_session_payload: Boolean(item.fb_session_payload)
      }));
    }

    console.log('[publish] Sending to n8n:', JSON.stringify({
      post_id: item.post_id, platform: item.platform, publish_mode: item.publish_mode || '', channel_name: item.channel_name,
      has_cookie: Boolean(item.cookie), cookie_len: item.cookie?.length || 0,
      has_fb_dtsg: Boolean(item.fb_dtsg), has_lsd: Boolean(item.lsd),
      has_jazoest: Boolean(item.jazoest), fb_doc_id: item.fb_doc_id || 'NONE',
      has_message: Boolean(item.message), message_len: item.message?.length || 0,
      fb_friendly_name: item.fb_friendly_name || item.fb_api_req_friendly_name || item.friendly_name || 'EMPTY',
      has_fb_variables: Boolean(item.fb_variables || item.fb_variables_template || item.variables),
      fb_variables_len: String(item.fb_variables || item.fb_variables_template || item.variables || '').length,
    }));

    const n8nItem = item.platform === 'facebook_profile'
      ? {
          ...item,
          fb_dtsg: item.fb_dtsg || item.dtsg || item.dtsgToken || item.fb_dtsg_token || '',
          dtsg: item.fb_dtsg || item.dtsg || item.dtsgToken || item.fb_dtsg_token || '',
          dtsgToken: item.fb_dtsg || item.dtsg || item.dtsgToken || item.fb_dtsg_token || '',
          fb_dtsg_token: item.fb_dtsg || item.dtsg || item.dtsgToken || item.fb_dtsg_token || '',
          lsd: item.lsd || item.fb_lsd || '',
          jazoest: item.jazoest || item.fb_jazoest || '',
          fb_session_payload: item.fb_session_payload || {
            cookie: item.cookie || item.Cookie || '',
            fb_dtsg: item.fb_dtsg || item.dtsg || item.dtsgToken || item.fb_dtsg_token || '',
            dtsg: item.fb_dtsg || item.dtsg || item.dtsgToken || item.fb_dtsg_token || '',
            dtsgToken: item.fb_dtsg || item.dtsg || item.dtsgToken || item.fb_dtsg_token || '',
            lsd: item.lsd || item.fb_lsd || '',
            jazoest: item.jazoest || item.fb_jazoest || '',
            fb_user_id: item.fb_user_id || item.fb_profile_user_id || '',
            fb_profile_user_id: item.fb_profile_user_id || item.fb_user_id || ''
          }
        }
      : item;

    const result = await callN8nPublishWebhook(n8nItem) as Record<string, unknown>;

    if (result?.ok === false) {
      const error = String(result.error || result.message || 'n8n returned failed status');
      await markPublishFailed(item, error).catch(() => null);
      return NextResponse.json({ ok: false, error, n8n: result }, { status: 502 });
    }

    await markPublishDone(item, result).catch(() => null);
    return NextResponse.json({ ok: true, post_id: item.post_id, n8n: result });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await markPublishFailed(item, message).catch(() => null);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}