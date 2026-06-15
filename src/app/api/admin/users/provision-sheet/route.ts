import { NextResponse } from "next/server";
import { requireSession } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { createUserContentSheet } from "@/lib/user-sheet-sync";

export async function POST(req: Request) {
  const { session, response } = await requireSession();
  if (response) return response;

  const body = await req.json().catch(() => ({}));
  const targetUserId = body.userId;

  if (!targetUserId) {
    return NextResponse.json({ ok: false, error: "userId is required" }, { status: 400 });
  }

  const targetUser = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!targetUser) {
    return NextResponse.json({ ok: false, error: "User not found" }, { status: 404 });
  }

  const result = await createUserContentSheet(
    targetUser.id,
    targetUser.name || "",
    targetUser.email || "",
  );

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    userId: targetUser.id,
    sheetId: result.sheetId,
    sheetUrl: result.sheetUrl,
  });
}
