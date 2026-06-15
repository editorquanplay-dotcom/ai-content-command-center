import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/http";

export async function GET() {
  const { response } = await requireSession();
  if (response) return response;
  // Production: cần kiểm tra role Super Admin trước khi trả dữ liệu.
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { id: true, name: true, email: true, phone: true, status: true, createdAt: true, lastLoginAt: true, totalUsageSeconds: true },
  });
  return NextResponse.json({ users });
}
