export type MasterContentLike = {
  channel_name?: string;
  channel?: string;
  page?: string;
  goal?: string;
  content_pillar?: string;
  pillar?: string;
  content_angle?: string;
  angle?: string;
  brand_profile?: string;
  audience_profile?: string;
  product_profile?: string;
  pain_points?: string;
  tone_of_voice?: string;
  content_template?: string;
  ai_instructions?: string;
  hook?: string;
  topic?: string;
  key_message?: string;
  detailed_content?: string;
  weekdays?: string;
  weekday?: string;
  days?: string;
  status?: string;
  source_type?: string;
  source?: string;
};

export const WEEKDAY_OPTIONS = [
  { value: "mon", label: "Thứ 2", jsDay: 1, aliases: ["thu 2", "thứ 2", "t2", "mon", "monday", "2"] },
  { value: "tue", label: "Thứ 3", jsDay: 2, aliases: ["thu 3", "thứ 3", "t3", "tue", "tuesday", "3"] },
  { value: "wed", label: "Thứ 4", jsDay: 3, aliases: ["thu 4", "thứ 4", "t4", "wed", "wednesday", "4"] },
  { value: "thu", label: "Thứ 5", jsDay: 4, aliases: ["thu 5", "thứ 5", "t5", "thursday", "5"] },
  { value: "fri", label: "Thứ 6", jsDay: 5, aliases: ["thu 6", "thứ 6", "t6", "fri", "friday", "6"] },
  { value: "sat", label: "Thứ 7", jsDay: 6, aliases: ["thu 7", "thứ 7", "t7", "sat", "saturday", "7"] },
  { value: "sun", label: "Chủ nhật", jsDay: 0, aliases: ["chu nhat", "chủ nhật", "cn", "sun", "sunday", "8", "0"] },
] as const;

function normalizeText(value: string) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseWeekdays(value: unknown): string[] {
  const raw = Array.isArray(value) ? value.join(",") : String(value || "");
  if (!raw.trim()) return [];

  const normalizedRaw = normalizeText(raw);
  const found = new Set<string>();

  WEEKDAY_OPTIONS.forEach((option) => {
    const matched = option.aliases.some((alias) => {
      const normalizedAlias = normalizeText(alias);
      return normalizedRaw.split(" ").includes(normalizedAlias) || normalizedRaw.includes(normalizedAlias);
    });

    if (matched) found.add(option.value);
  });

  return WEEKDAY_OPTIONS.filter((option) => found.has(option.value)).map((option) => option.value);
}

export function formatWeekdays(value: unknown) {
  const values = parseWeekdays(value);
  if (!values.length) return "Chưa set";
  return WEEKDAY_OPTIONS.filter((option) => values.includes(option.value)).map((option) => option.label).join(", ");
}

export function toggleWeekdayValue(current: unknown, weekday: string) {
  const set = new Set(parseWeekdays(current));
  if (set.has(weekday)) set.delete(weekday);
  else set.add(weekday);
  return WEEKDAY_OPTIONS.filter((option) => set.has(option.value)).map((option) => option.label).join(", ");
}

export function getChannelName(item: MasterContentLike) {
  return String(item.channel_name || item.channel || item.page || "Chưa phân kênh").trim() || "Chưa phân kênh";
}

export function getMasterTopic(item: MasterContentLike) {
  return String(item.hook || item.topic || item.key_message || "").trim();
}

export function getMasterStatus(item: MasterContentLike) {
  return String(item.status || "approved").trim() || "approved";
}

export function getMasterSource(item: MasterContentLike) {
  return String(item.source_type || item.source || "sheet").trim() || "sheet";
}

export function groupMasterItemsByChannel<T extends MasterContentLike>(items: T[]) {
  const map = new Map<string, T[]>();

  items.forEach((item) => {
    const channel = getChannelName(item);
    if (!map.has(channel)) map.set(channel, []);
    map.get(channel)?.push(item);
  });

  return Array.from(map.entries()).map(([channel, rows]) => ({ channel, rows }));
}


export function getMasterProfileSummary(item: MasterContentLike) {
  const parts = [
    item.audience_profile ? `Khách hàng: ${String(item.audience_profile).trim()}` : "",
    item.product_profile ? `Sản phẩm: ${String(item.product_profile).trim()}` : "",
    item.pain_points ? `Nỗi đau: ${String(item.pain_points).trim()}` : "",
    item.tone_of_voice ? `Giọng văn: ${String(item.tone_of_voice).trim()}` : "",
  ].filter(Boolean);

  return parts.join(" | ");
}
