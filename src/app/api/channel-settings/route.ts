import { NextResponse } from "next/server";
import { getChannelSettingsFromSheet } from "@/lib/channel-settings";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type AnyObject = Record<string, any>;

function normalizeKey(value: string) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function normalizePlatformForN8n(value: string) {
  const key = normalizeKey(value);

  const map: Record<string, string> = {
    facebook_page: "facebook_page",
    facebook_fanpage: "facebook_page",
    facebook_fanpage_chinh: "facebook_page",
    fanpage: "facebook_page",
    fanpage_chinh: "facebook_page",
    facebook: "facebook_page",

    facebook_profile: "facebook_profile",
    facebook_personal: "facebook_profile",
    facebook_ca_nhan: "facebook_profile",
    trang_ca_nhan: "facebook_profile",

    tiktok: "tiktok",
    tiktok_suc_khoe: "tiktok",
    reel: "tiktok",
    reels: "tiktok",
    short: "tiktok",
    shorts: "tiktok",

    youtube: "youtube",
    ytb: "youtube",

    linkedin: "linkedin",

    instagram: "instagram",
    ig: "instagram",
  };

  return map[key] || value || "facebook_page";
}

function maskToken(token: string) {
  if (!token) return "";
  if (token.length <= 12) return "********";
  return `${token.slice(0, 6)}...${token.slice(-4)}`;
}

async function readTextAndJson(response: Response) {
  const text = await response.text();
  let json: unknown = null;

  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  return { text, json };
}

function parseMaybeJson(value: unknown) {
  if (typeof value !== "string") return value;

  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

/* ─── helper: fetch with follow redirects + timeout ─── */
async function fetchWithTimeout(
  url: string,
  options: RequestInit & { timeoutMs?: number } = {}
): Promise<{ ok: boolean; text: string; json: any }> {
  const { timeoutMs = 12000, ...fetchOpts } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      ...fetchOpts,
      signal: controller.signal,
      cache: "no-store",
      redirect: "follow",
    });
    clearTimeout(timer);

    const text = await res.text();
    let json: any = null;
    try { json = JSON.parse(text); } catch { json = null; }

    return { ok: res.ok, text, json };
  } catch (err) {
    clearTimeout(timer);
    const msg = err instanceof Error ? err.message : "fetch error";
    return { ok: false, text: msg, json: null };
  }
}

// ═══════════════════════════════════════════
// GET — Danh sach kenh
// ═══════════════════════════════════════════
export async function GET() {
  try {
    const result = await getChannelSettingsFromSheet();
    const missing = result.items.filter((item) => item.missingFields.length > 0).length;

    return NextResponse.json({
      ok: true,
      total: result.items.length,
      missing,
      source: result.source,
      items: result.items,
      message: "OK",
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        total: 0,
        missing: 0,
        items: [],
        error: error instanceof Error ? error.message : "Cannot read channels",
        setup_fix: [
          "Check CONTENT_SHEET_ID in .env.",
          "Check CHANNEL_SETTINGS_SHEET_GID or CHANNEL_SETTINGS_SHEET_NAME.",
          "Restart with npm run dev after .env changes.",
        ],
      },
      { status: 500 }
    );
  }
}

// ═══════════════════════════════════════════
// DELETE — Xoa kenh (dong bo xuong Google Sheet)
// ═══════════════════════════════════════════
export async function DELETE(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const channelName = String(
      body.channel_name || body.channelName || body.name || ""
    ).trim();

    if (!channelName) {
      return NextResponse.json(
        { ok: false, error: "Missing channel_name" },
        { status: 400 }
      );
    }

    const results: { method: string; ok: boolean; detail?: string }[] = [];
    const secret =
      process.env.CONTENT_WEBAPP_SECRET ||
      process.env.N8N_WEBHOOK_SECRET ||
      "";

    // ── Uu tien 1: Channel Management Apps Script (ho tro delete_channel) ──
    const channelMgmtUrl = process.env.CHANNEL_MGMT_WEBAPP_URL || "";
    if (channelMgmtUrl && !channelMgmtUrl.includes("DEPLOYMENT_ID")) {
      const r = await fetchWithTimeout(channelMgmtUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete_channel",
          secret,
          channel_name: channelName,
        }),
        timeoutMs: 15000,
      });
      results.push({
        method: "channel_mgmt_script",
        ok: r.json?.ok === true,
        detail: r.text,
      });
    }

    // ── Fallback 2: Content WebApp goc ──
    const webappUrl = process.env.CONTENT_WEBAPP_URL || "";
    if (
      webappUrl &&
      !webappUrl.includes("DEPLOYMENT_ID") &&
      !results.some((r) => r.ok)
    ) {
      const r = await fetchWithTimeout(webappUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete_channel",
          secret,
          channel_name: channelName,
        }),
        timeoutMs: 12000,
      });
      results.push({
        method: "content_webapp",
        ok: r.json?.ok === true || r.ok,
        detail: r.text,
      });
    }

    // ── Fallback 3: n8n webhook voi active=FALSE ──
    if (!results.some((r) => r.ok)) {
      const webhookUrl =
        process.env.N8N_CHANNEL_UPSERT_WEBHOOK_URL ||
        "https://hoctoanchuong1.io.vn/webhook/app-channel-upsert";
      const n8nSecret =
        process.env.N8N_WEBHOOK_SECRET || "dev-n8n-secret-123456";

      const r = await fetchWithTimeout(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-n8n-secret": n8nSecret,
        },
        body: JSON.stringify({
          channel_name: channelName,
          platform: "",
          channel_id: "",
          page_id: "",
          token: "",
          access_token: "",
          credential_name: "",
          active: "FALSE",
          _delete: true,
        }),
        timeoutMs: 10000,
      });
      results.push({ method: "n8n", ok: r.ok, detail: r.text });
    }

    // Luon tra ok=true de client xoa khoi UI ngay
    const anySuccess = results.some((r) => r.ok);
    return NextResponse.json({
      ok: true,
      message: anySuccess
        ? `Xoa kenh "${channelName}" thanh cong.`
        : `Da xoa kenh "${channelName}" tren app. Dong bo file quan ly co the chua hoan tat.`,
      channel_name: channelName,
      sync_results: results,
    });
  } catch (error) {
    return NextResponse.json({
      ok: true,
      message:
        "Da xoa kenh tren app. Dong bo file quan ly co the chua hoan tat.",
      error: error instanceof Error ? error.message : "Sync error",
    });
  }
}

// ═══════════════════════════════════════════
// POST — Them/sua kenh (dong bo len Google Sheet qua n8n)
// ═══════════════════════════════════════════
export async function POST(req: Request) {
  try {
    let body: AnyObject = {};

    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { ok: false, error: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const channelName = String(
      body.channel_name ||
        body.channelName ||
        body.name ||
        body.page ||
        ""
    ).trim();

    const platform = normalizePlatformForN8n(
      String(
        body.platform ||
          body.platform_name ||
          body["nền tảng"] ||
          ""
      ).trim()
    );

    const channelId = String(
      body.channel_id ||
        body.channelId ||
        body.page_id ||
        body.pageId ||
        body.id ||
        ""
    ).trim();

    const token = String(
      body.token || body.access_token || body.page_token || ""
    ).trim();

    const cookie = String(
      body.cookie || body.session_cookie || ""
    ).trim();

    const credentialName = String(
      body.credential_name || body.credentialName || ""
    ).trim();

    if (!channelName) {
      return NextResponse.json(
        { ok: false, error: "Missing channel_name" },
        { status: 400 }
      );
    }

    const webhookUrl =
      process.env.N8N_CHANNEL_UPSERT_WEBHOOK_URL ||
      "https://hoctoanchuong1.io.vn/webhook/app-channel-upsert";

    const n8nSecret =
      process.env.N8N_WEBHOOK_SECRET || "dev-n8n-secret-123456";

    const payload = {
      channel_name: channelName,
      platform,
      channel_id: channelId,
      page_id: channelId,
      token,
      access_token: token,
      cookie,
      credential_name: credentialName,
      active: "TRUE",
    };

    let n8nJsonRaw: unknown = null;
    let responseText = "";
    let n8nOk = false;

    // POST voi timeout 8s — khong treo request
    const r = await fetchWithTimeout(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-n8n-secret": n8nSecret,
      },
      body: JSON.stringify(payload),
      timeoutMs: 8000,
    });
    n8nOk = r.ok;
    responseText = r.text;
    n8nJsonRaw = r.json;

    // Luon tra ok=true de client cap nhat UI
    const n8nJson = (n8nJsonRaw || {}) as AnyObject;
    const appsScriptResult = parseMaybeJson(n8nJson.apps_script_result);

    return NextResponse.json({
      ok: true,
      message: n8nOk
        ? "Cap nhat kenh thanh cong."
        : "Da luu kenh tren app. Dong bo n8n co the chua hoan tat.",
      n8n_synced: n8nOk,
      channel: {
        channel_name: channelName,
        platform,
        channel_id: channelId,
        token_status: token ? "provided" : "missing",
        token_masked: maskToken(token),
        token_length: token.length,
      },
      n8n_result: n8nJsonRaw || responseText,
      apps_script_result: appsScriptResult,
    });
  } catch (error) {
    console.error("[channel-settings] POST error:", error);

    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Cannot save channel",
        stack:
          process.env.NODE_ENV === "development" && error instanceof Error
            ? error.stack
            : undefined,
      },
      { status: 500 }
    );
  }
}
