import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';

const DOC_ID_CACHE_FILE = '/tmp/fb-composer-doc-id.json';
const DOC_ID_CACHE_TTL = 12 * 60 * 60 * 1000;
const SESSION_CACHE_FILE = '/tmp/fb-session-cache.json';
const SESSION_CACHE_TTL = 7 * 24 * 60 * 60 * 1000;

interface DocIdCache { doc_id: string; ts: number; source: string; }

export interface FbSessionData {
  cookie: string;
  fb_dtsg: string;
  lsd: string;
  jazoest: string;
  userId: string;
  userAgent?: string;
  fb_doc_id?: string;
  ts: number;
}

export function saveSessionCache(data: Omit<FbSessionData, 'ts'>) {
  try {
    const entry: FbSessionData = { ...data, ts: Date.now() };
    fs.writeFileSync(SESSION_CACHE_FILE, JSON.stringify(entry));
    console.log('[fb-session] Saved session cache for user ' + data.userId);
  } catch {}
}

export function readSessionCache(userId?: string): FbSessionData | null {
  try {
    const entry: FbSessionData = JSON.parse(fs.readFileSync(SESSION_CACHE_FILE, 'utf-8'));
    if (Date.now() - entry.ts > SESSION_CACHE_TTL) return null;
    if (userId && entry.userId !== userId) return null;
    console.log('[fb-session] Cache hit for user ' + entry.userId);
    return entry;
  } catch {}
  return null;
}

function readDocIdCache(): string | null {
  try {
    const entry: DocIdCache = JSON.parse(fs.readFileSync(DOC_ID_CACHE_FILE, 'utf-8'));
    if (Date.now() - entry.ts < DOC_ID_CACHE_TTL) {
      console.log('[fb-discover] Cache hit: doc_id=' + entry.doc_id);
      return entry.doc_id;
    }
  } catch {}
  return null;
}

function writeDocIdCache(docId: string, source: string) {
  try { fs.writeFileSync(DOC_ID_CACHE_FILE, JSON.stringify({ doc_id: docId, ts: Date.now(), source })); } catch {}
}

export function invalidateDocIdCache() {
  try { fs.unlinkSync(DOC_ID_CACHE_FILE); console.log('[fb-discover] Cache invalidated'); } catch {}
}

export type ExtractSessionResult = {
  ok: boolean;
  fb_dtsg?: string;
  lsd?: string;
  jazoest?: string;
  userId?: string;
  error?: string;
  session_expired?: boolean;
};

export async function extractSessionTokens(cookie: string, userAgent?: string): Promise<ExtractSessionResult> {
  if (!cookie || !cookie.includes('c_user')) {
    return { ok: false, error: 'Cookie missing c_user — not a valid session cookie' };
  }

  try {
    console.log('[fb-session] Fetching facebook.com to extract session tokens...');
    const res = await fetch('https://www.facebook.com/', {
      headers: {
        'Cookie': cookie,
        'User-Agent': userAgent || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
      },
      redirect: 'follow',
    });

    const html = await res.text();

    if (html.length < 5000 && html.includes('<title>Error</title>')) {
      return { ok: false, session_expired: true, error: 'Session expired — Facebook returned error page' };
    }

    if (html.includes('/login') && html.includes('name="email"') && html.includes('name="pass"')) {
      return { ok: false, session_expired: true, error: 'Session expired — Facebook redirected to login' };
    }

    if (html.includes('comet_loggedout') || (html.length < 5000 && !html.includes('c_user'))) {
      return { ok: false, session_expired: true, error: 'Session expired — page shows logged-out state' };
    }

    let fb_dtsg = '';
    let lsd = '';
    let jazoest = '';

    const dtsgMatch = html.match(/"DTSGInitialData",\[\],\{"token":"([^"]+)"\}/)
      || html.match(/"DTSGInitData",\[\],\{"token":"([^"]+)"/)
      || html.match(/name="fb_dtsg" value="([^"]+)"/)
      || html.match(/"dtsg":\{"token":"([^"]+)"/)
      || html.match(/"token":"([A-Za-z0-9_:-]{30,})".*?"DTSGInitialData"/);
    if (dtsgMatch) fb_dtsg = dtsgMatch[1];

    const lsdMatch = html.match(/"LSD",\[\],\{"token":"([^"]+)"\}/)
      || html.match(/"LSD"[^}]*?"token":"([^"]+)"/)
      || html.match(/name="lsd" value="([^"]+)"/);
    if (lsdMatch) lsd = lsdMatch[1];

    const jazoestMatch = html.match(/name="jazoest" value="([^"]+)"/)
      || html.match(/"jazoest":"(\d+)"/);
    if (jazoestMatch) jazoest = jazoestMatch[1];

    const userIdMatch = cookie.match(/c_user=(\d+)/);
    const userId = userIdMatch ? userIdMatch[1] : '';

    if (!fb_dtsg) {
      console.log('[fb-session] Could not find fb_dtsg in response (' + html.length + ' bytes)');
      return { ok: false, error: 'Could not extract fb_dtsg from Facebook response' };
    }

    console.log('[fb-session] Extracted: fb_dtsg=YES lsd=' + (lsd ? 'YES' : 'NO') + ' jazoest=' + (jazoest ? 'YES' : 'NO'));

    saveSessionCache({ cookie, fb_dtsg, lsd, jazoest, userId, userAgent });

    return { ok: true, fb_dtsg, lsd, jazoest, userId };
  } catch (err) {
    return { ok: false, error: 'Fetch failed: ' + (err instanceof Error ? err.message : String(err)) };
  }
}

function runDiscoverScript(cookie: string, userId: string, userAgent: string): Promise<{ ok: boolean; doc_id?: string; error?: string; session_expired?: boolean }> {
  const scriptPath = path.resolve(process.cwd(), 'scripts/discover-fb-doc-id.js');
  if (!fs.existsSync(scriptPath)) {
    return Promise.resolve({ ok: false, error: 'discover-fb-doc-id.js not found at ' + scriptPath });
  }
  return new Promise((resolve) => {
    const child = execFile('node', [scriptPath], { timeout: 90000, maxBuffer: 5 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (stderr) console.log('[fb-discover-script] ' + stderr.trim().substring(0, 500));
      if (err && !stdout) { resolve({ ok: false, error: err.message }); return; }
      try {
        const lines = stdout.trim().split('\n').filter(l => l.startsWith('{'));
        resolve(JSON.parse(lines[lines.length - 1]));
      } catch { resolve({ ok: false, error: 'Parse error: ' + stdout.slice(0, 200) }); }
    });
    child.stdin?.write(JSON.stringify({ cookie, userId, userAgent }));
    child.stdin?.end();
  });
}

export type DiscoverDocIdResult = {
  ok: boolean;
  doc_id?: string;
  error?: string;
  session_expired?: boolean;
};

export async function discoverDocId(cookie: string, userId: string, userAgent?: string, skipCache = false): Promise<DiscoverDocIdResult> {
  if (!skipCache) {
    const cached = readDocIdCache();
    if (cached) return { ok: true, doc_id: cached };
  }
  console.log('[fb-discover] Launching headless browser to find doc_id...');
  const result = await runDiscoverScript(cookie, userId, userAgent || '');
  if (result.ok && result.doc_id) {
    writeDocIdCache(result.doc_id, 'browser');
    return { ok: true, doc_id: result.doc_id };
  }
  if (result.session_expired) {
    return { ok: false, session_expired: true, error: result.error || 'Session expired' };
  }
  return { ok: false, error: result.error || 'Could not discover doc_id' };
}

const DEFAULT_DOC_ID = '27869011312685162';

export type ProfilePublishResult = {
  ok: boolean;
  post_id?: string;
  story_url?: string;
  error?: string;
  session_expired?: boolean;
};

export async function publishToFacebookProfileGraphQL(opts: {
  cookie: string;
  fb_dtsg: string;
  lsd: string;
  jazoest: string;
  userId: string;
  message: string;
  mediaUrl?: string;
  mediaType?: string;
  mediaUrls?: string[];
  docId?: string;
  userAgent?: string;
}): Promise<ProfilePublishResult> {
  const { cookie, fb_dtsg, lsd, jazoest, userId, message, docId, userAgent } = opts;

  if (!cookie || !fb_dtsg || !userId) {
    return { ok: false, error: 'Missing required fields: cookie, fb_dtsg, userId' };
  }

  const idempotenceToken = crypto.randomUUID();
  const sessionId = crypto.randomUUID();

  const attachments: unknown[] = [];

  if (opts.mediaUrl && opts.mediaType === 'photo') {
    const uploadResult = await uploadPhotoToFacebook(cookie, fb_dtsg, lsd, jazoest, userId, opts.mediaUrl, userAgent);
    if (!uploadResult.ok) return { ok: false, error: 'Photo upload failed: ' + uploadResult.error };
    attachments.push({ photo: { id: uploadResult.photoId } });
  }

  if (opts.mediaUrls && opts.mediaUrls.length > 0) {
    for (const url of opts.mediaUrls) {
      const uploadResult = await uploadPhotoToFacebook(cookie, fb_dtsg, lsd, jazoest, userId, url, userAgent);
      if (!uploadResult.ok) return { ok: false, error: 'Photo upload failed: ' + uploadResult.error };
      attachments.push({ photo: { id: uploadResult.photoId } });
    }
  }

  if (opts.mediaUrl && opts.mediaType === 'video') {
    return { ok: false, error: 'Video upload via GraphQL not yet implemented — use n8n workflow' };
  }

  const variables = JSON.stringify({
    input: {
      composer_entry_point: 'inline_composer',
      composer_source_surface: 'timeline',
      idempotence_token: idempotenceToken,
      source: 'WWW',
      attachments,
      audience: { privacy: { allow: [], base_state: 'EVERYONE', deny: [], tag_expansion_state: 'UNSPECIFIED' } },
      message: { text: message, ranges: [] },
      with_tags_ids: null,
      inline_activities: [],
      explicit_place_id: '0',
      text_format_preset_id: '0',
      logging: { composer_session_id: sessionId },
      tracking: [null],
      actor_id: userId,
      client_mutation_id: crypto.randomUUID(),
    },
    __relay_internal__pv__CometUFIShareActionMigrationrelayprovider: true,
    __relay_internal__pv__CometImmersivePhotoCanUserDisable3DMotionrelayprovider: false,
    __relay_internal__pv__IsWorkUserrelayprovider: false,
    __relay_internal__pv__IsMergQAPollsrelayprovider: false,
    __relay_internal__pv__StoriesArmadilloReplyEnabledrelayprovider: false,
    __relay_internal__pv__StoriesRingrelayprovider: false,
  });

  const body = new URLSearchParams({
    fb_dtsg, lsd, jazoest,
    __user: userId, __a: '1', __req: '1', __comet_req: '15',
    fb_api_caller_class: 'RelayModern',
    fb_api_req_friendly_name: 'ComposerStoryCreateMutation',
    doc_id: docId || DEFAULT_DOC_ID,
    variables,
    server_timestamps: 'true',
    av: userId,
  });

  try {
    console.log('[fb-profile-graphql] Posting text for user ' + userId + ' doc_id=' + (docId || DEFAULT_DOC_ID));

    const formBody = new URLSearchParams({
      fb_dtsg, lsd, jazoest,
      __user: userId, __a: '1', __req: '1', __comet_req: '15',
      fb_api_caller_class: 'RelayModern',
      fb_api_req_friendly_name: 'ComposerStoryCreateMutation',
      doc_id: docId || DEFAULT_DOC_ID,
      variables,
      server_timestamps: 'true',
      av: userId,
    }).toString();

    const bodyFile = '/tmp/fb-graphql-body-' + Date.now() + '.txt';
    fs.writeFileSync(bodyFile, formBody);

    const ua = userAgent || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36';
    const { execSync } = require('child_process') as typeof import('child_process');
    const text = execSync(
      `curl -s --compressed -X POST "https://www.facebook.com/api/graphql/" ` +
      `-H "Cookie: ${cookie.replace(/"/g, '\\"')}" ` +
      `-H "User-Agent: ${ua}" ` +
      `-H "Content-Type: application/x-www-form-urlencoded" ` +
      `-H "Accept: */*" ` +
      `-H "Origin: https://www.facebook.com" ` +
      `-H "Referer: https://www.facebook.com/profile.php?id=${userId}" ` +
      `-H "Sec-Fetch-Dest: empty" ` +
      `-H "Sec-Fetch-Mode: cors" ` +
      `-H "Sec-Fetch-Site: same-origin" ` +
      `-H "X-FB-LSD: ${lsd}" ` +
      `-H "X-FB-Friendly-Name: ComposerStoryCreateMutation" ` +
      `-d @${bodyFile}`,
      { timeout: 25000, maxBuffer: 10 * 1024 * 1024 }
    ).toString();

    try { fs.unlinkSync(bodyFile); } catch {}

    if (!text || text.length === 0) {
      return { ok: false, error: 'Empty response from Facebook GraphQL API' };
    }

    if (text.includes('"login"') || text.includes('LoginFormContainer')) {
      return { ok: false, session_expired: true, error: 'Session expired during GraphQL post' };
    }

    let data: Record<string, unknown>;
    try {
      data = JSON.parse(text.split('\n')[0]);
    } catch {
      return { ok: false, error: 'Invalid JSON response: ' + text.substring(0, 200) };
    }

    const storyCreate = (data as any)?.data?.story_create;
    if (!storyCreate) {
      const errors = (data as any)?.errors;
      if (errors && Array.isArray(errors)) {
        const msg = errors.map((e: any) => e.message || e.description || JSON.stringify(e)).join('; ');
        return { ok: false, error: 'GraphQL error: ' + msg };
      }
      return { ok: false, error: 'No story_create in response: ' + JSON.stringify(data).substring(0, 300) };
    }

    const postId = storyCreate.story?.id ? extractLegacyPostId(storyCreate) : null;
    const url = storyCreate.story?.url || '';

    console.log('[fb-profile-graphql] SUCCESS post_id=' + (postId || 'unknown') + ' url=' + url);

    return { ok: true, post_id: postId || storyCreate.post_id || '', story_url: url };
  } catch (err) {
    return { ok: false, error: 'GraphQL post failed: ' + (err instanceof Error ? err.message : String(err)) };
  }
}

function extractLegacyPostId(storyCreate: any): string {
  if (storyCreate.legacy_story_hideable_id) return storyCreate.legacy_story_hideable_id;
  if (storyCreate.post_id) return storyCreate.post_id;
  const id = storyCreate.story?.id || '';
  try {
    const decoded = Buffer.from(id, 'base64').toString('utf-8');
    const parts = decoded.split(':');
    return parts[parts.length - 1] || id;
  } catch { return id; }
}

async function uploadPhotoToFacebook(
  cookie: string, fb_dtsg: string, lsd: string, jazoest: string,
  userId: string, imageUrl: string, userAgent?: string
): Promise<{ ok: boolean; photoId?: string; error?: string }> {
  try {
    console.log('[fb-photo-upload] Downloading image: ' + imageUrl.substring(0, 100));
    const imgFile = '/tmp/fb-upload-' + Date.now() + '.jpg';
    const { execSync } = require('child_process') as typeof import('child_process');
    execSync(`curl -s -L -o ${imgFile} "${imageUrl}"`, { timeout: 30000 });

    if (!fs.existsSync(imgFile) || fs.statSync(imgFile).size === 0) {
      return { ok: false, error: 'Failed to download image from: ' + imageUrl.substring(0, 100) };
    }

    const ua = userAgent || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36';
    const uploadUrl = `https://www.facebook.com/ajax/react_composer/attachments/photo/upload?__user=${userId}&__a=1&av=${userId}&__comet_req=15`;

    const text = execSync(
      `curl -s --compressed -X POST "${uploadUrl}" ` +
      `-H "Cookie: ${cookie.replace(/"/g, '\\"')}" ` +
      `-H "User-Agent: ${ua}" ` +
      `-H "Origin: https://www.facebook.com" ` +
      `-H "Referer: https://www.facebook.com/profile.php?id=${userId}" ` +
      `-H "Sec-Fetch-Dest: empty" ` +
      `-H "Sec-Fetch-Mode: cors" ` +
      `-H "Sec-Fetch-Site: same-origin" ` +
      `-H "X-FB-LSD: ${lsd}" ` +
      `-F "fb_dtsg=${fb_dtsg}" ` +
      `-F "jazoest=${jazoest}" ` +
      `-F "lsd=${lsd}" ` +
      `-F "source=8" ` +
      `-F "profile_id=${userId}" ` +
      `-F "farr=@${imgFile};type=image/jpeg"`,
      { timeout: 30000, maxBuffer: 10 * 1024 * 1024 }
    ).toString();

    try { fs.unlinkSync(imgFile); } catch {}

    const cleanText = text.replace(/^for \(;;\);/, '');
    const json = JSON.parse(cleanText);
    const photoId = json?.payload?.photoID || json?.payload?.photo_id;

    if (!photoId) {
      console.log('[fb-photo-upload] Upload response: ' + text.substring(0, 500));
      return { ok: false, error: 'No photoId in upload response' };
    }

    console.log('[fb-photo-upload] Uploaded photoId=' + photoId);
    return { ok: true, photoId };
  } catch (err) {
    return { ok: false, error: 'Upload error: ' + (err instanceof Error ? err.message : String(err)) };
  }
}

export async function updateDocIdInSheet(
  docId: string, channelName: string, userId: string, webhookUrl: string, secret: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    console.log('[fb-discover] Updating Sheet: doc_id=' + docId + ' for ' + channelName);
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-n8n-secret': secret },
      body: JSON.stringify({
        channel_name: channelName, platform: 'facebook_profile',
        channel_id: userId, page_id: userId, fb_doc_id: docId,
        fb_session_status: 'active',
        fb_import_note: 'doc_id auto-discovered: ' + docId + ' at ' + new Date().toISOString(),
      }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return { ok: false, error: 'Sheet update failed: HTTP ' + res.status + ' ' + text.slice(0, 100) };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
