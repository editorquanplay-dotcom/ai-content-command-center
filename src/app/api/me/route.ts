import { NextResponse } from "next/server";
import { requireSession } from "@/lib/http";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const { session, response } = await requireSession();
  if (response) return response;

  const user = await prisma.user.findUnique({
    where: { id: session!.user.id },
    include: { profile: true, memberships: { include: { workspace: true } } },
  });

  return NextResponse.json({ user });
}
