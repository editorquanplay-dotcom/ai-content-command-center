import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  const secret = req.headers.get("x-n8n-secret");
  if (secret !== process.env.N8N_WEBHOOK_SECRET) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const payload = await req.json();
  await prisma.publishLog.create({ data: { level: "error", message: payload.message || "n8n error", payload } });
  return NextResponse.json({ ok: true });
}
