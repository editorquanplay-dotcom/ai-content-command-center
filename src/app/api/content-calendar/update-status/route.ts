import { NextRequest, NextResponse } from "next/server";
import { google } from "googleapis";

const SPREADSHEET_ID =
  process.env.CONTENT_SHEET_ID ||
  process.env.MASTER_CONTENT_SHEET_ID ||
  process.env.GOOGLE_SHEET_ID ||
  "";

const CALENDAR_SHEET_NAME =
  process.env.CONTENT_CALENDAR_SHEET_NAME ||
  process.env.CONTENT_SHEET_NAME ||
  "Calendar page";

function getServiceAccountEmail() {
  return (
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL ||
    process.env.GOOGLE_CLIENT_EMAIL ||
    process.env.GOOGLE_SHEETS_CLIENT_EMAIL ||
    ""
  );
}

function getPrivateKey() {
  const key =
    process.env.GOOGLE_PRIVATE_KEY ||
    process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY ||
    process.env.GOOGLE_SHEETS_PRIVATE_KEY ||
    "";

  return key.replace(/\\n/g, "\n");
}

async function getSheetsClient() {
  if (!SPREADSHEET_ID) {
    throw new Error("Thiếu CONTENT_SHEET_ID hoặc GOOGLE_SHEET_ID trong .env.");
  }

  if (!getServiceAccountEmail() || !getPrivateKey()) {
    throw new Error("Thiếu Google Service Account env.");
  }

  const auth = new google.auth.JWT({
    email: getServiceAccountEmail(),
    key: getPrivateKey(),
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  await auth.authorize();

  return google.sheets({
    version: "v4",
    auth,
  });
}

function normalize(value: unknown) {
  return String(value || "").trim();
}

function findColumnIndex(headers: string[], names: string[]) {
  const lowerHeaders = headers.map((item) => item.toLowerCase().trim());

  for (const name of names) {
    const index = lowerHeaders.indexOf(name.toLowerCase().trim());
    if (index >= 0) return index;
  }

  return -1;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));

    const id = normalize(body.id);
    const postId = normalize(body.post_id);
    const status = normalize(body.status) || "posted";
    const publishedAt = normalize(body.published_at) || new Date().toISOString();
    const externalPostId = normalize(body.external_post_id);
    const publishedUrl = normalize(body.published_url);

    if (!id && !postId) {
      return NextResponse.json(
        {
          ok: false,
          error: "Thiếu id hoặc post_id để cập nhật trạng thái.",
        },
        { status: 400 },
      );
    }

    const sheets = await getSheetsClient();

    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${CALENDAR_SHEET_NAME}'!A1:ZZ`,
    });

    const rows = res.data.values || [];

    if (rows.length === 0) {
      throw new Error(`Sheet calendar "${CALENDAR_SHEET_NAME}" chưa có dữ liệu.`);
    }

    const headers = rows[0].map((item: string) => String(item || "").trim());

    const idCol = findColumnIndex(headers, ["id", "content_id"]);
    const postIdCol = findColumnIndex(headers, ["post_id", "Post ID", "mã bài", "ma_bai"]);
    const statusCol = findColumnIndex(headers, ["status", "trạng thái", "trang_thai"]);
    const updatedAtCol = findColumnIndex(headers, ["updated_at", "updated at", "cập nhật", "cap_nhat"]);
    const statusFbCol = findColumnIndex(headers, ["status_fb", "fb_status", "facebook_status"]);
    const statusTiktokCol = findColumnIndex(headers, ["status_tiktok", "tiktok_status"]);
    const statusYtbCol = findColumnIndex(headers, ["status_ytb", "youtube_status", "ytb_status"]);
    const linkPostFbCol = findColumnIndex(headers, ["link_post_fb", "Link Post", "link post", "post_url", "published_url"]);
    const externalPostIdCol = findColumnIndex(headers, ["external_post_id", "facebook_post_id", "published_post_id"]);

    if (statusCol < 0) {
      throw new Error(`Không tìm thấy cột status/trạng thái trong sheet calendar "${CALENDAR_SHEET_NAME}".`);
    }

    let rowIndex = -1;

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];

      const rowId = idCol >= 0 ? normalize(row[idCol]) : "";
      const rowPostId = postIdCol >= 0 ? normalize(row[postIdCol]) : "";

      if ((id && rowId === id) || (postId && rowPostId === postId) || (postId && rowId === postId)) {
        rowIndex = i;
        break;
      }
    }

    if (rowIndex < 0) {
      throw new Error(`Không tìm thấy dòng cần cập nhật trong Calendar theo id/post_id: ${id || postId}`);
    }

    const nextRow = [...rows[rowIndex]];

    nextRow[statusCol] = status;

    if (updatedAtCol >= 0) nextRow[updatedAtCol] = publishedAt;
    if (statusFbCol >= 0) nextRow[statusFbCol] = "posted";
    if (statusTiktokCol >= 0) nextRow[statusTiktokCol] = "posted";
    if (statusYtbCol >= 0) nextRow[statusYtbCol] = "posted";
    if (linkPostFbCol >= 0 && publishedUrl) nextRow[linkPostFbCol] = publishedUrl;
    if (externalPostIdCol >= 0 && externalPostId) nextRow[externalPostIdCol] = externalPostId;

    const sheetRowNumber = rowIndex + 1;

    await sheets.spreadsheets.values.update({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${CALENDAR_SHEET_NAME}'!A${sheetRowNumber}:ZZ${sheetRowNumber}`,
      valueInputOption: "RAW",
      requestBody: {
        values: [nextRow],
      },
    });

    return NextResponse.json({
      ok: true,
      message: `Đã cập nhật status=${status} vào sheet calendar "${CALENDAR_SHEET_NAME}".`,
      sheet: CALENDAR_SHEET_NAME,
      row: sheetRowNumber,
      status,
      updated_at: publishedAt,
      external_post_id: externalPostId,
      published_url: publishedUrl,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 },
    );
  }
}
