import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/http";
import { callN8nPublishWebhook } from "@/lib/n8n";
import { logActivity } from "@/lib/audit";

const Schema = z.object({
  workspaceId: z.string(),
  platform: z.enum(["FACEBOOK_PAGE", "FACEBOOK_PROFILE_MANUAL", "TIKTOK", "LINKEDIN_PROFILE", "LINKEDIN_PAGE", "YOUTUBE", "GOOGLE_SHEET"]),
});

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const { session, response } = await requireSession();
  if (response) return response;
  const parsed = Schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Payload không hợp lệ" }, { status: 400 });

  const input = parsed.data;
  const content = await prisma.contentItem.findUnique({ where: { id: params.id } });
  if (!content) return NextResponse.json({ error: "Không tìm thấy nội dung" }, { status: 404 });

  const job = await prisma.publishJob.create({
    data: { workspaceId: input.workspaceId, contentId: content.id, platform: input.platform, status: "PUBLISHING" },
  });

  await prisma.contentItem.update({ where: { id: content.id }, data: { status: "PUBLISHING" } });
  await callN8nPublishWebhook({ publishJobId: job.id, contentId: content.id, workspaceId: input.workspaceId, platform: input.platform });
  await logActivity({ userId: session!.user.id, workspaceId: input.workspaceId, action: "publish_now", objectType: "content", objectId: content.id });

  return NextResponse.json({ job });
}
