import { MasterDraftOutput, compactWhitespace } from "@/lib/master-content-schema";

function getByLabels(text: string, labels: string[]) {
  for (const label of labels) {
    const pattern = new RegExp(`${label}\\s*[:：-]\\s*([^\\n\\r]+)`, "i");
    const match = text.match(pattern);
    if (match?.[1]) return compactWhitespace(match[1]);
  }
  return "";
}

function getMultilineByLabels(text: string, labels: string[]) {
  for (const label of labels) {
    const pattern = new RegExp(`${label}\\s*[:：-]\\s*([\\s\\S]*?)(?=\\n\\s*[A-ZÀ-Ỵa-zà-ỹ0-9 /_().-]{2,45}\\s*[:：-]|$)`, "i");
    const match = text.match(pattern);
    if (match?.[1]) return compactWhitespace(match[1]);
  }
  return "";
}

function guessHashtags(text: string) {
  const hashtags = text.match(/#[\p{L}\p{N}_]+/gu);
  if (hashtags?.length) return Array.from(new Set(hashtags)).join(" ");
  return "";
}

function splitPotentialBlocks(text: string) {
  const raw = String(text || "").trim();
  if (!raw) return [];

  const byChannel = raw
    .split(/(?=\n?\s*(?:Tên kênh|TÊN KÊNH|Kênh|Channel|Page)\s*[:：-])/g)
    .map((block) => block.trim())
    .filter((block) => block.length > 40);

  if (byChannel.length > 1) return byChannel;

  const topicLines = raw.match(/(?:^|\n)\s*(?:Chủ đề|CHỦ ĐỀ|Topic|Hook|Thứ\s*[2-7]|Chủ nhật)\s*[:：-].+/g);
  if (topicLines && topicLines.length > 1) {
    const common = raw.split(topicLines[0])[0] || "";
    return topicLines.map((line) => `${common}\n${line}`.trim());
  }

  return [raw];
}

function inferWeekdayFromText(text: string) {
  const match = text.match(/(Thứ\s*[2-7]|Chủ\s*nhật|Chủ nhật)/i);
  if (!match?.[1]) return "";
  const value = match[1].replace(/\s+/g, " ");
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase().replace("nhật", "nhật");
}

function buildOneItem(text: string, params: { sourceType: string; sourceName?: string; sourceId?: string }, sharedChannelName = "") {
  const lower = text.toLowerCase();
  const channelName =
    getByLabels(text, ["TÊN KÊNH", "Tên kênh", "Kênh", "Channel", "Page"]) ||
    sharedChannelName ||
    "";

  const platform =
    getByLabels(text, ["NỀN TẢNG", "Nền tảng", "Platform"]) ||
    (lower.includes("tiktok") ? "TikTok" : lower.includes("youtube") ? "YouTube" : "Facebook");

  const goal =
    getMultilineByLabels(text, ["MỤC TIÊU", "Mục tiêu", "Goal", "Objective"]) ||
    "Tăng nhận diện và tạo niềm tin với nhóm người đọc mục tiêu";

  const formula =
    getMultilineByLabels(text, ["CÔNG THỨC VIẾT BÀI", "Công thức", "Formula"]) ||
    (lower.includes("tiktok") || lower.includes("reel") || lower.includes("short")
      ? "Hook 3 giây → Nêu nỗi đau → Bẻ hiểu lầm → Tip ngắn → CTA"
      : "Hook → Đồng cảm nỗi đau → Insight → Giải pháp → CTA");

  const contentBucket =
    getByLabels(text, ["CONTENT BUCKET", "Bucket", "Nhóm nội dung"]) ||
    "Giáo dục - Niềm tin - Chuyển đổi";

  const contentPillar =
    getMultilineByLabels(text, ["CONTENT PILLAR", "Pillar", "Trụ cột", "Nhóm chủ đề"]) ||
    "Nội dung chuyên môn dễ hiểu";

  const contentAngle =
    getMultilineByLabels(text, ["CONTENT ANGLE", "Angle", "Góc nhìn"]) ||
    "Gần gũi, thực tế, dễ áp dụng";

  const brandProfile =
    getMultilineByLabels(text, ["PROFILE THƯƠNG HIỆU", "Profile thương hiệu", "BRAND PROFILE", "Hồ sơ thương hiệu", "Định vị"]) ||
    `${channelName || "Kênh"} chia sẻ nội dung chuyên môn theo hướng dễ hiểu, thực tế và có tính ứng dụng.`;

  const audienceProfile =
    getMultilineByLabels(text, ["PROFILE KHÁCH HÀNG", "Profile khách hàng", "CHÂN DUNG KHÁCH HÀNG", "Chân dung người đọc", "AUDIENCE PROFILE", "CUSTOMER PROFILE", "Người đọc"]) ||
    "Người đọc cần thông tin rõ ràng, dễ hiểu, có ví dụ thực tế và một bước hành động cụ thể.";

  const productProfile =
    getMultilineByLabels(text, ["SẢN PHẨM", "Sản phẩm/dịch vụ", "DỊCH VỤ", "PRODUCT PROFILE", "Offer"]) ||
    "Sản phẩm/dịch vụ hoặc giải pháp chính của kênh.";

  const painPoints =
    getMultilineByLabels(text, ["PAIN POINT", "Pain point", "NỖI ĐAU", "Insight", "Vấn đề"]) ||
    "Thiếu thông tin đáng tin cậy, chưa biết bắt đầu từ đâu, dễ bị quá tải bởi nhiều lựa chọn.";

  const toneOfVoice =
    getMultilineByLabels(text, ["GIỌNG VĂN", "Tone of voice", "TONE OF VOICE", "Văn phong"]) ||
    "Chuyên gia, gần gũi, rõ ràng, không phóng đại.";

  const contentTemplate =
    getMultilineByLabels(text, ["MẪU BỐ CỤC", "BỐ CỤC", "Content template", "CONTENT TEMPLATE", "Cấu trúc bài"]) ||
    formula;

  const aiInstructions =
    getMultilineByLabels(text, ["YÊU CẦU AI", "AI INSTRUCTIONS", "Ghi chú AI", "Quy tắc viết", "Nên/không nên"]) ||
    "Bám đúng profile, viết dễ hiểu, tránh thông tin mơ hồ, luôn có CTA rõ ràng.";

  const topic =
    getMultilineByLabels(text, ["CHỦ ĐỀ", "Chủ đề", "TOPIC", "Topic", "HOOK", "Hook", "Mở đầu"]) ||
    text.split(/\r?\n/).find((line) => line.trim().includes("?")) ||
    "Chủ đề cải thiện kết quả bền vững";

  const weekdays =
    getByLabels(text, ["LỊCH THEO THỨ", "Lịch theo thứ", "THỨ ĐĂNG", "Thứ đăng", "NGÀY TRONG TUẦN", "Weekdays"]) ||
    inferWeekdayFromText(text) ||
    "";

  const keyMessage =
    getMultilineByLabels(text, ["KEY MESSAGE", "Thông điệp chính", "Thông điệp"]) ||
    "Nội dung cần giúp người đọc hiểu đúng vấn đề và có một bước hành động rõ ràng.";

  const cta =
    getByLabels(text, ["CTA", "Call to action", "Kêu gọi hành động"]) ||
    "Theo dõi kênh để nhận thêm nội dung hữu ích.";

  const hashtag =
    getByLabels(text, ["HASHTAG", "Hashtag"]) ||
    guessHashtags(text) ||
    "#content #ai #marketing";

  const item: MasterDraftOutput = {
    channel_name: channelName || "Kênh mới cần đặt tên",
    platform,
    goal,
    formula,
    content_bucket: contentBucket,
    content_pillar: contentPillar,
    content_angle: contentAngle,
    brand_profile: brandProfile,
    audience_profile: audienceProfile,
    product_profile: productProfile,
    pain_points: painPoints,
    tone_of_voice: toneOfVoice,
    content_template: contentTemplate,
    ai_instructions: aiInstructions,
    hook: topic,
    topic,
    weekdays,
    key_message: keyMessage,
    detailed_content: text.slice(0, 1500),
    cta,
    hashtag,
    source_type: params.sourceType,
    source_name: params.sourceName || "",
    source_id: params.sourceId || "",
    confidence_score: channelName ? 0.82 : 0.64,
    status: "pending_review",
    version: 1,
    raw_summary: text.slice(0, 500),
    missing_fields: channelName ? [] : ["channel_name"],
    source_excerpt: text.slice(0, 500),
  };

  return item;
}

export function analyzeMasterTextLocally(params: {
  text: string;
  sourceType: string;
  sourceName?: string;
  sourceId?: string;
}): MasterDraftOutput[] {
  const text = String(params.text || "").trim();
  const blocks = splitPotentialBlocks(text);
  const sharedChannelName = getByLabels(text, ["TÊN KÊNH", "Tên kênh", "Kênh", "Channel", "Page"]);
  return blocks.map((block) => buildOneItem(block, params, sharedChannelName));
}
