import { NextResponse } from "next/server";
import { getContentLibraryFromSheet, getContentLibraryStats } from "@/lib/content-library";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const items = await getContentLibraryFromSheet();
    const stats = getContentLibraryStats(items);
    const byPlatform = items.reduce<Record<string, number>>((acc, item) => {
      const key = item.platform || "unknown";
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});
    const byPage = items.reduce<Record<string, number>>((acc, item) => {
      const key = item.page || "unknown";
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});

    return NextResponse.json({ ok: true, stats, byPlatform, byPage, recent: items.slice(0, 20) });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Cannot read dashboard summary" }, { status: 500 });
  }
}