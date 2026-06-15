import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const Schema = z.object({
  publishJobId: z.string().optional(),
  postId: z.string().optional(),
  contentId: z.string().optional(),
  status: z.enum(["Posted", "Failed", "Publishing", "POSTED", "FAILED", "PUBLISHING"]),
  publishedUrl: z.string().url().optional(),
  externalPostId: z.string().optional(),
  errorMessage: z.string().optional(),
});

function normalizeStatus(status: string) {
  if (status === "Posted") return "POSTED";
  if (status === "Failed") return "FAILED";
  if (status === "Publishing") return "PUBLISHING";
  return status as "POSTED" | "FAILED" | "PUBLISHING";
}

export async function POST(req: Request) {
  const secret = req.headers.get("x-n8n-secret");
  if (secret !== process.env.N8N_WEBHOOK_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = Schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Payload không hợp lệ" }, { status: 400 });
  const input = parsed.data;
  const status = normalizeStatus(input.status);

  const job = input.publishJobId
    ? await prisma.publishJob.update({
        where: { id: input.publishJobId },
        data: { status, publishedUrl: input.publishedUrl, externalPostId: input.externalPostId, lastError: input.errorMessage },
      })
    : null;

  const contentId = input.contentId || job?.contentId || input.postId;
  if (contentId) {
    await prisma.contentItem.update({ where: { id: contentId }, data: { status } }).catch(() => null);
  }

  await prisma.publishLog.create({
    data: {
      publishJobId: job?.id,
      level: status === "FAILED" ? "error" : "info",
      message: input.errorMessage || `Publish status: ${status}`,
      payload: input,
    },
  });

  return NextResponse.json({ ok: true });
}
