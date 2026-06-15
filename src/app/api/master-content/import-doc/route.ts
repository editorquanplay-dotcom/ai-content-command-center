import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { analyzeMasterTextWithOpenAI } from "@/lib/master-content-openai-analyzer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function extractGoogleDocId(url: string) {
  const match = String(url || "").match(/\/document\/d\/([^/]+)/);
  return match?.[1] || "";
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const docUrl = String(body.url || body.doc_url || "").trim();
    const docId = extractGoogleDocId(docUrl);

    if (!docId) {
      return NextResponse.json(
        { ok: false, error: "Invalid Google Doc URL" },
        { status: 400 }
      );
    }

    const exportUrl = `https://docs.google.com/document/d/${docId}/export?format=txt`;
    const response = await fetch(exportUrl, { cache: "no-store" });

    if (!response.ok) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Cannot export Google Doc. Set sharing to Anyone with the link can view, or upload the file as .docx/.txt.",
          status: response.status,
        },
        { status: 400 }
      );
    }

    const text = await response.text();

    if (!text.trim()) {
      return NextResponse.json(
        { ok: false, error: "Google Doc exported empty text" },
        { status: 400 }
      );
    }

    const source = await prisma.masterSource.create({
      data: {
        sourceType: "google_doc",
        sourceName: docUrl,
        sourceUrl: docUrl,
        rawText: text,
        summary: text.slice(0, 500),
        status: "parsed",
      },
    });

    const analyzed = await analyzeMasterTextWithOpenAI({
      text,
      sourceType: "google_doc",
      sourceName: docUrl,
      sourceId: source.id,
    });

    const drafts = [];

    for (const item of analyzed.items) {
      const draft = await prisma.masterContentDraft.create({
        data: {
          sourceId: source.id,
          channelName: item.channel_name || "",
          goal: item.goal || "",
          formula: item.formula || "",
          contentBucket: item.content_bucket || "",
          contentPillar: item.content_pillar || "",
          contentAngle: item.content_angle || "",
          hook: item.hook || item.topic || "",
          keyMessage: item.key_message || "",
          detailedContent: item.detailed_content || "",
          cta: item.cta || "",
          hashtag: item.hashtag || "",
          confidenceScore: Number(item.confidence_score || 0),
          status: "pending_review",
          rawJson: item as any,
        },
      });

      drafts.push({ id: draft.id, ...item });
    }

    return NextResponse.json({
      ok: true,
      provider: analyzed.provider,
      warning: analyzed.warning,
      source_id: source.id,
      source_url: docUrl,
      total: drafts.length,
      drafts,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Cannot import Google Doc",
      },
      { status: 500 }
    );
  }
}
