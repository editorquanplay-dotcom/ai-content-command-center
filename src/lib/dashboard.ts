import { prisma } from "@/lib/prisma";

export async function getDashboardOverview() {
  const [totalContent, scheduledContent, draftContent, postedContent, failedContent] = await Promise.all([
    prisma.contentItem.count(),
    prisma.contentItem.count({ where: { status: "SCHEDULED" } }),
    prisma.contentItem.count({ where: { status: "DRAFT" } }),
    prisma.contentItem.count({ where: { status: "POSTED" } }),
    prisma.contentItem.count({ where: { status: "FAILED" } }),
  ]);

  const calendar = Array.from({ length: 7 }).map((_, index) => {
    const d = new Date();
    d.setDate(d.getDate() + index);
    return { date: d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" }), count: 0 };
  });

  return {
    totalContent,
    scheduledContent,
    draftContent,
    postedContent,
    failedContent,
    usageHours: 0,
    statusChart: [
      { name: "Draft", value: draftContent },
      { name: "Scheduled", value: scheduledContent },
      { name: "Posted", value: postedContent },
      { name: "Failed", value: failedContent },
    ],
    dailyContentChart: [
      { day: "T2", count: 0 },
      { day: "T3", count: 0 },
      { day: "T4", count: 0 },
      { day: "T5", count: 0 },
      { day: "T6", count: 0 },
      { day: "T7", count: 0 },
      { day: "CN", count: 0 },
    ],
    calendar,
  };
}
