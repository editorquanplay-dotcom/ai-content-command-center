import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { validateMasterItem } from "@/lib/master-content-schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function callMasterWebApp(payload: Record<string, unknown>) {
  const url = process.env.MASTER_CONTENT_WEBAPP_URL;
  const secret = process.env.MASTER_CONTENT_WEBAPP_SECRET || process.env.N8N_WEBHOOK_SECRET || "";
  if (!url) throw new Error("Missing MASTER_CONTENT_WEBAPP_URL in .env");

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret, ...payload }),
    cache: "no-store",
  });

  const text = await response.text();
  let json: unknown = text;
  try { json = text ? JSON.parse(text) : null; } catch { json = text; }
  if (!response.ok) throw new Error(`Master WebApp failed: ${response.status} ${text}`);
  return json;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const item = body.item || null;
    const draftId = String(body.draft_id || item?.id || "").trim();

    if (!item && !draftId) {
      return NextResponse.json({ ok: false, error: "Missing item or draft_id" }, { status: 400 });
    }

    let finalItem: any = item;

    if (!finalItem && draftId) {
      const draft = await prisma.masterContentDraft.findUnique({ where: { id: draftId } });
      if (!draft) return NextResponse.json({ ok: false, error: "Draft not found" }, { status: 404 });

      finalItem = {
        channel_name: draft.channelName,
        goal: draft.goal,
        formula: draft.formula,
        content_bucket: draft.contentBucket,
        content_pillar: draft.contentPillar,
        content_angle: draft.contentAngle,
        brand_profile: (draft.rawJson as any)?.brand_profile || "",
        audience_profile: (draft.rawJson as any)?.audience_profile || (draft.rawJson as any)?.customer_profile || "",
        product_profile: (draft.rawJson as any)?.product_profile || "",
        pain_points: (draft.rawJson as any)?.pain_points || "",
        tone_of_voice: (draft.rawJson as any)?.tone_of_voice || "",
        content_template: (draft.rawJson as any)?.content_template || "",
        ai_instructions: (draft.rawJson as any)?.ai_instructions || "",
        hook: draft.hook,
        topic: draft.hook,
        weekdays: (draft.rawJson as any)?.weekdays || "",
        key_message: draft.keyMessage,
        detailed_content: draft.detailedContent,
        cta: draft.cta,
        hashtag: draft.hashtag,
        source_id: draft.sourceId,
        confidence_score: draft.confidenceScore,
      };
    }

    const validation = validateMasterItem(finalItem);
    if (!validation.ok) {
      return NextResponse.json({ ok: false, error: "Missing required fields", missing: validation.missing }, { status: 400 });
    }

    const recordId = String(finalItem.record_id || crypto.randomUUID());
    finalItem = {
      ...finalItem,
      record_id: recordId,
      hook: finalItem.hook || finalItem.topic || "",
      topic: finalItem.topic || finalItem.hook || "",
      status: "approved"
    };

    const sheetResult = await callMasterWebApp({
      action: "upsert_master_content",
      item: finalItem,
    });

    const saved = await prisma.masterContentItem.upsert({
      where: { recordId },
      update: {
        channelName: finalItem.channel_name || "",
        goal: finalItem.goal || "",
        formula: finalItem.formula || "",
        contentBucket: finalItem.content_bucket || "",
        contentPillar: finalItem.content_pillar || "",
        contentAngle: finalItem.content_angle || "",
        hook: finalItem.hook || finalItem.topic || "",
        keyMessage: finalItem.key_message || "",
        detailedContent: finalItem.detailed_content || "",
        cta: finalItem.cta || "",
        hashtag: finalItem.hashtag || "",
        sourceId: finalItem.source_id || null,
        sourceType: finalItem.source_type || "approved_draft",
        sourceName: finalItem.source_name || "",
        confidenceScore: Number(finalItem.confidence_score || 1),
        status: "approved",
        rawJson: finalItem,
      },
      create: {
        recordId,
        channelName: finalItem.channel_name || "",
        goal: finalItem.goal || "",
        formula: finalItem.formula || "",
        contentBucket: finalItem.content_bucket || "",
        contentPillar: finalItem.content_pillar || "",
        contentAngle: finalItem.content_angle || "",
        hook: finalItem.hook || finalItem.topic || "",
        keyMessage: finalItem.key_message || "",
        detailedContent: finalItem.detailed_content || "",
        cta: finalItem.cta || "",
        hashtag: finalItem.hashtag || "",
        sourceId: finalItem.source_id || null,
        sourceType: finalItem.source_type || "approved_draft",
        sourceName: finalItem.source_name || "",
        confidenceScore: Number(finalItem.confidence_score || 1),
        status: "approved",
        rawJson: finalItem,
      },
    });

    if (draftId) {
      await prisma.masterContentDraft.updateMany({
        where: { id: draftId },
        data: { status: "approved" },
      });
    }

    return NextResponse.json({
      ok: true,
      message: "Draft approved and synced",
      record_id: recordId,
      db_id: saved.id,
      sheet_result: sheetResult,
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Cannot approve draft" },
      { status: 500 }
    );
  }
}
