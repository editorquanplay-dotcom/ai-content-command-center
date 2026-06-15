import { NextRequest, NextResponse } from "next/server";
import { google } from "googleapis";
import { extractSessionTokens, saveSessionCache } from "@/lib/facebook-profile-publish";

export const dynamic = "force-dynamic";

const SPREADSHEET_ID =
  process.env.CHANNEL_SETTINGS_SPREADSHEET_ID ||
  process.env.GOOGLE_SHEET_ID ||
  process.env.CONTENT_STUDIO_SPREADSHEET_ID ||
  "12X7PWEpE6ktR7K51xxd3a8AV6qv26sVAgEebJmKx4sw";

const CHANNEL_SHEET_NAME =
  process.env.CHANNEL_SETTINGS_SHEET_NAME ||
  "Quản lý Page";

const CHANNEL_SHEET_GID = Number(
  process.env.CHANNEL_SETTINGS_SHEET_GID ||
  process.env.CHANNEL_SHEET_GID ||
  "457301490"
);

const REQUIRED_HEADERS = [
  "page",
  "channel_name",
  "nền tảng",
  "active",
  "id",
  "cookie",
  "fb_user_id",
  "fb_dtsg",
  "lsd",
  "jazoest",
  "fb_doc_id",
  "fb_friendly_name",
  "fb_variables",
  "fb_user_agent",
  "fb_referer",
  "fb_last_import_at",
  "fb_session_status",
  "fb_import_note",
  "raw_curl",
  "curl_json",
  "fb_variables_template",
];

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

function getPrivateKey() {
  return (
    process.env.GOOGLE_PRIVATE_KEY ||
    process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY ||
    process.env.GOOGLE_SHEETS_PRIVATE_KEY ||
    ""
  ).replace(/\\n/g, "\n");
}

function getClientEmail() {
  return (
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL ||
    process.env.GOOGLE_CLIENT_EMAIL ||
    process.env.GOOGLE_SHEETS_CLIENT_EMAIL ||
    ""
  );
}

async function getSheetsClient() {
  const email = getClientEmail();
  const key = getPrivateKey();

  if (!email || !key) {
    throw new Error("Missing Google service account env");
  }

  const auth = new google.auth.JWT({
    email,
    key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"]
  });

  return google.sheets({ version: "v4", auth });
}

function norm(v: unknown) {
  return String(v || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function mask(v: unknown, keep = 8) {
  const s = String(v || "");
  if (!s) return "";
  if (s.length <= keep * 2) return "***MASKED***";
  return `${s.slice(0, keep)}...MASKED...${s.slice(-keep)}`;
}

function first(v: unknown): string {
  if (Array.isArray(v)) return String(v[0] ?? "").trim();
  if (v === null || v === undefined) return "";
  return String(v).trim();
}

function parseMaybeJson(input: unknown): any {
  if (!input) return {};
  if (typeof input === "object") return input;
  const text = String(input).trim();
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

function parseCurlCommand(curl: string) {
  const headers: Record<string, string> = {};
  let bodyRaw = "";

  const hRegex = /(?:-H|--header)\s+(['"])(.*?)\1/gms;
  let hm: RegExpExecArray | null;

  while ((hm = hRegex.exec(curl))) {
    const line = hm[2];
    const idx = line.indexOf(":");
    if (idx > 0) {
      headers[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
    }
  }

  const dataRegex = /(?:--data-raw|--data|--data-binary|-d)\s+(['"])(.*?)\1/gms;
  const dm = dataRegex.exec(curl);
  if (dm) bodyRaw = dm[2];

  const bodyData: Record<string, string> = {};
  if (bodyRaw) {
    const params = new URLSearchParams(bodyRaw);
    for (const [k, v] of params.entries()) bodyData[k] = v;
  }

  return {
    http: {
      url: "https://www.facebook.com/api/graphql/",
      method: "POST",
      headers,
      body: {
        data: bodyData,
        type: "formData"
      }
    }
  };
}

function flattenFormData(data: any) {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(data || {})) {
    out[k] = first(v);
  }
  return out;
}

function extractFacebookCurl(input: any) {
  const rawCurl = first(input.curl || input.raw_curl || input.curl_text || "");
  const curlJson = rawCurl ? parseCurlCommand(rawCurl) : parseMaybeJson(input.curl_json || input.curlJson || input.devtools_json || input);

  const http = curlJson.http || curlJson || {};
  const headers = http.headers || {};
  const bodyData = flattenFormData(http.body?.data || http.body || {});

  const cookie =
    input.cookie ||
    input.fb_cookie ||
    headers.Cookie ||
    headers.cookie ||
    "";

  const fbDtsg =
    input.fb_dtsg ||
    bodyData.fb_dtsg ||
    "";

  const lsd =
    input.lsd ||
    bodyData.lsd ||
    headers["X-FB-LSD"] ||
    headers["x-fb-lsd"] ||
    "";

  const jazoest =
    input.jazoest ||
    bodyData.jazoest ||
    "";

  const docId =
    input.fb_doc_id ||
    input.doc_id ||
    bodyData.doc_id ||
    "";

  const friendlyName =
    input.fb_friendly_name ||
    input.fb_api_req_friendly_name ||
    bodyData.fb_api_req_friendly_name ||
    headers["X-FB-Friendly-Name"] ||
    headers["x-fb-friendly-name"] ||
    "";

  const variables =
    input.fb_variables ||
    input.variables ||
    bodyData.variables ||
    "";

  const userId =
    input.channel_id ||
    input.fb_user_id ||
    input.user_id ||
    bodyData.__user ||
    bodyData.av ||
    "";

  const userAgent =
    headers["User-Agent"] ||
    headers["user-agent"] ||
    "";

  const referer =
    headers.Referer ||
    headers.referer ||
    "";

  let parsedVariables: any = null;
  let variablesValidJson = false;
  let hasMessagePath = false;

  try {
    parsedVariables = typeof variables === "string" ? JSON.parse(variables) : variables;
    variablesValidJson = Boolean(parsedVariables && typeof parsedVariables === "object");
    hasMessagePath = Boolean(parsedVariables?.input?.message);
  } catch {
    variablesValidJson = false;
  }

  const isComposerMutation = String(friendlyName).includes("ComposerStoryCreateMutation");

  return {
    cookie: String(cookie || ""),
    fb_dtsg: String(fbDtsg || ""),
    lsd: String(lsd || ""),
    jazoest: String(jazoest || ""),
    fb_doc_id: String(docId || ""),
    fb_friendly_name: String(friendlyName || ""),
    fb_variables: typeof variables === "string" ? variables : JSON.stringify(variables || {}),
    fb_user_id: String(userId || ""),
    fb_user_agent: String(userAgent || ""),
    fb_referer: String(referer || ""),
    isComposerMutation,
    variablesValidJson,
    hasMessagePath,
    detected: {
      has_cookie: Boolean(cookie),
      has_fb_dtsg: Boolean(fbDtsg),
      has_lsd: Boolean(lsd),
      has_jazoest: Boolean(jazoest),
      has_doc_id: Boolean(docId),
      has_variables: Boolean(variables),
      variables_len: String(variables || "").length,
      friendly_name: String(friendlyName || "")
    }
  };
}

function headerIndex(headers: string[], candidates: string[]) {
  const normalized = candidates.map(norm);
  for (let i = 0; i < headers.length; i++) {
    if (normalized.includes(norm(headers[i]))) return i;
  }
  return -1;
}

function ensureHeader(headers: string[], name: string) {
  const idx = headerIndex(headers, [name]);
  if (idx >= 0) return idx;
  headers.push(name);
  return headers.length - 1;
}

function setCell(row: string[], headers: string[], names: string[], value: string) {
  let idx = headerIndex(headers, names);
  if (idx < 0) idx = ensureHeader(headers, names[0]);

  while (row.length < headers.length) row.push("");
  row[idx] = value;
}

function getCell(row: string[], headers: string[], names: string[]) {
  const idx = headerIndex(headers, names);
  if (idx < 0) return "";
  return row[idx] || "";
}


function escapeSheetTitle(title: string) {
  return String(title || "").replace(/'/g, "''");
}

async function resolveSheetTitleByGidOrName(sheets: any) {
  const meta = await sheets.spreadsheets.get({
    spreadsheetId: SPREADSHEET_ID
  });

  const allSheets = meta.data.sheets || [];

  const byGid = allSheets.find((sh: any) => {
    return Number(sh.properties?.sheetId) === Number(CHANNEL_SHEET_GID);
  });

  if (byGid?.properties?.title) {
    return String(byGid.properties.title);
  }

  const byName = allSheets.find((sh: any) => {
    return norm(sh.properties?.title) === norm(CHANNEL_SHEET_NAME);
  });

  if (byName?.properties?.title) {
    return String(byName.properties.title);
  }

  throw new Error(
    "Channel sheet not found. gid=" +
      CHANNEL_SHEET_GID +
      ", name=" +
      CHANNEL_SHEET_NAME +
      ", available=" +
      allSheets.map((sh: any) => `${sh.properties?.title}:${sh.properties?.sheetId}`).join(", ")
  );
}

export async function POST(req: NextRequest) {
  try {
    const secret = process.env.N8N_WEBHOOK_SECRET || process.env.APP_SECRET || "";
    const incomingSecret =
      req.headers.get("x-app-secret") ||
      req.headers.get("x-publish-secret") ||
      "";

    const origin = req.headers.get("origin") || "";
    const host = req.headers.get("host") || "";
    const isSameOriginBrowserRequest =
      !origin ||
      origin.includes(host) ||
      origin.includes("app.wherewindsmeetvn.store") ||
      origin.includes("127.0.0.1") ||
      origin.includes("localhost");

    if (secret && incomingSecret !== secret && !isSameOriginBrowserRequest) {
      return json({ ok: false, error: "Unauthorized" }, 401);
    }

    const body = await req.json().catch(() => ({}));

    const channelName = String(
      body.channel_name ||
      body.page ||
      body.name ||
      ""
    ).trim();

    if (!channelName) {
      return json({ ok: false, error: "Missing channel_name/page" }, 400);
    }

    const extracted = extractFacebookCurl(body);

    function applyCurlWsCaptureFallback(target: any, requestBody: any) {
      const rawInput =
        typeof requestBody?.curl === "string" ? requestBody.curl :
        typeof requestBody?.raw_curl === "string" ? requestBody.raw_curl :
        typeof requestBody?.curl_json === "string" ? requestBody.curl_json :
        "";

      let parsed: any = null;

      if (rawInput && typeof rawInput === "string") {
        const trimmed = rawInput.trim();
        try {
          parsed = JSON.parse(trimmed);
        } catch {
          parsed = null;
        }
      }

      const root = parsed && typeof parsed === "object" ? parsed : requestBody;
      const http = root?.http && typeof root.http === "object" ? root.http : {};
      const headers = http?.headers && typeof http.headers === "object" ? http.headers : {};
      const cookies = http?.cookies && typeof http.cookies === "object" ? http.cookies : {};
      const bodyData = http?.body?.data && typeof http.body.data === "object" ? http.body.data : {};

      const firstVal = (value: any) => {
        if (Array.isArray(value)) return String(value[0] || "").trim();
        return String(value || "").trim();
      };

      const getHeader = (names: string[]) => {
        const entries = Object.entries(headers || {});
        for (const name of names) {
          const found = entries.find(([key]) => String(key).toLowerCase() === name.toLowerCase());
          if (found) return String(found[1] || "").trim();
        }
        return "";
      };

      const cookiesToHeader = (obj: any) => {
        return Object.entries(obj || {})
          .filter(([key, value]) => key && value !== undefined && value !== null && String(value).length > 0)
          .map(([key, value]) => `${key}=${value}`)
          .join("; ");
      };

      const cookieHeader =
        getHeader(["Cookie", "cookie"]) ||
        cookiesToHeader(cookies);

      if (!target.cookie && cookieHeader) {
        target.cookie = cookieHeader;
      }

      const cUserFromCookie = String(target.cookie || "").match(/(?:^|;\s*)c_user=(\d+)/);

      if (!target.fb_user_id) {
        target.fb_user_id =
          firstVal(bodyData.__user) ||
          firstVal(bodyData.av) ||
          String(cookies?.c_user || "").trim() ||
          (cUserFromCookie ? cUserFromCookie[1] : "");
      }

      if (!target.fb_dtsg) target.fb_dtsg = firstVal(bodyData.fb_dtsg);
      if (!target.lsd) target.lsd = firstVal(bodyData.lsd) || getHeader(["X-FB-LSD", "x-fb-lsd"]);
      if (!target.jazoest) target.jazoest = firstVal(bodyData.jazoest);
      if (!target.fb_doc_id) target.fb_doc_id = firstVal(bodyData.doc_id);
      if (!target.fb_friendly_name) {
        target.fb_friendly_name =
          firstVal(bodyData.fb_api_req_friendly_name) ||
          getHeader(["X-FB-Friendly-Name", "x-fb-friendly-name"]) ||
          "FBSessionCapture";
      }
      if (!target.fb_user_agent) target.fb_user_agent = getHeader(["User-Agent", "user-agent"]);
      if (!target.fb_referer) target.fb_referer = getHeader(["Referer", "referer"]);

      // Chỉ giữ variables nếu là ComposerStoryCreateMutation.
      const friendly = String(target.fb_friendly_name || "");
      if (friendly === "ComposerStoryCreateMutation" && !target.fb_variables) {
        target.fb_variables = firstVal(bodyData.variables);
      }

      target.detected = {
        ...(target.detected || {}),
        friendly_name: target.fb_friendly_name,
        fb_user_id: target.fb_user_id,
        has_cookie: Boolean(target.cookie),
        cookie_len: String(target.cookie || "").length,
        has_fb_dtsg: Boolean(target.fb_dtsg),
        has_lsd: Boolean(target.lsd),
        has_jazoest: Boolean(target.jazoest),
      };
    }

    applyCurlWsCaptureFallback(extracted as any, body as any);

    const cUserMatch = String(extracted.cookie || "").match(/(?:^|;\\s*)c_user=(\\d+)/);
    if (!extracted.fb_user_id && cUserMatch) {
      extracted.fb_user_id = cUserMatch[1];
    }

    const isComposerCurl = Boolean(extracted.isComposerMutation);
    const hasFullSessionCurl = Boolean(extracted.cookie && extracted.fb_user_id && extracted.fb_dtsg && extracted.lsd && extracted.jazoest);
    const hasSessionCurl = Boolean(extracted.cookie && extracted.fb_user_id);

    // Luồng 1: cURL từ plugin cURL & WS Capture có thể là session request
    // như FBScreenTimeLogger_syncMutation. Server dùng nó để login/check và cập nhật Sheet.
    if (!isComposerCurl && !hasSessionCurl) {
      return json({
        ok: false,
        error: "cURL không đủ dữ liệu đăng nhập. Cần Cookie có c_user từ plugin cURL & WS Capture.",
        detected: extracted.detected,
        required: "Cookie có c_user"
      }, 400);
    }

    if (isComposerCurl && (!extracted.variablesValidJson || !extracted.hasMessagePath)) {
      return json({
        ok: false,
        error: "fb_variables không hợp lệ hoặc thiếu input.message. Cần variables của ComposerStoryCreateMutation.",
        detected: extracted.detected
      }, 400);
    }

    if (!extracted.cookie || !extracted.fb_user_id) {
      return json({
        ok: false,
        error: "Thiếu Cookie có c_user",
        detected: extracted.detected
      }, 400);
    }

    // Auto-extract fb_dtsg/lsd/jazoest from cookie if not in curl body
    if (!extracted.fb_dtsg && extracted.cookie.includes('c_user')) {
      console.log('[fb-curl-import] fb_dtsg missing from curl, auto-extracting from cookie...');
      const tokens = await extractSessionTokens(extracted.cookie, extracted.fb_user_agent);
      if (tokens.ok) {
        extracted.fb_dtsg = tokens.fb_dtsg || '';
        if (!extracted.lsd) extracted.lsd = tokens.lsd || '';
        if (!extracted.jazoest) extracted.jazoest = tokens.jazoest || '';
        if (!extracted.fb_user_id && tokens.userId) extracted.fb_user_id = tokens.userId;
        console.log('[fb-curl-import] Auto-extracted: fb_dtsg=YES lsd=' + (extracted.lsd ? 'YES' : 'NO') + ' jazoest=' + (extracted.jazoest ? 'YES' : 'NO'));
      } else if (tokens.session_expired) {
        return json({
          ok: false,
          error: "Cookie hết hạn. Facebook yêu cầu đăng nhập lại.",
          session_expired: true,
          detected: extracted.detected
        }, 401);
      } else {
        console.log('[fb-curl-import] Auto-extract failed: ' + tokens.error);
      }
    }

    // Save to session cache
    if (extracted.cookie && extracted.fb_user_id && extracted.fb_dtsg) {
      saveSessionCache({
        cookie: extracted.cookie,
        fb_dtsg: extracted.fb_dtsg,
        lsd: extracted.lsd,
        jazoest: extracted.jazoest,
        userId: extracted.fb_user_id,
        userAgent: extracted.fb_user_agent,
        fb_doc_id: extracted.fb_doc_id,
      });
    }

    const sheets = await getSheetsClient();

    const resolvedSheetName = await resolveSheetTitleByGidOrName(sheets);
    const safeSheetName = escapeSheetTitle(resolvedSheetName);
    const readRange = `'${safeSheetName}'!A1:ZZ1000`;

    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: readRange
    });

    const values = res.data.values || [];
    let headers = (values[0] || []).map(String);
    const rows = values.slice(1).map(row => row.map(String));

    for (const h of REQUIRED_HEADERS) ensureHeader(headers, h);

    let rowIndex = -1;

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const page = getCell(row, headers, ["page", "channel_name", "tên kênh", "ten kenh", "name"]);
      const id = getCell(row, headers, ["id", "channel_id", "page_id", "fb_user_id", "ID/Page ID"]);

      if (norm(page) === norm(channelName) || (extracted.fb_user_id && String(id) === String(extracted.fb_user_id))) {
        rowIndex = i;
        break;
      }
    }

    let row: string[];

    if (rowIndex >= 0) {
      row = rows[rowIndex];
    } else {
      row = [];
      rowIndex = rows.length;
      rows.push(row);
    }

    setCell(row, headers, ["page"], channelName);
    setCell(row, headers, ["channel_name"], channelName);
    setCell(row, headers, ["nền tảng", "platform"], "facebook_profile");
    setCell(row, headers, ["Platform"], "facebook_profile");
    setCell(row, headers, ["active"], "TRUE");
    setCell(row, headers, ["id", "channel_id", "page_id", "fb_user_id", "ID/Page ID"], extracted.fb_user_id);
    setCell(row, headers, ["fb_user_id"], extracted.fb_user_id);

    setCell(row, headers, ["cookie", "Cookie"], extracted.cookie);
    setCell(row, headers, ["fb_dtsg"], extracted.fb_dtsg);
    setCell(row, headers, ["lsd"], extracted.lsd);
    setCell(row, headers, ["jazoest"], extracted.jazoest);
    if (isComposerCurl && extracted.fb_doc_id) {
      setCell(row, headers, ["fb_doc_id", "doc_id"], extracted.fb_doc_id);
    }

    setCell(row, headers, ["fb_friendly_name", "fb_api_req_friendly_name", "friendly_name"], extracted.fb_friendly_name);

    // Chỉ lưu fb_variables khi cURL là ComposerStoryCreateMutation.
    // Session cURL như FBScreenTimeLogger_syncMutation không dùng làm variables đăng bài.
    if (isComposerCurl) {
      setCell(row, headers, ["fb_variables"], extracted.fb_variables);
      setCell(row, headers, ["fb_variables_template"], extracted.fb_variables);
    }

    setCell(row, headers, ["fb_user_agent"], extracted.fb_user_agent);
    setCell(row, headers, ["fb_referer"], extracted.fb_referer);
    setCell(row, headers, ["fb_last_import_at"], new Date().toISOString());
    setCell(row, headers, ["fb_session_status"], isComposerCurl ? "ready" : (hasFullSessionCurl ? "imported_session" : "imported_cookie"));
    setCell(row, headers, ["fb_import_note"], isComposerCurl
      ? "Imported from ComposerStoryCreateMutation cURL"
      : "Imported from session cURL; server checked/session data stored for n8n publish.");

    setCell(row, headers, ["raw_curl"], typeof body?.curl === "string" ? body.curl : "");
    setCell(row, headers, ["curl_json"], JSON.stringify(body).slice(0, 45000));

    await sheets.spreadsheets.values.update({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${safeSheetName}'!A1:${columnLetter(headers.length)}1`,
      valueInputOption: "USER_ENTERED",
      requestBody: {
        values: [headers]
      }
    });

    const rowNumber = rowIndex + 2;

    await sheets.spreadsheets.values.update({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${safeSheetName}'!A${rowNumber}:${columnLetter(headers.length)}${rowNumber}`,
      valueInputOption: "USER_ENTERED",
      requestBody: {
        values: [fitRow(row, headers.length)]
      }
    });

    return json({
      ok: true,
      action: rowIndex >= rows.length ? "insert" : "upsert",
      sheet: resolvedSheetName,
      row_number: rowNumber,
      channel_name: channelName,
      platform: "facebook_profile",
      detected: {
        ...extracted.detected,
        cookie: mask(extracted.cookie),
        fb_dtsg: mask(extracted.fb_dtsg),
        lsd: mask(extracted.lsd),
        jazoest: mask(extracted.jazoest),
        fb_variables_preview: extracted.fb_variables.slice(0, 180)
      }
    });
  } catch (error) {
    return json({
      ok: false,
      error: error instanceof Error ? error.message : String(error)
    }, 500);
  }
}

function fitRow(row: string[], len: number) {
  const out = [...row];
  while (out.length < len) out.push("");
  return out.slice(0, len);
}

function columnLetter(n: number) {
  let s = "";
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}
