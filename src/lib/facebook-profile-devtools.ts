export type FacebookProfileImportResult = {
  ok: boolean; error?: string;
  cookie: string; fb_user_id: string; fb_dtsg: string; lsd: string; jazoest: string;
  fb_referer: string; fb_user_agent: string;
  fb_doc_id: string; fb_friendly_name: string; fb_variables_template: string;
  is_diagnostic: boolean; is_composer: boolean; import_note: string;
};

const DEFAULT_COMPOSER_DOC_ID = '27261115490222085';
const COMPOSER_NAMES = ['ComposerStoryCreateMutation','ComposerStoryCreate','useComposerStoryCreateMutation'];

function isComposerMutation(name: string): boolean {
  const lower = name.toLowerCase();
  return COMPOSER_NAMES.some(n => lower.includes(n.toLowerCase())) || (lower.includes('composer') && lower.includes('create'));
}

function extractCUser(cookie: string): string {
  const match = cookie.match(/c_user=(\d+)/);
  return match ? match[1] : '';
}

export function parseFacebookDevToolsJson(rawJson: Record<string, unknown>): FacebookProfileImportResult {
  const result: FacebookProfileImportResult = {
    ok: false, cookie: '', fb_user_id: '', fb_dtsg: '', lsd: '', jazoest: '',
    fb_referer: '', fb_user_agent: '', fb_doc_id: '', fb_friendly_name: '',
    fb_variables_template: '', is_diagnostic: false, is_composer: false, import_note: '',
  };

  try {
    let src = rawJson;
    if (src.http && typeof src.http === 'object' && !src.headers && !src.body) {
      src = src.http as Record<string, unknown>;
    }

    const headers = src.headers as Record<string, string> | undefined;
    const requestHeaders = src.requestHeaders as Record<string, string> | undefined;
    const allHeaders = { ...headers, ...requestHeaders };

    let cookieStr = String(allHeaders?.Cookie || allHeaders?.cookie || '').trim();
    if (!cookieStr && src.cookies && typeof src.cookies === 'object') {
      cookieStr = Object.entries(src.cookies as Record<string, string>).map(([k, v]) => k + '=' + v).join('; ');
    }
    if (!cookieStr) cookieStr = String(src.cookie || src.Cookie || rawJson.cookie || rawJson.Cookie || '').trim();
    result.cookie = cookieStr;

    result.fb_user_agent = String(allHeaders?.['User-Agent'] || allHeaders?.['user-agent'] || src.user_agent || src.fb_user_agent || '').trim();
    result.fb_referer = String(allHeaders?.Referer || allHeaders?.referer || src.referer || src.fb_referer || '').trim();

    let body: Record<string, unknown> = {};
    const srcBody = src.body as any;
    if (srcBody && typeof srcBody === 'object') {
      body = (srcBody.data && typeof srcBody.data === 'object') ? srcBody.data as Record<string, unknown> : srcBody as Record<string, unknown>;
    } else if (src.formData && typeof src.formData === 'object') { body = src.formData as Record<string, unknown>;
    } else if (src.postData && typeof src.postData === 'object') { body = src.postData as Record<string, unknown>;
    } else if (src.data && typeof src.data === 'object') { body = src.data as Record<string, unknown>;
    } else if (typeof srcBody === 'string') { body = parseUrlEncoded(srcBody);
    } else if (typeof src.postData === 'string') { body = parseUrlEncoded(src.postData as string);
    } else { body = src; }

    const val = (v: unknown): string => { if (Array.isArray(v)) return String(v[0] || '').trim(); return String(v || '').trim(); };

    result.fb_dtsg = val(body.fb_dtsg) || val(rawJson.fb_dtsg);
    result.lsd = val(body.lsd) || val(rawJson.lsd);
    result.jazoest = val(body.jazoest) || val(rawJson.jazoest);
    const userId = val(body.__user) || val(body.av) || val(body.user) || val(rawJson.__user) || val(rawJson.fb_user_id);
    result.fb_user_id = userId || extractCUser(result.cookie);
    result.fb_doc_id = val(body.doc_id) || val(rawJson.doc_id) || val(rawJson.fb_doc_id);
    result.fb_friendly_name = val(body.fb_api_req_friendly_name) || val(rawJson.fb_api_req_friendly_name) || val(rawJson.fb_friendly_name);

    let variablesRaw = body.variables || rawJson.variables || rawJson.fb_variables || '';
    if (Array.isArray(variablesRaw)) variablesRaw = variablesRaw[0] || '';
    if (typeof variablesRaw === 'string') { result.fb_variables_template = variablesRaw; }
    else if (typeof variablesRaw === 'object' && variablesRaw !== null) { result.fb_variables_template = JSON.stringify(variablesRaw); }

    result.is_composer = isComposerMutation(result.fb_friendly_name);
    result.is_diagnostic = !result.is_composer && result.fb_friendly_name.length > 0;

    const issues: string[] = [];
    if (!result.cookie) issues.push('Missing cookie');
    if (!result.fb_user_id) issues.push('Missing fb_user_id');
    if (!result.fb_dtsg) issues.push('Missing fb_dtsg');
    if (issues.length > 0) { result.ok = false; result.error = issues.join('; '); result.import_note = 'Parse incomplete: ' + issues.join(', '); return result; }

    result.ok = true;
    if (!result.fb_doc_id) result.fb_doc_id = DEFAULT_COMPOSER_DOC_ID;
    if (result.is_composer) {
      result.import_note = 'Composer mutation detected (' + result.fb_friendly_name + '). Session + template updated.';
    } else {
      result.import_note = 'Session extracted from ' + (result.fb_friendly_name || 'request') + '. Auto-assigned default doc_id. Ready to publish.';
      result.is_diagnostic = true;
    }
    return result;
  } catch (err) { result.ok = false; result.error = err instanceof Error ? err.message : String(err); result.import_note = 'Parse error: ' + result.error; return result; }
}

export function parseCurlCommand(curlText: string): Record<string, unknown> {
  const result: Record<string, unknown> = {}; const headers: Record<string, string> = {};
  const cleaned = curlText.replace(/\\\r?\n/g, ' ').replace(/\r?\n/g, ' ').trim();
  const urlMatch = cleaned.match(/curl\s+['"]?(https?:\/\/[^\s'"]+)['"]?/i);
  if (urlMatch) result.url = urlMatch[1];
  const headerRegex = /-H\s+['"](.*?)['"](?:\s|$)/g; let hMatch;
  while ((hMatch = headerRegex.exec(cleaned)) !== null) { const ci = hMatch[1].indexOf(':'); if (ci > 0) headers[hMatch[1].slice(0, ci).trim()] = hMatch[1].slice(ci + 1).trim(); }
  result.headers = headers;
  const bodyPatterns = [/--data-raw\s+\$'((?:[^'\\]|\\.)*)'/,/--data-raw\s+'((?:[^'\\]|\\.)*)'/,/--data-raw\s+"((?:[^"\\]|\\.)*)"/,/--data\s+'((?:[^'\\]|\\.)*)'/,/-d\s+'((?:[^'\\]|\\.)*)'/];
  for (const p of bodyPatterns) { const m = cleaned.match(p); if (m) { result.body = m[1]; break; } }
  if (typeof result.body === 'string' && (result.body as string).includes('=') && !(result.body as string).startsWith('{')) { result.formData = parseUrlEncoded(result.body as string); }
  return result;
}

export function parseAnyInput(input: string | Record<string, unknown>): FacebookProfileImportResult {
  if (typeof input === 'object' && input !== null) return parseFacebookDevToolsJson(input);
  const text = String(input).trim();
  if (text.toLowerCase().startsWith('curl ') || text.includes("curl '")) { return parseFacebookDevToolsJson(parseCurlCommand(text)); }
  try { return parseFacebookDevToolsJson(JSON.parse(text)); } catch {}
  if (text.includes('fb_dtsg=') || text.includes('lsd=')) { return parseFacebookDevToolsJson(parseUrlEncoded(text)); }
  return { ok: false, error: 'Cannot detect input format.', cookie: '', fb_user_id: '', fb_dtsg: '', lsd: '', jazoest: '', fb_referer: '', fb_user_agent: '', fb_doc_id: '', fb_friendly_name: '', fb_variables_template: '', is_diagnostic: false, is_composer: false, import_note: 'Unrecognized format' };
}

function parseUrlEncoded(str: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const pair of str.split('&')) { const idx = pair.indexOf('='); if (idx === -1) continue; result[decodeURIComponent(pair.slice(0, idx))] = decodeURIComponent(pair.slice(idx + 1)); }
  return result;
}

export function buildSheetUpdateFields(parsed: FacebookProfileImportResult, channelName?: string): Record<string, string> {
  const now = new Date().toISOString();
  const fields: Record<string, string> = {
    'Cookie': parsed.cookie, 'fb_user_id': parsed.fb_user_id, 'fb_dtsg': parsed.fb_dtsg,
    'lsd': parsed.lsd, 'jazoest': parsed.jazoest, 'fb_referer': parsed.fb_referer,
    'fb_user_agent': parsed.fb_user_agent, 'fb_last_import_at': now,
    'fb_session_status': parsed.ok ? 'active' : 'error', 'fb_import_note': parsed.import_note,
    'fb_doc_id': parsed.fb_doc_id || DEFAULT_COMPOSER_DOC_ID,
    'fb_friendly_name': parsed.is_composer ? parsed.fb_friendly_name : 'ComposerStoryCreateMutation',
    'Platform': 'facebook_profile', 'ID': parsed.fb_user_id,
  };
  if (parsed.is_composer) fields['fb_variables_template'] = parsed.fb_variables_template;
  if (channelName) fields['Name'] = channelName;
  return fields;
}
