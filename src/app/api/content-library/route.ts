import { NextResponse } from "next/server";
import { getContentLibraryFromSheet, getContentLibraryStats, isContentSheetConfigured } from "@/lib/content-library";

export const dynamic = "force-dynamic";

function contains(value: string, keyword: string) {
  return String(value || "").toLowerCase().includes(keyword.toLowerCase());
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const q = url.searchParams.get("q") || "";
    const status = url.searchParams.get("status") || "";
    const platform = url.searchParams.get("platform") || "";
    const page = url.searchParams.get("page") || "";
    const limit = Number(url.searchParams.get("limit") || "300");
    const setupRequired = !isContentSheetConfigured();

    const rows = await getContentLibraryFromSheet();
    let filtered = rows;

    if (q) {
      filtered = filtered.filter((item) => [
        item.postId,
        item.page,
        item.platform,
        item.status,
        item.format,
        item.mainContent,
        item.designerBrief,
      ].some((field) => contains(field, q)));
    }

    if (status) filtered = filtered.filter((item) => contains(item.status, status) || contains(item.statusLabel, status));
    if (platform) filtered = filtered.filter((item) => contains(item.platform, platform));
    if (page) filtered = filtered.filter((item) => contains(item.page, page));

    const filters = {
      pages: Array.from(new Set(rows.map((item) => item.page).filter(Boolean))),
      platforms: Array.from(new Set(rows.map((item) => item.platform).filter(Boolean))),
      statuses: Array.from(new Set(rows.map((item) => item.statusLabel).filter(Boolean))),
    };

    return NextResponse.json({
      ok: true,
      setupRequired,
      warning: setupRequired ? "Thiếu CONTENT_SHEET_ID trong .env nên Kho nội dung đang hiển thị dữ liệu rỗng." : "",
      stats: { ...getContentLibraryStats(rows), filtered: filtered.length },
      filters,
      items: filtered.slice(0, limit),
    });
  } catch (error) {
    console.error("CONTENT_LIBRARY_ERROR", error);
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Cannot read content library" }, { status: 500 });
  }
}
