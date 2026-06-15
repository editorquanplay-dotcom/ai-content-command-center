import { firstValue, readGoogleSheetCsvByGid, readGoogleSheetCsvByName, SheetObjectRow } from "@/lib/google-sheet-csv";
import { ContentChannel } from "@/lib/content-studio-schema";
import { isChannelGroupLabel, normalizeChannelKey, normalizeChannelName, uniqueChannels } from "@/lib/content-channel-options";

export type ChannelSetting = {
  name: string;
  platform: string;
  channelId: string;
  pageId: string;
  tokenHint: string;
  hasToken: boolean;
  hasId: boolean;
  hasCookie: boolean;
  tokenStatus: string;
  idStatus: string;
  cookieStatus: string;
  cookieHint: string;
  missingFields: string[];
  sheetName: string;
  group: string;
  active: boolean;
  source: string;
  raw: SheetObjectRow;
};

function normalizePlatform(value: string, name = "") {
  const raw = `${value || ""} ${name || ""}`.toLowerCase();

  if (raw.includes("youtube") || raw.includes("ytb")) return "youtube";
  if (raw.includes("tiktok") || raw.includes("tik tok") || raw.includes("reel") || raw.includes("short")) return "tiktok";
  if (raw.includes("linkedin")) return "linkedin";
  if (raw.includes("cá nhân") || raw.includes("ca nhan") || raw.includes("profile")) return "facebook_profile";
  if (raw.includes("facebook") || raw.includes("fanpage") || raw.includes("trang")) return "facebook_page";
  return value || "";
}

function guessGroup(platform: string, name = "") {
  const key = normalizeChannelKey(`${platform} ${name}`);
  if (key.includes("youtube") || key.includes("ytb")) return "YouTube";
  if (key.includes("tiktok") || key.includes("reel") || key.includes("short")) return "TikTok / Reels";
  if (key.includes("linkedin")) return "LinkedIn";
  if (key.includes("ca_nhan") || key.includes("profile")) return "Facebook cá nhân";
  if (key.includes("facebook") || key.includes("fanpage") || key.includes("page")) return "Fanpage";
  return "Kênh đăng";
}

function normalizeActive(value: string) {
  const key = normalizeChannelKey(value);
  if (!key) return true;
  return !["false", "0", "no", "khong", "inactive", "off", "ngung", "an"].includes(key);
}

function maskToken(token: string) {
  const value = String(token || "").trim();
  if (!value) return "";
  if (value.length <= 12) return "********";
  return `${value.slice(0, 6)}...${value.slice(-4)}`;
}

function getName(row: SheetObjectRow) {
  return firstValue(row, [
    "Tên kênh",
    "TÊN KÊNH",
    "ten kenh",
    "ten_kenh",
    "channel_name",
    "channel",
    "page",
    "name",
    "Tên Page",
    "Page",
  ]);
}

function getPlatform(row: SheetObjectRow, name: string) {
  return normalizePlatform(
    firstValue(row, [
      "Nền tảng",
      "NỀN TẢNG",
      "nen tang",
      "nen_tang",
      "platform",
      "Loại kênh",
      "loai kenh",
      "type",
    ]),
    name
  );
}

function getId(row: SheetObjectRow) {
  return firstValue(row, [
    "ID",
    "Id",
    "id",
    "Page ID",
    "page_id",
    "channel_id",
    "Channel ID",
    "facebook_page_id",
    "object_id",
    "social_id",
  ]);
}

function getToken(row: SheetObjectRow) {
  return firstValue(row, [
    "Token",
    "token",
    "ACCESS_TOKEN",
    "access_token",
    "page_token",
    "Page Token",
    "long_lived_token",
    "refresh_token",
    "credential",
    "credentials",
  ]);
}

function getCookie(row: SheetObjectRow) {
  return firstValue(row, [
    "Cookie",
    "cookie",
    "COOKIE",
    "session_cookie",
    "session",
    "curl_cookie",
  ]);
}

function getSheetName(row: SheetObjectRow, name: string) {
  return firstValue(row, [
    "Sheet",
    "sheet",
    "sheet_name",
    "Tên sheet",
    "ten sheet",
    "Tab",
    "tab",
    "page",
    "channel_name",
  ]) || name;
}

function normalizeChannel(row: SheetObjectRow, source: string): ChannelSetting | null {
  const name = normalizeChannelName(getName(row));
  if (!name || isChannelGroupLabel(name)) return null;

  const platform = getPlatform(row, name);
  const id = normalizeChannelName(getId(row));
  const token = String(getToken(row) || "").trim();
  const cookie = String(getCookie(row) || "").trim();
  const active = normalizeActive(firstValue(row, ["active", "Active", "status", "trạng thái", "trang thai"]));
  if (!active) return null;

  const hasId = Boolean(id);
  const hasToken = Boolean(token);
  const hasCookie = Boolean(cookie);

  // Cookie-based platforms (facebook_profile, tiktok) need cookie, not token
  const isCookiePlatform = platform === "facebook_profile" || platform === "tiktok";
  const missingFields: string[] = [];
  if (!hasId && !isCookiePlatform) missingFields.push("id");
  if (!hasToken && !isCookiePlatform) missingFields.push("token");
  if (isCookiePlatform && !hasCookie && !hasToken) missingFields.push("cookie");

  return {
    name,
    platform,
    channelId: id,
    pageId: id,
    tokenHint: maskToken(token),
    hasToken,
    hasId,
    hasCookie,
    tokenStatus: hasToken ? "provided" : "missing",
    idStatus: hasId ? "provided" : "missing",
    cookieStatus: hasCookie ? "provided" : "missing",
    cookieHint: hasCookie ? `${cookie.slice(0, 20)}...` : "",
    missingFields,
    sheetName: normalizeChannelName(getSheetName(row, name)),
    group: guessGroup(platform, name),
    active: true,
    source,
    raw: row,
  };
}

function dedupeSettings(settings: ChannelSetting[]) {
  const seen = new Set<string>();
  const result: ChannelSetting[] = [];

  for (const item of settings) {
    const key = normalizeChannelKey(item.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }

  return result;
}

export function channelSettingsToContentChannels(settings: ChannelSetting[]): ContentChannel[] {
  return uniqueChannels(settings.map((item) => ({
    channel_name: item.name,
    page: item.name,
    platform: item.platform,
    group: item.group,
    active: item.active,
    id: item.channelId,
    channel_id: item.channelId,
    page_id: item.pageId,
    sheet_name: item.sheetName,
    token_status: item.tokenStatus,
    token_masked: item.tokenHint,
    has_token: item.hasToken,
    has_id: item.hasId,
    missing_fields: item.missingFields,
    needs_update: item.missingFields.length > 0,
  })));
}

export async function getChannelSettingsFromSheet() {
  const sheetId = process.env.CONTENT_SHEET_ID;
  const sheetName = process.env.CHANNEL_SETTINGS_SHEET_NAME || "Quản lý Page";
  const gid = process.env.CHANNEL_SETTINGS_SHEET_GID || "";

  if (!sheetId) throw new Error("Missing CONTENT_SHEET_ID in .env");

  const errors: string[] = [];
  const attempts: Array<{ source: string; read: () => Promise<SheetObjectRow[]> }> = [];

  if (gid) {
    attempts.push({
      source: `gid:${gid}`,
      read: () => readGoogleSheetCsvByGid(sheetId, gid),
    });
  }

  if (sheetName) {
    attempts.push({
      source: `sheet:${sheetName}`,
      read: () => readGoogleSheetCsvByName(sheetId, sheetName),
    });
  }

  for (const attempt of attempts) {
    try {
      const rows = await attempt.read();
      const settings = dedupeSettings(
        rows
          .map((row) => normalizeChannel(row, attempt.source))
          .filter(Boolean) as ChannelSetting[]
      );

      if (settings.length > 0) {
        return {
          ok: true,
          source: attempt.source,
          total: settings.length,
          items: settings,
        };
      }

      errors.push(`${attempt.source}: no valid channel rows`);
    } catch (error) {
      errors.push(`${attempt.source}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  throw new Error(errors.join(" | ") || "Cannot read channel settings sheet");
}
