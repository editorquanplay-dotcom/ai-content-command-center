import { prisma } from "@/lib/prisma";

export async function logActivity(input: {
  userId?: string | null;
  workspaceId?: string | null;
  action: string;
  objectType?: string | null;
  objectId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  return prisma.activityLog.create({
    data: {
      userId: input.userId || undefined,
      workspaceId: input.workspaceId || undefined,
      action: input.action,
      objectType: input.objectType || undefined,
      objectId: input.objectId || undefined,
      metadata: input.metadata || undefined,
      ipAddress: input.ipAddress || undefined,
      userAgent: input.userAgent || undefined,
    },
  });
}
