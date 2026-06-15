/**
 * Google Sheet wrapper mẫu.
 * Bản production nên dùng Google Service Account hoặc OAuth user consent,
 * sau đó dùng googleapis package để append/update theo post_id.
 */
export type SheetRow = {
  post_id: string;
  workspace_id: string;
  platform: string;
  channel_name?: string;
  topic: string;
  caption: string;
  status: string;
  scheduled_time?: string;
  published_time?: string;
  published_url?: string;
  error_message?: string;
};

export async function upsertContentStatusToSheet(_row: SheetRow) {
  // Placeholder: thực tế gọi Google Sheets API hoặc gọi n8n Google Sheets node.
  return { ok: true, mode: "placeholder" };
}
