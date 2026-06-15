"use client";

import { useEffect } from "react";
import { formatWeekdays, parseWeekdays, toggleWeekdayValue, WEEKDAY_OPTIONS } from "@/lib/master-content-ui";

export type MasterItem = {
  id?: string;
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
  confidence_score?: number;
  status?: string;
  source_type?: string;
  source_name?: string;
  source_id?: string;
  raw_summary?: string;
};

type Props = {
  item: MasterItem;
  saving?: boolean;
  onCancel: () => void;
  onSave: () => void;
  onChange: (key: keyof MasterItem, value: string) => void;
};

const EDIT_FIELDS: Array<{ key: keyof MasterItem; label: string; type?: "input" | "textarea" | "weekdays"; hint?: string }> = [
  { key: "channel_name", label: "Kênh", type: "input" },
  { key: "platform", label: "Nền tảng", type: "input" },
  { key: "goal", label: "Mục tiêu", type: "textarea" },
  { key: "formula", label: "Công thức viết bài", type: "textarea" },
  { key: "content_bucket", label: "Content Bucket", type: "input" },
  { key: "content_pillar", label: "Pillar", type: "textarea" },
  { key: "content_angle", label: "Angle", type: "textarea" },
  { key: "brand_profile", label: "Profile thương hiệu/kênh", type: "textarea", hint: "Tóm tắt vai trò, thế mạnh, định vị, điểm khác biệt của kênh." },
  { key: "audience_profile", label: "Profile khách hàng/người đọc", type: "textarea", hint: "Ai đang đọc, trình độ, nhu cầu, bối cảnh, rào cản ra quyết định." },
  { key: "product_profile", label: "Profile sản phẩm/dịch vụ", type: "textarea", hint: "Sản phẩm/dịch vụ chính, lợi ích, bằng chứng, ưu đãi nếu có." },
  { key: "pain_points", label: "Pain point / insight", type: "textarea", hint: "Các nỗi đau, hiểu lầm, câu hỏi thường gặp để AI bám vào khi viết." },
  { key: "tone_of_voice", label: "Giọng văn", type: "textarea", hint: "Ví dụ: chuyên gia, gần gũi, thẳng vấn đề, truyền cảm hứng, không hù dọa." },
  { key: "content_template", label: "Mẫu bố cục nội dung", type: "textarea", hint: "Ví dụ: Hook → Vấn đề → Insight → Giải pháp → CTA. AI sẽ ưu tiên bố cục này." },
  { key: "ai_instructions", label: "Yêu cầu AI khi tạo content", type: "textarea", hint: "Những điều nên/không nên viết, quy tắc độ dài, cách xưng hô, lưu ý ngành." },
  {
    key: "hook",
    label: "Chủ đề",
    type: "textarea",
    hint: "AI sẽ dùng chủ đề này để tự tạo hook khi sinh bài viết.",
  },
  {
    key: "weekdays",
    label: "Lịch theo thứ",
    type: "weekdays",
    hint: "Chọn các thứ để AI tạo kế hoạch tuần/tháng đúng lịch chủ đề của Master Content.",
  },
  { key: "key_message", label: "Key Message", type: "textarea" },
  { key: "detailed_content", label: "Detailed Content", type: "textarea" },
  { key: "cta", label: "CTA", type: "input" },
  { key: "hashtag", label: "Hashtag", type: "input" },
  { key: "status", label: "Status", type: "input" },
];

function getRecordLabel(item: MasterItem) {
  const row = item.row_number ? `Row ${item.row_number}` : "Chưa có row";
  const record = item.record_id ? `Record ID: ${item.record_id}` : "Record ID sẽ tự tạo nếu chưa có";
  return `${row} | ${record}`;
}

export default function MasterContentEditOverlay({
  item,
  saving = false,
  onCancel,
  onSave,
  onChange,
}: Props) {
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[99999] bg-white text-slate-950">
      <div className="flex h-screen flex-col">
        <div className="shrink-0 border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div className="min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Chỉnh sửa Master Content
              </div>
              <h3 className="mt-1 truncate text-xl font-bold">
                {item.channel_name || "Chưa có tên kênh"}
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                {getRecordLabel(item)} · {formatWeekdays(item.weekdays)}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={onCancel}
                disabled={saving}
                className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
              >
                Hủy
              </button>

              <button
                type="button"
                onClick={onSave}
                disabled={saving}
                className="rounded-xl bg-slate-950 px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {saving ? "Đang lưu..." : "Lưu"}
              </button>
            </div>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50">
          <div className="mx-auto max-w-7xl px-5 py-6 pb-28">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="grid gap-5 md:grid-cols-2">
                {EDIT_FIELDS.map((field) => {
                  const selectedWeekdays = parseWeekdays(item.weekdays);

                  return (
                    <label key={field.key} className="grid gap-2 text-sm font-medium">
                      <span>
                        {field.label}
                        {field.hint ? <span className="mt-1 block text-xs font-normal text-slate-500">{field.hint}</span> : null}
                      </span>

                      {field.type === "weekdays" ? (
                        <div className="rounded-xl border border-slate-300 bg-white p-3">
                          <div className="flex flex-wrap gap-2">
                            {WEEKDAY_OPTIONS.map((day) => {
                              const active = selectedWeekdays.includes(day.value);

                              return (
                                <button
                                  key={day.value}
                                  type="button"
                                  onClick={() => onChange("weekdays", toggleWeekdayValue(item.weekdays, day.value))}
                                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                                    active
                                      ? "border-slate-950 bg-slate-950 text-white"
                                      : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-400"
                                  }`}
                                >
                                  {day.label}
                                </button>
                              );
                            })}
                          </div>
                          <input
                            value={String(item.weekdays || "")}
                            onChange={(event) => onChange("weekdays", event.target.value)}
                            className="mt-3 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-normal outline-none focus:border-slate-950"
                            placeholder="Ví dụ: Thứ 2, Thứ 4, Chủ nhật"
                          />
                        </div>
                      ) : field.type === "textarea" ? (
                        <textarea
                          value={String(item[field.key] || "")}
                          onChange={(event) => onChange(field.key, event.target.value)}
                          className="min-h-28 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-normal outline-none focus:border-slate-950"
                        />
                      ) : (
                        <input
                          value={String(item[field.key] || "")}
                          onChange={(event) => onChange(field.key, event.target.value)}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-normal outline-none focus:border-slate-950"
                        />
                      )}
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Sau khi bấm <strong>Lưu</strong>, hệ thống sẽ cập nhật dữ liệu trong app và ghi lại vào Google Sheet Master. Trường <strong>Chủ đề</strong> sẽ là dữ liệu nền để AI tự viết hook.
            </div>
          </div>
        </div>

        <div className="shrink-0 border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl justify-end gap-2 px-5 py-4">
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
            >
              Hủy
            </button>

            <button
              type="button"
              onClick={onSave}
              disabled={saving}
              className="rounded-xl bg-slate-950 px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saving ? "Đang lưu..." : "Lưu"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
