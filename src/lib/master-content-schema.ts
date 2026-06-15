export type MasterContentInput = {
  record_id?: string;
  row_number?: number;
  channel_name?: string;
  platform?: string;
  goal?: string;
  formula?: string;
  content_bucket?: string;
  content_pillar?: string;
  content_angle?: string;
  brand_profile?: string;
  audience_profile?: string;
  product_profile?: string;
  pain_points?: string;
  tone_of_voice?: string;
  content_template?: string;
  ai_instructions?: string;
  hook?: string;
  topic?: string;
  weekdays?: string;
  key_message?: string;
  detailed_content?: string;
  cta?: string;
  hashtag?: string;
  source_type?: string;
  source_name?: string;
  source_id?: string;
  confidence_score?: number;
  status?: string;
  version?: number;
  raw_summary?: string;
};

export type MasterDraftOutput = MasterContentInput & {
  missing_fields?: string[];
  source_excerpt?: string;
};

export function normalizeKey(value: string) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function compactWhitespace(value: string) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

export function parseCsv(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let insideQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    const next = csvText[i + 1];

    if (char === '"' && insideQuotes && next === '"') {
      cell += '"';
      i++;
      continue;
    }

    if (char === '"') {
      insideQuotes = !insideQuotes;
      continue;
    }

    if (char === "," && !insideQuotes) {
      row.push(cell);
      cell = "";
      continue;
    }

    if ((char === "\n" || char === "\r") && !insideQuotes) {
      if (char === "\r" && next === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((item) => item.trim() !== "")) rows.push(row);
      row = [];
      continue;
    }

    cell += char;
  }

  row.push(cell);
  if (row.some((item) => item.trim() !== "")) rows.push(row);
  return rows;
}

export function rowsToObjects(rows: string[][]) {
  if (rows.length < 2) return [];

  const headers = rows[0].map((item) => String(item || "").trim());

  return rows.slice(1).map((values, index) => {
    const row: Record<string, string> = { __row_number: String(index + 2) };

    headers.forEach((header, colIndex) => {
      if (!header) return;
      row[header] = String(values[colIndex] || "").trim();
    });

    return row;
  });
}

export function firstValue(row: Record<string, string>, keys: string[]) {
  for (const key of keys) {
    if (row[key] !== undefined && String(row[key]).trim() !== "") {
      return String(row[key]).trim();
    }

    const normalized = normalizeKey(key);
    const foundKey = Object.keys(row).find((item) => normalizeKey(item) === normalized);

    if (foundKey && String(row[foundKey]).trim() !== "") {
      return String(row[foundKey]).trim();
    }
  }

  return "";
}

export function sheetRowToMasterItem(row: Record<string, string>): MasterContentInput {
  return {
    row_number: Number(row.__row_number || 0),
    record_id: firstValue(row, ["RECORD_ID", "record_id"]),
    channel_name: firstValue(row, ["TÊN KÊNH", "TEN KENH", "channel_name", "channel"]),
    platform: firstValue(row, ["NỀN TẢNG", "NEN TANG", "platform"]),
    goal: firstValue(row, ["MỤC TIÊU", "MUC TIEU", "goal"]),
    formula: firstValue(row, ["CÔNG THỨC VIẾT BÀI", "CONG THUC VIET BAI", "formula"]),
    content_bucket: firstValue(row, ["CONTENT BUCKET", "content_bucket", "bucket"]),
    content_pillar: firstValue(row, ["CONTENT PILLAR", "content_pillar", "pillar"]),
    content_angle: firstValue(row, ["CONTENT ANGLE", "content_angle", "angle"]),
    brand_profile: firstValue(row, ["BRAND PROFILE", "HỒ SƠ THƯƠNG HIỆU", "HO SO THUONG HIEU", "brand_profile"]),
    audience_profile: firstValue(row, ["AUDIENCE PROFILE", "CHÂN DUNG KHÁCH HÀNG", "CHAN DUNG KHACH HANG", "CUSTOMER PROFILE", "customer_profile", "audience_profile"]),
    product_profile: firstValue(row, ["PRODUCT PROFILE", "HỒ SƠ SẢN PHẨM", "HO SO SAN PHAM", "product_profile"]),
    pain_points: firstValue(row, ["PAIN POINTS", "NỖI ĐAU", "NOI DAU", "pain_points"]),
    tone_of_voice: firstValue(row, ["TONE OF VOICE", "GIỌNG VĂN", "GIONG VAN", "tone_of_voice"]),
    content_template: firstValue(row, ["CONTENT TEMPLATE", "MẪU BỐ CỤC", "MAU BO CUC", "BỐ CỤC", "BO CUC", "content_template"]),
    ai_instructions: firstValue(row, ["AI INSTRUCTIONS", "YÊU CẦU AI", "YEU CAU AI", "GHI CHÚ AI", "GHI CHU AI", "ai_instructions"]),
    hook: firstValue(row, ["CHỦ ĐỀ", "CHU DE", "TOPIC", "topic", "HOOK", "hook"]),
    topic: firstValue(row, ["CHỦ ĐỀ", "CHU DE", "TOPIC", "topic", "HOOK", "hook"]),
    weekdays: firstValue(row, ["THỨ ĐĂNG", "THU DANG", "NGÀY TRONG TUẦN", "NGAY TRONG TUAN", "WEEKDAYS", "weekdays", "days"]),
    key_message: firstValue(row, ["KEY MESSAGE", "key_message"]),
    detailed_content: firstValue(row, ["DETAILED CONTENT", "detailed_content"]),
    cta: firstValue(row, ["CTA", "cta"]),
    hashtag: firstValue(row, ["HASHTAG", "hashtag"]),
    source_type: firstValue(row, ["SOURCE_TYPE", "source_type"]),
    source_name: firstValue(row, ["SOURCE_NAME", "source_name"]),
    source_id: firstValue(row, ["SOURCE_ID", "source_id"]),
    confidence_score: Number(firstValue(row, ["CONFIDENCE_SCORE", "confidence_score"]) || 0),
    status: firstValue(row, ["STATUS", "status"]) || "approved",
    version: Number(firstValue(row, ["VERSION", "version"]) || 1),
    raw_summary: firstValue(row, ["RAW_SUMMARY", "raw_summary"]),
  };
}

export function validateMasterItem(item: MasterContentInput) {
  const missing: string[] = [];

  // V5.2: Master Content có thể là dòng profile/kênh cha hoặc dòng chủ đề con.
  // Vì vậy không bắt buộc phải có goal/pillar/angle/topic/key_message khi người dùng chỉ sửa profile kênh.
  // Những trường này chỉ là dữ liệu khuyến nghị để AI viết tốt hơn, không được chặn thao tác Lưu/Xóa.
  if (!item.channel_name) missing.push("channel_name");

  return { ok: missing.length === 0, missing };
}

export function normalizeMasterItem(item: MasterContentInput): MasterContentInput {
  return {
    ...item,
    channel_name: compactWhitespace(item.channel_name || ""),
    platform: compactWhitespace(item.platform || ""),
    goal: compactWhitespace(item.goal || ""),
    formula: compactWhitespace(item.formula || ""),
    content_bucket: compactWhitespace(item.content_bucket || ""),
    content_pillar: compactWhitespace(item.content_pillar || ""),
    content_angle: compactWhitespace(item.content_angle || ""),
    brand_profile: String(item.brand_profile || "").trim(),
    audience_profile: String(item.audience_profile || "").trim(),
    product_profile: String(item.product_profile || "").trim(),
    pain_points: String(item.pain_points || "").trim(),
    tone_of_voice: compactWhitespace(item.tone_of_voice || ""),
    content_template: String(item.content_template || "").trim(),
    ai_instructions: String(item.ai_instructions || "").trim(),
    hook: compactWhitespace(item.hook || item.topic || ""),
    topic: compactWhitespace(item.topic || item.hook || ""),
    weekdays: compactWhitespace(item.weekdays || ""),
    key_message: compactWhitespace(item.key_message || ""),
    detailed_content: String(item.detailed_content || "").trim(),
    cta: compactWhitespace(item.cta || ""),
    hashtag: compactWhitespace(item.hashtag || ""),
    source_type: compactWhitespace(item.source_type || ""),
    source_name: compactWhitespace(item.source_name || ""),
    source_id: compactWhitespace(item.source_id || ""),
    status: compactWhitespace(item.status || "pending_review"),
    version: Number(item.version || 1),
    confidence_score: Number(item.confidence_score || 0),
  };
}
