#!/bin/bash
# ===== DEPLOY V61 - Facebook Profile with Media Support =====
# Run this on VPS: bash deploy-v61.sh
set -e
cd /var/www/ai-content-app

echo "=== [1/5] Backing up current files ==="
mkdir -p /var/www/backups/v61-$(date +%Y%m%d-%H%M%S)
cp src/lib/profile-validation.ts /var/www/backups/v61-$(date +%Y%m%d-%H%M%S)/ 2>/dev/null || true
cp src/lib/publish-automation.ts /var/www/backups/v61-$(date +%Y%m%d-%H%M%S)/ 2>/dev/null || true

echo "=== [2/5] Updating profile-validation.ts (disable 3-day requirement) ==="
cat > src/lib/profile-validation.ts << 'PROFILE_EOF'
/**
 * Profile validation — temporarily disabled for testing
 */

export function shouldRequireProfileUpdate(firstSeenAt?: string | null, profileCompletedAt?: string | null) {
  // TODO: Tam tat de test app — bat lai khi production
  return false;
}

export function getProfileCompletionDeadline(firstSeenAt?: string | null) {
  if (!firstSeenAt) return null;
  const deadline = new Date(firstSeenAt);
  deadline.setDate(deadline.getDate() + 3);
  return deadline;
}

export function getDaysRemaining(firstSeenAt?: string | null) {
  const deadline = getProfileCompletionDeadline(firstSeenAt);
  if (!deadline) return null;
  const now = new Date();
  const diff = deadline.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}
PROFILE_EOF

echo "=== [3/5] Updating facebook-profile-devtools.ts ==="
mkdir -p src/lib
cat > src/lib/facebook-profile-devtools.ts << 'DEVTOOLS_EOF'
/**
 * Facebook Profile DevTools JSON Parser
 *
 * Parses intercepted Facebook GraphQL request (from browser DevTools)
 * and extracts session credentials + posting template fields.
 *
 * Two types of JSON:
 * 1. Diagnostic (e.g. FBScreenTimeLogger_syncMutation) -> only session fields
 * 2. Composer (e.g. ComposerStoryCreateMutation) -> session + template fields
 */

export type FacebookProfileImportResult = {
  ok: boolean;
  error?: string;
  cookie: string;
  fb_user_id: string;
  fb_dtsg: string;
  lsd: string;
  jazoest: string;
  fb_referer: string;
  fb_user_agent: string;
  fb_doc_id: string;
  fb_friendly_name: string;
  fb_variables_template: string;
  is_diagnostic: boolean;
  is_composer: boolean;
  import_note: string;
};

const COMPOSER_NAMES = [
  'ComposerStoryCreateMutation',
  'ComposerStoryCreate',
  'useComposerStoryCreateMutation',
];

function isComposerMutation(name: string): boolean {
  const lower = name.toLowerCase();
  return COMPOSER_NAMES.some(n => lower.includes(n.toLowerCase())) ||
    lower.includes('composer') && lower.includes('create');
}

function extractCUser(cookie: string): string {
  const match = cookie.match(/c_user=(\d+)/);
  return match ? match[1] : '';
}

function parseUrlEncoded(str: string): Record<string, string> {
  const result: Record<string, string> = {};
  const pairs = str.split('&');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = decodeURIComponent(pair.slice(0, idx));
    const value = decodeURIComponent(pair.slice(idx + 1));
    result[key] = value;
  }
  return result;
}

export function parseFacebookDevToolsJson(
  rawJson: Record<string, unknown>
): FacebookProfileImportResult {
  const result: FacebookProfileImportResult = {
    ok: false,
    cookie: '', fb_user_id: '', fb_dtsg: '', lsd: '', jazoest: '',
    fb_referer: '', fb_user_agent: '', fb_doc_id: '',
    fb_friendly_name: '', fb_variables_template: '',
    is_diagnostic: false, is_composer: false, import_note: '',
  };

  try {
    const headers = rawJson.headers as Record<string, string> | undefined;
    const requestHeaders = rawJson.requestHeaders as Record<string, string> | undefined;
    const allHeaders = { ...headers, ...requestHeaders };

    result.cookie = String(
      allHeaders?.Cookie || allHeaders?.cookie ||
      rawJson.cookie || rawJson.Cookie || ''
    ).trim();

    result.fb_user_agent = String(
      allHeaders?.['User-Agent'] || allHeaders?.['user-agent'] ||
      rawJson.user_agent || rawJson.fb_user_agent || ''
    ).trim();

    result.fb_referer = String(
      allHeaders?.Referer || allHeaders?.referer ||
      rawJson.referer || rawJson.fb_referer || ''
    ).trim();

    let body: Record<string, unknown> = {};
    if (rawJson.body && typeof rawJson.body === 'object') {
      body = rawJson.body as Record<string, unknown>;
    } else if (rawJson.formData && typeof rawJson.formData === 'object') {
      body = rawJson.formData as Record<string, unknown>;
    } else if (rawJson.postData && typeof rawJson.postData === 'object') {
      body = rawJson.postData as Record<string, unknown>;
    } else if (rawJson.data && typeof rawJson.data === 'object') {
      body = rawJson.data as Record<string, unknown>;
    } else if (typeof rawJson.body === 'string') {
      body = parseUrlEncoded(rawJson.body as string);
    } else if (typeof rawJson.postData === 'string') {
      body = parseUrlEncoded(rawJson.postData as string);
    } else {
      body = rawJson;
    }

    result.fb_dtsg = String(body.fb_dtsg || rawJson.fb_dtsg || '').trim();
    result.lsd = String(body.lsd || rawJson.lsd || '').trim();
    result.jazoest = String(body.jazoest || rawJson.jazoest || '').trim();

    const userId = String(body.__user || body.user || rawJson.__user || rawJson.fb_user_id || '').trim();
    result.fb_user_id = userId || extractCUser(result.cookie);

    result.fb_doc_id = String(body.doc_id || rawJson.doc_id || rawJson.fb_doc_id || '').trim();
    result.fb_friendly_name = String(
      body.fb_api_req_friendly_name || rawJson.fb_api_req_friendly_name ||
      rawJson.fb_friendly_name || ''
    ).trim();

    let variablesRaw = body.variables || rawJson.variables || rawJson.fb_variables || '';
    if (typeof variablesRaw === 'string') {
      result.fb_variables_template = variablesRaw;
    } else if (typeof variablesRaw === 'object' && variablesRaw !== null) {
      result.fb_variables_template = JSON.stringify(variablesRaw);
    }

    result.is_composer = isComposerMutation(result.fb_friendly_name);
    result.is_diagnostic = !result.is_composer && result.fb_friendly_name.length > 0;

    const issues: string[] = [];
    if (!result.cookie) issues.push('Missing cookie');
    if (!result.fb_user_id) issues.push('Missing fb_user_id');
    if (!result.fb_dtsg) issues.push('Missing fb_dtsg');

    if (issues.length > 0) {
      result.ok = false;
      result.error = issues.join('; ');
      result.import_note = 'Parse incomplete: ' + issues.join(', ');
      return result;
    }

    result.ok = true;
    if (result.is_composer) {
      result.import_note = 'Composer mutation (' + result.fb_friendly_name + '). Session + template updated.';
    } else if (result.is_diagnostic) {
      result.import_note = 'Diagnostic mutation (' + result.fb_friendly_name + '). Only session fields updated.';
    } else {
      result.import_note = 'Unknown mutation type. Session fields updated.';
      result.is_diagnostic = true;
    }

    return result;
  } catch (err) {
    result.ok = false;
    result.error = err instanceof Error ? err.message : String(err);
    result.import_note = 'Parse error: ' + result.error;
    return result;
  }
}

export function parseCurlCommand(curlText: string): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  const headers: Record<string, string> = {};

  const cleaned = curlText
    .replace(/\\\r?\n/g, ' ')
    .replace(/\r?\n/g, ' ')
    .trim();

  const urlMatch = cleaned.match(/curl\s+['"]?(https?:\/\/[^\s'"]+)['"]?/i) ||
    cleaned.match(/curl\s+(?:-[^\s]+\s+)*['"]?(https?:\/\/[^\s'"]+)['"]?/i);
  if (urlMatch) result.url = urlMatch[1];

  const headerRegex = /-H\s+['"](.*?)['"](?:\s|$)/g;
  let hMatch;
  while ((hMatch = headerRegex.exec(cleaned)) !== null) {
    const headerLine = hMatch[1];
    const colonIdx = headerLine.indexOf(':');
    if (colonIdx > 0) {
      headers[headerLine.slice(0, colonIdx).trim()] = headerLine.slice(colonIdx + 1).trim();
    }
  }
  result.headers = headers;

  const bodyPatterns = [
    /--data-raw\s+\$'((?:[^'\\]|\\.)*)'/,
    /--data-raw\s+'((?:[^'\\]|\\.)*)'/,
    /--data-raw\s+"((?:[^"\\]|\\.)*)"/,
    /--data\s+\$'((?:[^'\\]|\\.)*)'/,
    /--data\s+'((?:[^'\\]|\\.)*)'/,
    /--data\s+"((?:[^"\\]|\\.)*)"/,
    /-d\s+\$'((?:[^'\\]|\\.)*)'/,
    /-d\s+'((?:[^'\\]|\\.)*)'/,
    /-d\s+"((?:[^"\\]|\\.)*)"/,
  ];

  for (const pattern of bodyPatterns) {
    const bodyMatch = cleaned.match(pattern);
    if (bodyMatch) {
      result.body = bodyMatch[1];
      break;
    }
  }

  if (typeof result.body === 'string') {
    const bodyStr = result.body as string;
    if (bodyStr.includes('=') && !bodyStr.startsWith('{')) {
      result.formData = parseUrlEncoded(bodyStr);
    }
  }

  return result;
}

export function parseAnyInput(input: string | Record<string, unknown>): FacebookProfileImportResult {
  if (typeof input === 'object' && input !== null) {
    return parseFacebookDevToolsJson(input);
  }

  const text = String(input).trim();

  if (text.toLowerCase().startsWith('curl ') || text.includes("curl '") || text.includes('curl "')) {
    const parsed = parseCurlCommand(text);
    return parseFacebookDevToolsJson(parsed);
  }

  try {
    const jsonObj = JSON.parse(text);
    return parseFacebookDevToolsJson(jsonObj);
  } catch {
    // Not JSON
  }

  if (text.includes('fb_dtsg=') || text.includes('lsd=')) {
    const parsed = parseUrlEncoded(text);
    return parseFacebookDevToolsJson(parsed);
  }

  return {
    ok: false,
    error: 'Cannot detect input format. Supports: cURL command, JSON object, URL-encoded string.',
    cookie: '', fb_user_id: '', fb_dtsg: '', lsd: '', jazoest: '',
    fb_referer: '', fb_user_agent: '', fb_doc_id: '',
    fb_friendly_name: '', fb_variables_template: '',
    is_diagnostic: false, is_composer: false,
    import_note: 'Unrecognized format',
  };
}

export function buildSheetUpdateFields(
  parsed: FacebookProfileImportResult,
  channelName?: string
): Record<string, string> {
  const now = new Date().toISOString();
  const fields: Record<string, string> = {
    'Cookie': parsed.cookie,
    'fb_user_id': parsed.fb_user_id,
    'fb_dtsg': parsed.fb_dtsg,
    'lsd': parsed.lsd,
    'jazoest': parsed.jazoest,
    'fb_referer': parsed.fb_referer,
    'fb_user_agent': parsed.fb_user_agent,
    'fb_last_import_at': now,
    'fb_session_status': parsed.ok ? 'active' : 'error',
    'fb_import_note': parsed.import_note,
  };

  if (parsed.is_composer) {
    fields['fb_doc_id'] = parsed.fb_doc_id;
    fields['fb_friendly_name'] = parsed.fb_friendly_name;
    fields['fb_variables_template'] = parsed.fb_variables_template;
  }

  fields['Platform'] = 'facebook_profile';
  fields['ID'] = parsed.fb_user_id;
  if (channelName) fields['Name'] = channelName;

  return fields;
}
DEVTOOLS_EOF

echo "=== [4/5] Updating facebook-profile-import route ==="
mkdir -p src/app/api/channel-settings/facebook-profile-import
cat > src/app/api/channel-settings/facebook-profile-import/route.ts << 'ROUTE_EOF'
import { NextResponse } from "next/server";
import {
  parseFacebookDevToolsJson,
  parseAnyInput,
  buildSheetUpdateFields,
} from "@/lib/facebook-profile-devtools";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function maskCookie(cookie: string) {
  if (!cookie) return "";
  if (cookie.length <= 30) return "********";
  return `${cookie.slice(0, 15)}...${cookie.slice(-10)}`;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit & { timeoutMs?: number } = {}
): Promise<{ ok: boolean; text: string; json: any }> {
  const { timeoutMs = 12000, ...fetchOpts } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...fetchOpts, signal: controller.signal, cache: "no-store", redirect: "follow" });
    clearTimeout(timer);
    const text = await res.text();
    let json: any = null;
    try { json = JSON.parse(text); } catch { json = null; }
    return { ok: res.ok, text, json };
  } catch (err) {
    clearTimeout(timer);
    return { ok: false, text: err instanceof Error ? err.message : "fetch error", json: null };
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body) return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });

    const channelName = String(body.channel_name || body.channelName || "FB Ca nhan").trim();
    const curlText = body.curl_text || body.curlText || body.raw_text || body.rawText || '';
    let parsed;

    if (typeof curlText === 'string' && curlText.trim()) {
      parsed = parseAnyInput(curlText);
    } else {
      const rawJson = (body.raw_json || body.rawJson || body) as Record<string, unknown>;
      parsed = parseFacebookDevToolsJson(rawJson);
    }

    if (!parsed.ok) {
      return NextResponse.json({
        ok: false, error: parsed.error || "Cannot parse DevTools JSON",
        import_note: parsed.import_note,
        parsed: {
          fb_user_id: parsed.fb_user_id || "", fb_friendly_name: parsed.fb_friendly_name || "",
          is_diagnostic: parsed.is_diagnostic, is_composer: parsed.is_composer,
          has_cookie: Boolean(parsed.cookie), has_fb_dtsg: Boolean(parsed.fb_dtsg),
        },
      }, { status: 400 });
    }

    const sheetFields = buildSheetUpdateFields(parsed, channelName);
    const webhookUrl = process.env.N8N_CHANNEL_UPSERT_WEBHOOK_URL || "https://hoctoanchuong1.io.vn/webhook/app-channel-upsert";
    const n8nSecret = process.env.N8N_WEBHOOK_SECRET || "dev-n8n-secret-123456";

    const upsertPayload = {
      channel_name: channelName, platform: "facebook_profile",
      channel_id: parsed.fb_user_id, page_id: parsed.fb_user_id,
      cookie: parsed.cookie, active: "TRUE",
      fb_user_id: parsed.fb_user_id, fb_dtsg: parsed.fb_dtsg,
      lsd: parsed.lsd, jazoest: parsed.jazoest,
      fb_doc_id: parsed.fb_doc_id, fb_friendly_name: parsed.fb_friendly_name,
      fb_variables_template: parsed.fb_variables_template,
      fb_referer: parsed.fb_referer, fb_user_agent: parsed.fb_user_agent,
      fb_last_import_at: new Date().toISOString(),
      fb_session_status: "active", fb_import_note: parsed.import_note,
    };

    let syncResult: { ok: boolean; detail?: string } = { ok: false };
    const r = await fetchWithTimeout(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-n8n-secret": n8nSecret },
      body: JSON.stringify(upsertPayload), timeoutMs: 10000,
    });
    syncResult = { ok: r.ok, detail: r.text?.slice(0, 200) };

    return NextResponse.json({
      ok: true,
      message: parsed.is_composer
        ? `Composer mutation imported. Session + template updated for ${channelName}.`
        : `Diagnostic mutation imported. Session fields updated for ${channelName}.`,
      parsed: {
        fb_user_id: parsed.fb_user_id, fb_friendly_name: parsed.fb_friendly_name,
        fb_doc_id: parsed.fb_doc_id || "(not in this JSON)",
        is_diagnostic: parsed.is_diagnostic, is_composer: parsed.is_composer,
        has_cookie: Boolean(parsed.cookie), cookie_masked: maskCookie(parsed.cookie),
        has_fb_dtsg: Boolean(parsed.fb_dtsg), has_lsd: Boolean(parsed.lsd),
        has_jazoest: Boolean(parsed.jazoest), has_variables: Boolean(parsed.fb_variables_template),
        import_note: parsed.import_note,
      },
      sheet_sync: syncResult, channel_name: channelName,
    });
  } catch (error) {
    console.error("[facebook-profile-import] POST error:", error);
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Import failed" }, { status: 500 });
  }
}
ROUTE_EOF

echo "=== [5/5] Building and restarting ==="
npm run build 2>&1 | tail -20
pm2 restart ai-content-app
echo ""
echo "=== DEPLOY COMPLETE ==="
echo "V61 workflow JSON saved to: /var/www/ai-content-app/workflows/n8n/ai-content-auto-publish-v61.json"
echo "Next: Import V61 workflow into n8n at https://hoctoanchuong1.io.vn"
echo ""
pm2 status ai-content-app
