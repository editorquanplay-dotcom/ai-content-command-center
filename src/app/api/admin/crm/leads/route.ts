import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/http";

const Schema = z.object({
  name: z.string().min(2),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  source: z.string().optional(),
  notes: z.string().optional(),
});

export async function POST(req: Request) {
  const { response } = await requireSession();
  if (response) return response;
  const parsed = Schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Payload không hợp lệ" }, { status: 400 });
  const lead = await prisma.cRMLead.create({ data: parsed.data });
  return NextResponse.json({ lead }, { status: 201 });
}
