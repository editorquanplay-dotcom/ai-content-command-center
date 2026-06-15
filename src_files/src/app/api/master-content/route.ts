import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  parseCsv,
  rowsToObjects,
  sheetRowToMasterItem,
  validateMasterItem
} from "@/lib/master-content-schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function extractSheetId(value: string) {
  const raw = String(value || "").trim();

  if (!raw) return "";

  const match = raw.match(/\/spreadsheets\/d\/([^/]+)/);
  if (match?.[1]) return match[1];

  return raw.replace(/^"|"$/g, "");
}

function normalizeGid(value: string) {
  return String(value || "0").replace(/^"|"$/g, "").trim() || "0";
}

async function callMasterWebApp(payload: Record<string, unknown>) {
  const url = process.env.MASTER_CONTENT_WEBAPP_URL;
  const secret = process.env.MASTER_CONTENT_WEBAPP_SECRET || process.env.N8N_WEBHOOK_SECRET || "";

  if (!url || url.includes("DAN_URL") || url.includes("PASTE_")) {
    throw new Error("Missing MASTER_CONTENT_WEBAPP_URL in .env");
  }

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret, ...payload }),
    cache: "no-store"
  });

  const text = await response.text();
  let json: any = text;

  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }

  if (!response.ok) {
    throw new Error(`Master WebApp failed: ${response.status} ${text}`);
  }

  if (json && json.ok === false) {
    throw new Error(json.message_vi || json.error || "Master WebApp returned ok=false");
  }

  return json;
}

async function readMasterFromPublicCsv() {
  const sheetId = extractSheetId(process.env.MASTER_CONTENT_SHEET_ID || "");
  const gid = normalizeGid(process.env.MASTER_CONTENT_SHEET_GID || "0");

  if (!sheetId) {
    throw new Error("Missing MASTER_CONTENT_SHEET_ID in .env");
  }

  const urls = [
    `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`,
    `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&single=true&gid=${gid}`,
    `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&gid=${gid}`
  ];

  const errors: string[] = [];

  for (const url of urls) {
    try {
      const response = await fetch(url, { cache: "no-store" });
      const text = await response.text();

      if (!response.ok) {
        errors.push(`${response.status} ${url}`);
        continue;
      }

      if (!text.trim() || text.trim().startsWith("<")) {
        errors.push(`Invalid CSV response from ${url}`);
        continue;
      }

      const items = rowsToObjects(parseCsv(text)).map(sheetRowToMasterItem);

      return {
        source: "public_csv",
        items
      };
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }

  throw new Error(`Cannot read Master Sheet CSV. ${errors.join(" | ")}`);
}

async function readMasterFromWebApp() {
  const result = await callMasterWebApp({
    action: "list_master_content"
  });

  return {
    source: "apps_script_webapp",
    items: Array.isArray(result.items) ? result.items : []
  };
}

async function readMasterFromDbFallback() {
  const rows = await prisma.masterContentItem.findMany({
    orderBy: { updatedAt: "desc" },
    take: 300
  });

  return {
    source: "db_fallback",
    items: rows.map((row) => ({
      record_id: row.recordId,
      channel_name: row.channelName,
      goal: row.goal || "",
      formula: row.formula || "",
      content_bucket: row.contentBucket || "",
      content_pillar: row.contentPillar || "",
      content_angle: row.contentAngle || "",
      brand_profile: (row.rawJson as any)?.brand_profile || "",
      audience_profile: (row.rawJson as any)?.audience_profile || (row.rawJson as any)?.customer_profile || "",
      product_profile: (row.rawJson as any)?.product_profile || "",
      pain_points: (row.rawJson as any)?.pain_points || "",
      tone_of_voice: (row.rawJson as any)?.tone_of_voice || "",
      content_template: (row.rawJson as any)?.content_template || "",
      ai_instructions: (row.rawJson as any)?.ai_instructions || "",
      hook: row.hook || ((row.rawJson as any)?.hook || (row.rawJson as any)?.topic || ""),
      topic: (row.rawJson as any)?.topic || row.hook || "",
      weekdays: (row.rawJson as any)?.weekdays || "",
      key_message: row.keyMessage || "",
      detailed_content: row.detailedContent || "",
      cta: row.cta || "",
      hashtag: row.hashtag || "",
      source_type: row.sourceType || "",
      source_name: row.sourceName || "",
      confidence_score: row.confidenceScore,
      status: row.status,
      version: row.version
    }))
  };
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const channel = String(searchParams.get("channel") || "").trim();
    const status = String(searchParams.get("status") || "").trim();

    const readErrors: string[] = [];
    let result: { source: string; items: any[] } | null = null;

    try {
      result = await readMasterFromPublicCsv();
    } catch (error) {
      readErrors.push(`CSV: ${error instanceof Error ? error.message : String(error)}`);
    }

    if (!result) {
      try {
        result = await readMasterFromWebApp();
      } catch (error) {
        readErrors.push(`WebApp: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    if (!result) {
      try {
        result = await readMasterFromDbFallback();
      } catch (error) {
        readErrors.push(`DB: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    if (!result) {
      return NextResponse.json(
        {
          ok: false,
          error: "Cannot read Master Content from CSV, Apps Script WebApp, or DB fallback.",
          details: readErrors,
          fix: [
            "Check MASTER_CONTENT_SHEET_ID and MASTER_CONTENT_SHEET_GID in .env.",
            "Either make Google Sheet viewable by link for CSV export, or deploy Apps Script with action list_master_content.",
            "Restart npm run dev after changing .env."
          ]
        },
        { status: 500 }
      );
    }

    const filtered = result.items.filter((item) => {
      if (channel && !String(item.channel_name || "").toLowerCase().includes(channel.toLowerCase())) return false;
      if (status && String(item.status || "") !== status) return false;
      return true;
    });

    return NextResponse.json({
      ok: true,
      source: result.source,
      total: filtered.length,
      items: filtered,
      warnings: readErrors
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Cannot read master content" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const item = body.item || body;
    const validation = validateMasterItem(item);

    if (!validation.ok) {
      return NextResponse.json(
        { ok: false, error: "Missing required fields", missing: validation.missing },
        { status: 400 }
      );
    }

    const recordId = String(item.record_id || crypto.randomUUID());
    const itemToSave = {
      ...item,
      record_id: recordId,
      hook: item.hook || item.topic || "",
      topic: item.topic || item.hook || "",
      status: item.status || "approved"
    };

    const sheetResult = await callMasterWebApp({
      action: "upsert_master_content",
      item: itemToSave
    });

    const saved = await prisma.masterContentItem.upsert({
      where: { recordId },
      update: {
        channelName: itemToSave.channel_name || "",
        goal: itemToSave.goal || "",
        formula: itemToSave.formula || "",
        contentBucket: itemToSave.content_bucket || "",
        contentPillar: itemToSave.content_pillar || "",
        contentAngle: itemToSave.content_angle || "",
        hook: itemToSave.hook || itemToSave.topic || "",
        keyMessage: itemToSave.key_message || "",
        detailedContent: itemToSave.detailed_content || "",
        cta: itemToSave.cta || "",
        hashtag: itemToSave.hashtag || "",
        sourceType: itemToSave.source_type || "manual_form",
        sourceName: itemToSave.source_name || "",
        confidenceScore: Number(itemToSave.confidence_score || 1),
        status: itemToSave.status || "approved",
        rawJson: itemToSave
      },
      create: {
        recordId,
        channelName: itemToSave.channel_name || "",
        goal: itemToSave.goal || "",
        formula: itemToSave.formula || "",
        contentBucket: itemToSave.content_bucket || "",
        contentPillar: itemToSave.content_pillar || "",
        contentAngle: itemToSave.content_angle || "",
        hook: itemToSave.hook || itemToSave.topic || "",
        keyMessage: itemToSave.key_message || "",
        detailedContent: itemToSave.detailed_content || "",
        cta: itemToSave.cta || "",
        hashtag: itemToSave.hashtag || "",
        sourceType: itemToSave.source_type || "manual_form",
        sourceName: itemToSave.source_name || "",
        confidenceScore: Number(itemToSave.confidence_score || 1),
        status: itemToSave.status || "approved",
        rawJson: itemToSave
      }
    });

    return NextResponse.json({
      ok: true,
      message: "Master content saved",
      record_id: recordId,
      db_id: saved.id,
      sheet_result: sheetResult
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Cannot save master content" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const recordId = String(searchParams.get("record_id") || "").trim();
    const rowNumber = Number(searchParams.get("row_number") || 0);

    if (!recordId && !rowNumber) {
      return NextResponse.json({ ok: false, error: "Missing record_id or row_number" }, { status: 400 });
    }

    const sheetResult = await callMasterWebApp({
      action: "delete_master_content",
      record_id: recordId,
      row_number: rowNumber
    });

    if (recordId) {
      await prisma.masterContentItem.deleteMany({ where: { recordId } });
    }

    return NextResponse.json({ ok: true, message: "Master content deleted", sheet_result: sheetResult });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Cannot delete master content" },
      { status: 500 }
    );
  }
}
