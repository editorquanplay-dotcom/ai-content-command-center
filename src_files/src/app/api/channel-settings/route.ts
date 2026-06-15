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
    .replace(/[\u0300-\u036f]/g, "")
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
      message: "Đã đọc danh sách kênh từ file quản lý.",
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
          "Kiểm tra CONTENT_SHEET_ID trong .env.",
          "Kiểm tra CHANNEL_SETTINGS_SHEET_GID hoặc CHANNEL_SETTINGS_SHEET_NAME trỏ đúng tab quản lý kênh.",
          "Bật quyền xem Google Sheet hoặc dùng Apps Script WebApp để proxy dữ liệu.",
          "Sau khi sửa .env, tắt app bằng Ctrl+C rồi chạy lại npm run dev.",
        ],
      },
      { status: 500 }
    );
  }
}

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
      body.token ||
      body.access_token ||
      body.page_token ||
      ""
    ).trim();

    const credentialName = String(
      body.credential_name ||
      body.credentialName ||
      ""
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
      process.env.N8N_WEBHOOK_SECRET ||
      "dev-n8n-secret-123456";

    const payload = {
      channel_name: channelName,
      platform,
      channel_id: channelId,
      page_id: channelId,
      token,
      access_token: token,
      credential_name: credentialName,
    };

    const n8nResponse = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-n8n-secret": n8nSecret,
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });

    const { text: responseText, json: n8nJsonRaw } = await readTextAndJson(n8nResponse);

    if (!n8nResponse.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: "n8n webhook failed",
          status: n8nResponse.status,
          response_text: responseText,
          response_json: n8nJsonRaw,
        },
        { status: 502 }
      );
    }

    const n8nJson = (n8nJsonRaw || {}) as AnyObject;
    const appsScriptResult = parseMaybeJson(n8nJson.apps_script_result);

    return NextResponse.json({
      ok: true,
      message: "Đã gửi cập nhật kênh sang n8n/AppScript.",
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
