import { firstValue, readGoogleSheetCsvByGid, SheetObjectRow } from "@/lib/google-sheet-csv";

export type ContentLibraryItem = {
  postId: string;
  page: string;
  platform: string;
  scheduleDate: string;
  scheduleTime: string;
  status: string;
  format: string;
  updatedAt: string;
  facebookContent: string;
  tiktokContent: string;
  youtubeTitle: string;
  youtubeDescription: string;
  mediaUrl: string;
  designerBrief: string;
  linkFacebook: string;
  linkTiktok: string;
  linkYoutube: string;
  sourceFlow: string;
  mainContent: string;
  publicLink: string;
  statusLabel: string;
  raw: SheetObjectRow;
};

export function getStatusLabel(status: string) {
  const value = String(status || "").toLowerCase().trim();
  if (["draft", "draf", "nhap", "nháp"].includes(value)) return "Draft";
  if (["ai_generated", "generated"].includes(value)) return "AI Generated";
  if (["waiting_review", "cho duyet", "chờ duyệt"].includes(value)) return "Chờ duyệt";
  if (["approved", "duyet", "đã duyệt", "da duyet"].includes(value)) return "Đã duyệt";
  if (["scheduled", "len lich", "lên lịch"].includes(value)) return "Đã lên lịch";
  if (["publishing", "dang dang", "đang đăng"].includes(value)) return "Đang đăng";
  if (["posted", "done", "posted_done", "đã đăng", "da dang"].includes(value)) return "Đã đăng";
  if (["failed", "error", "loi", "lỗi"].includes(value)) return "Lỗi";
  return status || "Chưa có trạng thái";
}

function normalizeContentRow(row: SheetObjectRow): ContentLibraryItem {
  const youtubeTitle = firstValue(row, ["title_log_ytb", "youtube_title", "title_youtube"]);
  const youtubeDescription = firstValue(row, ["message_log_ytb", "youtube_description", "description_youtube"]);
  const tiktokContent = firstValue(row, ["message_log_Tiktok", "message_log_tiktok", "tiktok_content"]);
  const facebookContent = firstValue(row, ["message_log", "detailed_content", "content"]);
  const mainContent = [youtubeTitle, youtubeDescription].filter(Boolean).join("\n\n") || tiktokContent || facebookContent;
  const linkFacebook = firstValue(row, ["link_post_fb", "facebook_post_url", "url_facebook"]);
  const linkTiktok = firstValue(row, ["link_post_tiktok", "url_tiktok"]);
  const linkYoutube = firstValue(row, ["link_post_ytb", "url_youtube", "url_youtube_shorts"]);
  const status = firstValue(row, ["status", "trạng thái", "trang_thai"]);

  return {
    postId: firstValue(row, ["post_id", "Post ID", "POST ID"]),
    page: firstValue(row, ["page", "channel_name", "TÊN KÊNH", "ten_kenh"]),
    platform: firstValue(row, ["nền tảng", "nen_tang", "platform", "platform_name"]),
    scheduleDate: firstValue(row, ["lịch_đăng", "lich_dang", "schedule_date"]),
    scheduleTime: firstValue(row, ["time_post", "schedule_time"]),
    status,
    format: firstValue(row, ["định_dạng", "dinh_dang", "format", "content_type"]),
    updatedAt: firstValue(row, ["updated_at", "Update", "updated"]),
    facebookContent,
    tiktokContent,
    youtubeTitle,
    youtubeDescription,
    mediaUrl: firstValue(row, ["result_link", "media_url", "link_media", "url_media"]),
    designerBrief: firstValue(row, ["designer_brief", "brief_media", "media_brief"]),
    linkFacebook,
    linkTiktok,
    linkYoutube,
    sourceFlow: firstValue(row, ["source_flow", "flow"]),
    mainContent,
    publicLink: linkFacebook || linkTiktok || linkYoutube,
    statusLabel: getStatusLabel(status),
    raw: row,
  };
}

export function isContentSheetConfigured() {
  return Boolean(process.env.CONTENT_SHEET_ID);
}

export async function getContentLibraryFromSheet() {
  const sheetId = process.env.CONTENT_SHEET_ID;
  const gid = process.env.CONTENT_CALENDAR_GID || "0";

  if (!sheetId) return [];

  const rows = await readGoogleSheetCsvByGid(sheetId, gid);
  return rows.map(normalizeContentRow).filter((item) => item.postId || item.page || item.mainContent);
}

export function getContentLibraryStats(items: ContentLibraryItem[]) {
  return {
    total: items.length,
    draft: items.filter((item) => item.statusLabel === "Draft").length,
    waitingReview: items.filter((item) => item.statusLabel === "Chờ duyệt").length,
    approved: items.filter((item) => item.statusLabel === "Đã duyệt").length,
    scheduled: items.filter((item) => item.statusLabel === "Đã lên lịch").length,
    posted: items.filter((item) => item.statusLabel === "Đã đăng").length,
    failed: items.filter((item) => item.statusLabel === "Lỗi").length,
  };
}
