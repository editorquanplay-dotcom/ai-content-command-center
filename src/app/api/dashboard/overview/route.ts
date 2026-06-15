import { NextResponse } from "next/server";
import { getDashboardOverview } from "@/lib/dashboard";

export const dynamic = "force-dynamic";

export async function GET() {
  const data = await getDashboardOverview();
  return NextResponse.json(data);
}
