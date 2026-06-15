import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/http";

export async function GET() {
  const { response } = await requireSession();
  if (response) return response;
  const leads = await prisma.cRMLead.findMany({ orderBy: { updatedAt: "desc" }, take: 200 });
  const stages = leads.reduce<Record<string, number>>((acc, lead) => {
    acc[lead.stage] = (acc[lead.stage] || 0) + 1;
    return acc;
  }, {});
  return NextResponse.json({ stages, leads });
}
