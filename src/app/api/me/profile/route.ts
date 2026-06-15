import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/audit";

const Schema = z.object({
  name: z.string().min(2).optional(),
  phone: z.string().optional(),
  avatarUrl: z.string().url().optional(),
  companyName: z.string().optional(),
});

export async function PATCH(req: Request) {
  const { session, response } = await requireSession();
  if (response) return response;
  const body = await req.json();
  const parsed = Schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });

  const { name, phone, avatarUrl, companyName } = parsed.data;
  const user = await prisma.user.update({
    where: { id: session!.user.id },
    data: {
      name,
      phone,
      image: avatarUrl,
      profile: { upsert: { create: { avatarUrl, companyName }, update: { avatarUrl, companyName } } },
    },
    include: { profile: true },
  });

  await logActivity({ userId: user.id, action: "update_profile", objectType: "user", objectId: user.id });
  return NextResponse.json({ user });
}
