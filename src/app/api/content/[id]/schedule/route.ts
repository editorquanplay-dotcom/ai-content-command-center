import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/http";
import { logActivity } from "@/lib/audit";
import { callN8nSheetSyncWebhook } from "@/lib/n8n";

const Schema = z.object({
  workspaceId: z.string(),
  platform: z.enum(["FACEBOOK_PAGE", "FACEBOOK_PROFILE_MANUAL", "TIKTOK", "LINKEDIN_PROFILE", "LINKEDIN_PAGE", "YOUTUBE", "GOOGLE_SHEET"]),
  scheduledAt: z.string().datetime(),
});

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const { session, response } = await requireSession();
  if (response) return response;
  const body = await req.json();
  const parsed = Schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Payload không hợp lệ" }, { status: 400 });

  const input = parsed.data;
  const content = await prisma.contentItem.update({
    where: { id: params.id },
    data: { status: "SCHEDULED", statusHistory: { create: { toStatus: "SCHEDULED", changedById: session!.user.id } } },
  });

  const schedule = await prisma.schedule.create({
    data: {
      workspaceId: input.workspaceId,
      contentId: params.id,
      platform: input.platform,
      scheduledAt: new Date(input.scheduledAt),
      status: "SCHEDULED",
    },
  });

  const job = await prisma.publishJob.create({
    data: {
      workspaceId: input.workspaceId,
      contentId: params.id,
      platform: input.platform,
      scheduledAt: new Date(input.scheduledAt),
      status: "SCHEDULED",
    },
  });

  await logActivity({ userId: session!.user.id, workspaceId: input.workspaceId, action: "schedule_content", objectType: "content", objectId: params.id });
  await callN8nSheetSyncWebhook({ event: "content_scheduled", contentId: params.id, scheduleId: schedule.id, publishJobId: job.id }).catch(() => null);

  return NextResponse.json({ content, schedule, job });
}
