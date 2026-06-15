import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession, getClientMeta } from "@/lib/http";
import { logActivity } from "@/lib/audit";
import { generateContent } from "@/lib/ai";
import { searchMemory, saveMemory } from "@/lib/memory";
import { callN8nSheetSyncWebhook } from "@/lib/n8n";

const Schema = z.object({
  workspaceId: z.string().min(1),
  topic: z.string().min(2),
  goal: z.string().optional(),
  audience: z.string().optional(),
  channel: z.string().optional(),
  notes: z.string().optional(),
});

export async function POST(req: Request) {
  const { session, response } = await requireSession();
  if (response) return response;
  const body = await req.json();
  const parsed = Schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Payload không hợp lệ", details: parsed.error.flatten() }, { status: 400 });

  const input = parsed.data;
  const memories = await searchMemory(input.workspaceId, `${input.topic} ${input.goal || ""} ${input.audience || ""}`, 5);
  const memoryContext = memories.map((m: any) => m.content).filter(Boolean);

  const generated = await generateContent({ ...input, memoryContext });

  const item = await prisma.contentItem.create({
    data: {
      workspaceId: input.workspaceId,
      createdById: session!.user.id,
      topic: input.topic,
      goal: input.goal,
      audience: input.audience,
      title: generated.title,
      caption: generated.caption,
      mediaBrief: generated.mediaBrief,
      status: "AI_GENERATED",
      sourcePrompt: JSON.stringify(input),
      variants: {
        create: {
          platform: input.channel === "tiktok" ? "TIKTOK" : "FACEBOOK_PAGE",
          caption: generated.caption,
          title: generated.title,
          hashtags: generated.hashtags,
          mediaBrief: generated.mediaBrief,
        },
      },
      statusHistory: { create: { toStatus: "AI_GENERATED", changedById: session!.user.id, note: "AI generated" } },
    },
  });

  await saveMemory(input.workspaceId, {
    type: "content",
    title: generated.title,
    content: `${generated.title}\n${generated.caption}\n${generated.mediaBrief}`,
    metadata: { contentId: item.id, topic: input.topic },
  });

  const meta = getClientMeta(req);
  await logActivity({
    userId: session!.user.id,
    workspaceId: input.workspaceId,
    action: "generate_content",
    objectType: "content",
    objectId: item.id,
    metadata: { topic: input.topic, channel: input.channel },
    ...meta,
  });

  await callN8nSheetSyncWebhook({ event: "content_generated", contentId: item.id }).catch(() => null);

  return NextResponse.json({ item, generated });
}
