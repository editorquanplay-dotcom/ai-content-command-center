import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { analyzeMasterTextWithOpenAI } from "@/lib/master-content-openai-analyzer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function extractDocx(buffer: Buffer) {
  const mammoth = await import("mammoth");
  const result = await mammoth.extractRawText({ buffer });
  return result.value || "";
}

async function extractPdf(buffer: Buffer) {
  const pdfParse = (await import("pdf-parse")).default as any;
  const result = await pdfParse(buffer);
  return result.text || "";
}

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ ok: false, error: "Missing file" }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const fileName = file.name || "uploaded-file";
    const lowerName = fileName.toLowerCase();

    let text = "";

    if (lowerName.endsWith(".txt") || lowerName.endsWith(".md") || file.type.includes("text")) {
      text = buffer.toString("utf8");
    } else if (lowerName.endsWith(".docx")) {
      text = await extractDocx(buffer);
    } else if (lowerName.endsWith(".pdf")) {
      text = await extractPdf(buffer);
    } else {
      return NextResponse.json(
        { ok: false, error: "Unsupported file type. Use .txt, .md, .docx, or .pdf" },
        { status: 400 }
      );
    }

    if (!text.trim()) {
      return NextResponse.json({ ok: false, error: "Cannot extract text from file" }, { status: 400 });
    }

    const source = await prisma.masterSource.create({
      data: {
        sourceType: "upload_file",
        sourceName: fileName,
        rawText: text,
        summary: text.slice(0, 500),
        status: "parsed",
      },
    });

    const analyzed = await analyzeMasterTextWithOpenAI({
      text,
      sourceType: "upload_file",
      sourceName: fileName,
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
      source_name: fileName,
      total: drafts.length,
      drafts,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Cannot analyze uploaded file",
      },
      { status: 500 }
    );
  }
}
