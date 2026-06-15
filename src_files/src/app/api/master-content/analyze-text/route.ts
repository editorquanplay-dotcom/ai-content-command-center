import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { analyzeMasterTextWithOpenAI } from "@/lib/master-content-openai-analyzer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function safeCreateSource(params: {
  sourceType: string;
  sourceName: string;
  text: string;
}) {
  try {
    return await prisma.masterSource.create({
      data: {
        sourceType: params.sourceType,
        sourceName: params.sourceName,
        rawText: params.text,
        summary: params.text.slice(0, 500),
        status: "parsed"
      }
    });
  } catch (error) {
    return null;
  }
}

async function safeCreateDraft(params: {
  sourceId?: string;
  item: any;
}) {
  try {
    return await prisma.masterContentDraft.create({
      data: {
        sourceId: params.sourceId || null,
        channelName: params.item.channel_name || "",
        goal: params.item.goal || "",
        formula: params.item.formula || "",
        contentBucket: params.item.content_bucket || "",
        contentPillar: params.item.content_pillar || "",
        contentAngle: params.item.content_angle || "",
        hook: params.item.hook || params.item.topic || "",
        keyMessage: params.item.key_message || "",
        detailedContent: params.item.detailed_content || "",
        cta: params.item.cta || "",
        hashtag: params.item.hashtag || "",
        confidenceScore: Number(params.item.confidence_score || 0),
        status: "pending_review",
        rawJson: params.item
      }
    });
  } catch (error) {
    return null;
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const text = String(body.text || "").trim();
    const sourceName = String(body.source_name || "manual text").trim();

    if (!text) {
      return NextResponse.json({ ok: false, error: "Missing text" }, { status: 400 });
    }

    const source = await safeCreateSource({
      sourceType: "manual_text",
      sourceName,
      text
    });

    const analyzed = await analyzeMasterTextWithOpenAI({
      text,
      sourceType: "manual_text",
      sourceName,
      sourceId: source?.id || ""
    });

    const drafts = [];

    for (const item of analyzed.items) {
      const draft = await safeCreateDraft({
        sourceId: source?.id,
        item
      });

      drafts.push({
        id: draft?.id || item.record_id || crypto.randomUUID(),
        ...item
      });
    }

    return NextResponse.json({
      ok: true,
      provider: analyzed.provider,
      warning: analyzed.warning,
      source_id: source?.id || "",
      db_saved: Boolean(source),
      total: drafts.length,
      drafts
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Cannot analyze text",
        hint: "Check Prisma migration, OpenAI key, and server console log."
      },
      { status: 500 }
    );
  }
}
