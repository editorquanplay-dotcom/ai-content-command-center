import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function text(value: unknown) {
  return String(value || "").trim();
}

function normalizePayload(raw: any) {
  const postId = text(raw.post_id || raw.id || raw.content_id);

  const channelName = text(
    raw.channel_name ||
      raw.channel ||
      raw.page ||
      raw.page_name ||
      raw.display_name
  );

  const message = text(
    raw.message ||
      raw.content ||
      raw.message_log ||
      raw.caption
  );

  const platform = text(
    raw.platform ||
      raw["nền tảng"] ||
      raw.nen_tang
  );

  return {
    ...raw,
    id: raw.id || postId,
    post_id: postId,
    content_id: raw.content_id || postId,

    channel_name: raw.channel_name || channelName,
    channel: raw.channel || channelName,
    page: raw.page || channelName,
    page_name: raw.page_name || channelName,

    platform,
    message,
    content: raw.content || message,
    message_log: raw.message_log || message,
    caption: raw.caption || message,

    media_url: raw.media_url || raw.media_link || raw.result_link || "",
    media_link: raw.media_link || raw.media_url || raw.result_link || "",

    format: raw.format || raw["định_dạng"] || raw.type || "Text",
    status: raw.status || "scheduled",
    requested_at: new Date().toISOString(),
  };
}

export async function POST(req: NextRequest) {
  try {
    const webhookUrl = process.env.N8N_PUBLISH_WEBHOOK_URL;
    const secret = process.env.N8N_PUBLISH_SECRET || "";

    if (!webhookUrl) {
      return NextResponse.json(
        {
          ok: false,
          error: "Thiếu N8N_PUBLISH_WEBHOOK_URL trong .env",
        },
        { status: 500 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const payload = normalizePayload(body);

    payload.google_api_key =
      body.google_api_key ||
      body.googleApiKey ||
      process.env.GOOGLE_DRIVE_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      "";

    if (!payload.post_id) {
      return NextResponse.json(
        {
          ok: false,
          error: "Thiếu post_id",
        },
        { status: 400 }
      );
    }

    const n8nRes = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Publish-Secret": secret,
      },
      body: JSON.stringify(payload),
    });

    const rawText = await n8nRes.text();

    let data: any = null;

    try {
      data = JSON.parse(rawText);
    } catch {
      data = {
        ok: false,
        error: rawText || "n8n không trả JSON hợp lệ",
      };
    }

    if (!n8nRes.ok || data?.ok === false) {
      return NextResponse.json(
        {
          ok: false,
          error: data?.error || data?.message || "n8n publish failed",
          n8n: data,
        },
        { status: n8nRes.status || 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      post_id: data.post_id || payload.post_id,
      platform: data.platform || payload.platform,
      status: data.status || "posted",
      externalPostId: data.externalPostId || data.external_post_id || data.id || "",
      publishedUrl: data.publishedUrl || data.published_url || data.url || data.link || "",
      n8n: data,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
