import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/http";
import { searchMemory } from "@/lib/memory";

const Schema = z.object({
  workspaceId: z.string(),
  query: z.string().min(1),
  limit: z.number().min(1).max(20).optional(),
});

export async function POST(req: Request) {
  const { response } = await requireSession();
  if (response) return response;
  const parsed = Schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Payload không hợp lệ" }, { status: 400 });
  const items = await searchMemory(parsed.data.workspaceId, parsed.data.query, parsed.data.limit || 5);
  return NextResponse.json({ items });
}
