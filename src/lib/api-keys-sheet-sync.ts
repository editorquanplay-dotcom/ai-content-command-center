type SheetPayload = Record<string, unknown>;

function envValue(...names: string[]) {
  for (const name of names) {
    const value = String(process.env[name] || "").trim();
    if (value) return value;
  }
  return "";
}

function configuredUrl() {
  return envValue(
    "AI_KEYS_WEBAPP_URL",
    "MASTER_CONTENT_WEBAPP_URL",
    "CONTENT_WEBAPP_URL",
    "CONTENT_SYNC_WEBAPP_URL",
    "CONTENT_SHEET_WEBAPP_URL",
  );
}

function configuredSecret() {
  return envValue(
    "AI_KEYS_WEBAPP_SECRET",
    "MASTER_CONTENT_WEBAPP_SECRET",
    "CONTENT_WEBAPP_SECRET",
    "CONTENT_SYNC_WEBAPP_SECRET",
    "CONTENT_SHEET_WEBAPP_SECRET",
    "N8N_WEBHOOK_SECRET",
  );
}

function configuredUrlSource() {
  const sources = [
    "AI_KEYS_WEBAPP_URL",
    "MASTER_CONTENT_WEBAPP_URL",
    "CONTENT_WEBAPP_URL",
    "CONTENT_SYNC_WEBAPP_URL",
    "CONTENT_SHEET_WEBAPP_URL",
  ];
  return sources.find((name) => String(process.env[name] || "").trim()) || "";
}

function isUsableUrl(url: string) {
  return Boolean(url)
    && !url.includes("DEPLOYMENT_ID")
    && !url.includes("PASTE_")
    && !url.includes("DAN_URL")
    && /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/i.test(url);
}

export function getAiKeysSheetSyncStatus() {
  const url = configuredUrl();
  const source = configuredUrlSource();
  const secret = configuredSecret();

  return {
    configured: isUsableUrl(url),
    url_source: source,
    has_secret: Boolean(secret),
    message: isUsableUrl(url)
      ? `Đang dùng ${source || "WebApp URL"} để đồng bộ AI_API_KEYS.`
      : "Chưa cấu hình WebApp URL để đồng bộ AI_API_KEYS. Khai báo AI_KEYS_WEBAPP_URL hoặc dùng WebApp tổng hợp V5.6 rồi khai báo MASTER_CONTENT_WEBAPP_URL/CONTENT_WEBAPP_URL.",
  };
}

export async function callAiKeysSheet(payload: SheetPayload) {
  const url = configuredUrl();
  const secret = configuredSecret();

  if (!isUsableUrl(url)) {
    throw new Error("Missing AI_KEYS_WEBAPP_URL, MASTER_CONTENT_WEBAPP_URL or CONTENT_WEBAPP_URL in .env");
  }

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret, ...payload }),
    cache: "no-store",
  });

  const text = await response.text();
  let json: any = text;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }

  if (!response.ok) {
    throw new Error(`AI Keys WebApp failed: ${response.status} ${text}`);
  }

  if (json?.ok === false) {
    const rawMessage = String(json.message_vi || json.message || json.error || "AI Keys WebApp returned ok=false");
    if (/Unsupported action|Action không được hỗ trợ|UNSUPPORTED_ACTION/i.test(rawMessage)) {
      throw new Error("WebApp hiện tại chưa hỗ trợ action AI_API_KEYS. Hãy deploy file google-apps-script/content_studio_sync_webapp_v56_ai_keys.gs hoặc google-apps-script/ai_api_keys_webapp_v56.gs rồi cập nhật .env.");
    }
    throw new Error(rawMessage);
  }

  return json;
}

export async function syncAiKeyToSheetBestEffort(item: SheetPayload) {
  try {
    const result = await callAiKeysSheet({ action: "upsert_ai_api_key", item });
    return { ok: true, result, warning: "" };
  } catch (error) {
    return { ok: false, result: null, warning: error instanceof Error ? error.message : String(error) };
  }
}

export async function deleteAiKeyFromSheetBestEffort(provider: string) {
  try {
    const result = await callAiKeysSheet({ action: "delete_ai_api_key", provider });
    return { ok: true, result, warning: "" };
  } catch (error) {
    return { ok: false, result: null, warning: error instanceof Error ? error.message : String(error) };
  }
}
