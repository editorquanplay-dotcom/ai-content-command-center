"use client";

import Link from "next/link";
import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import MasterContentInlineTable from "@/components/master-content/MasterContentInlineTable";
import { parseWeekdays, toggleWeekdayValue, WEEKDAY_OPTIONS } from "@/lib/master-content-ui";

type MasterItem = {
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
  missing_fields?: string[];
};

const EMPTY_ITEM: MasterItem = {
  channel_name: "",
  platform: "Facebook",
  goal: "",
  formula: "",
  content_bucket: "",
  content_pillar: "",
  content_angle: "",
  brand_profile: "",
  audience_profile: "",
  product_profile: "",
  pain_points: "",
  tone_of_voice: "",
  content_template: "",
  ai_instructions: "",
  hook: "",
  topic: "",
  weekdays: "",
  key_message: "",
  detailed_content: "",
  cta: "",
  hashtag: "",
  status: "approved",
  source_type: "manual_form",
};

const FIELDS: Array<{ key: keyof MasterItem; label: string; type?: "textarea" | "weekdays"; hint?: string }> = [
  { key: "channel_name", label: "Tên kênh" },
  { key: "platform", label: "Nền tảng" },
  { key: "goal", label: "Mục tiêu", type: "textarea" },
  { key: "formula", label: "Công thức viết bài", type: "textarea" },
  { key: "content_bucket", label: "Content Bucket" },
  { key: "content_pillar", label: "Content Pillar", type: "textarea" },
  { key: "content_angle", label: "Content Angle", type: "textarea" },
  { key: "brand_profile", label: "Profile thương hiệu/kênh", type: "textarea", hint: "Kênh là ai, định vị gì, chuyên môn/lợi thế/điểm khác biệt là gì." },
  { key: "audience_profile", label: "Profile khách hàng/người đọc", type: "textarea", hint: "Ai đọc nội dung, họ đang gặp vấn đề gì, mức hiểu biết, nhu cầu và rào cản." },
  { key: "product_profile", label: "Profile sản phẩm/dịch vụ", type: "textarea", hint: "Sản phẩm/dịch vụ chính, lợi ích, bằng chứng, giá/ưu đãi nếu cần." },
  { key: "pain_points", label: "Pain point / insight", type: "textarea", hint: "Nỗi đau, hiểu lầm, câu hỏi, tình huống thực tế để AI khai thác." },
  { key: "tone_of_voice", label: "Giọng văn", type: "textarea", hint: "Ví dụ: chuyên gia nhưng dễ hiểu, gần gũi, không phóng đại, có ví dụ thực tế." },
  { key: "content_template", label: "Mẫu bố cục nội dung", type: "textarea", hint: "Ví dụ: Hook → Đồng cảm → Insight → Giải pháp → CTA. AI sẽ bám mẫu này." },
  { key: "ai_instructions", label: "Yêu cầu AI khi viết", type: "textarea", hint: "Quy tắc nên/không nên, cách xưng hô, độ dài, định dạng, lưu ý ngành." },
  { key: "hook", label: "Chủ đề", type: "textarea", hint: "AI sẽ dựa vào chủ đề này để tự viết hook khi tạo content." },
  { key: "weekdays", label: "Lịch theo thứ", type: "weekdays", hint: "Chọn thứ để AI tạo kế hoạch tuần/tháng theo đúng chủ đề trong Master Content." },
  { key: "key_message", label: "Key Message", type: "textarea" },
  { key: "detailed_content", label: "Detailed Content", type: "textarea" },
  { key: "cta", label: "CTA" },
  { key: "hashtag", label: "Hashtag" },
];

export default function MasterContentPage() {
  const [tab, setTab] = useState<"overview" | "ai" | "doc" | "upload" | "manual" | "review">("overview");
  const [stats, setStats] = useState({ total: 0, approved: 0, channels: 0 });
  const [drafts, setDrafts] = useState<MasterItem[]>([]);
  const [manualItem, setManualItem] = useState<MasterItem>(EMPTY_ITEM);
  const [freeText, setFreeText] = useState("");
  const [docUrl, setDocUrl] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeProvider, setActiveProvider] = useState("openai");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function updateManual(key: keyof MasterItem, value: string) {
    setManualItem((prev) => ({ ...prev, [key]: value }));
  }

  async function approveItem(item: MasterItem, resetManual = false, index?: number) {
    setLoading(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/master-content/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({ item }),
      });

      const data = await response.json();

      if (!response.ok || !data?.ok) {
        const missing = data?.missing ? ` Thiếu: ${data.missing.join(", ")}` : "";
        throw new Error((data?.error || "Không lưu được dữ liệu") + missing);
      }

      if (typeof index === "number") setDrafts((prev) => prev.filter((_, i) => i !== index));
      if (resetManual) setManualItem(EMPTY_ITEM);

      setMessage("Đã duyệt và đồng bộ vào Master Sheet.");
      setTab("overview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không lưu được dữ liệu");
    } finally {
      setLoading(false);
    }
  }

  async function saveManual(event: FormEvent) {
    event.preventDefault();
    await approveItem(manualItem, true);
  }

  async function analyzeText() {
    setLoading(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/master-content/analyze-text", {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({ text: freeText, source_name: "Mô tả nhập trực tiếp" }),
      });

      const data = await response.json();

      if (!response.ok || !data?.ok) throw new Error(data?.error || "Không phân tích được mô tả");

      setActiveProvider(data.provider || "");
      setDrafts(data.drafts || []);
      setMessage(`Đã phân tích ${data.drafts?.length || 0} bản nháp bằng ${data.provider || "AI"}.`);
      setTab("review");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không phân tích được mô tả");
    } finally {
      setLoading(false);
    }
  }

  async function importGoogleDoc() {
    setLoading(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/master-content/import-doc", {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({ url: docUrl }),
      });

      const data = await response.json();

      if (!response.ok || !data?.ok) throw new Error(data?.error || "Không đọc được Google Doc");

      setActiveProvider(data.provider || "");
      setDrafts(data.drafts || []);
      setMessage(`Đã đọc Google Doc và tạo ${data.drafts?.length || 0} bản nháp.`);
      setTab("review");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không đọc được Google Doc");
    } finally {
      setLoading(false);
    }
  }

  async function uploadAndAnalyze() {
    if (!selectedFile) return;

    setLoading(true);
    setMessage("");
    setError("");

    try {
      const form = new FormData();
      form.append("file", selectedFile);

      const response = await fetch("/api/master-content/upload", {
        method: "POST",
        body: form,
      });

      const data = await response.json();

      if (!response.ok || !data?.ok) throw new Error(data?.error || "Không phân tích được file");

      setActiveProvider(data.provider || "");
      setDrafts(data.drafts || []);
      setMessage(`Đã upload và tạo ${data.drafts?.length || 0} bản nháp.`);
      setTab("review");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không phân tích được file");
    } finally {
      setLoading(false);
    }
  }

  function renderItemForm(item: MasterItem, onChange: (key: keyof MasterItem, value: string) => void) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        {FIELDS.map((field) => {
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
                  className="min-h-24 rounded-xl border border-slate-300 px-3 py-2 font-normal outline-none focus:border-slate-950"
                />
              ) : (
                <input
                  value={String(item[field.key] || "")}
                  onChange={(event) => onChange(field.key, event.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 font-normal outline-none focus:border-slate-950"
                />
              )}
            </label>
          );
        })}
      </div>
    );
  }

  const tabs = [
    ["overview", "Tổng quan"],
    ["ai", "Viết mô tả"],
    ["doc", "Google Doc"],
    ["upload", "Upload file"],
    ["manual", "Nhập trường"],
    ["review", `Duyệt (${drafts.length})`],
  ] as const;

  return (
    <main className="min-h-screen bg-slate-50 text-slate-950">
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-5 py-6">
          <div className="text-sm font-medium text-slate-500">Nguồn dữ liệu nền cho AI</div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Kho mô tả nội dung</h1>
          <p className="mt-2 max-w-4xl text-sm text-slate-600">
            Chuẩn hóa dữ liệu kênh, sản phẩm, insight, pillar, angle, chủ đề, lịch theo thứ và CTA trước khi tạo content. Luồng đúng: nhập nguồn → AI phân tích bằng provider đã cài trong API Key → duyệt nhiều draft → đồng bộ Master Sheet.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-5 py-6">
        <div className="mb-5 grid gap-4 md:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-sm text-slate-500">Tổng dữ liệu</div>
            <div className="mt-2 text-3xl font-bold">{stats.total}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-sm text-slate-500">Đã duyệt</div>
            <div className="mt-2 text-3xl font-bold">{stats.approved}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-sm text-slate-500">Số kênh</div>
            <div className="mt-2 text-3xl font-bold">{stats.channels}</div>
          </div>
          <Link href="/account/api-keys" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="text-sm text-slate-500">AI phân tích</div>
            <div className="mt-2 text-base font-semibold">{activeProvider || "Theo API Key mặc định"}</div>
            <div className="mt-2 text-xs font-semibold text-blue-700">Bấm để cài provider/model</div>
          </Link>
        </div>

        <div className="mb-5 flex flex-wrap gap-2">
          {tabs.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-xl px-4 py-2 text-sm font-semibold ${
                tab === key ? "bg-slate-950 text-white" : "border border-slate-300 bg-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {message ? <div className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</div> : null}
        {error ? <div className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}

        {tab === "overview" ? (
          <MasterContentInlineTable title="Dữ liệu Master Sheet" onStats={setStats} />
        ) : null}

        {tab === "ai" ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold">Người dùng viết mô tả tự do</h2>
            <p className="mt-2 text-sm text-slate-500">Dán mô tả thương hiệu/kênh/sản phẩm. AI sẽ bóc tách thành profile dễ hiểu, chủ đề, lịch theo thứ và mẫu bố cục để dùng cho bước tạo content. Nếu mô tả có nhiều kênh hoặc nhiều chủ đề, hệ thống sẽ tạo nhiều bản nháp để duyệt từng dòng.</p>

            <div className="mt-4 grid gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600 md:grid-cols-2">
              <div>
                <div className="font-bold text-slate-900">Mẫu profile người dùng có thể tự viết</div>
                <pre className="mt-2 whitespace-pre-wrap rounded-xl bg-white p-3 text-xs leading-5 text-slate-700">Tên kênh:
Nền tảng:
Profile thương hiệu/kênh:
Profile khách hàng/người đọc:
Sản phẩm/dịch vụ:
Pain point / insight:
Mục tiêu:
Content Pillar:
Content Angle:
Chủ đề:
Thứ đăng:
Mẫu bố cục:
Giọng văn:
CTA:
Hashtag:</pre>
              </div>
              <div>
                <div className="font-bold text-slate-900">Cách AI sẽ hiểu dữ liệu</div>
                <p className="mt-2 leading-6">
                  AI ưu tiên đọc profile khách hàng, pain point, sản phẩm, giọng văn và mẫu bố cục trước; sau đó mới tạo hook và nội dung theo từng chủ đề. Nhờ vậy người dùng chỉ cần mô tả cơ bản, hệ thống vẫn chuẩn hóa về cùng một cấu trúc Master Content.
                </p>
              </div>
            </div>

            <textarea
              value={freeText}
              onChange={(event) => setFreeText(event.target.value)}
              className="mt-5 min-h-72 w-full rounded-2xl border border-slate-300 p-4 text-sm outline-none focus:border-slate-950"
              placeholder={"VD: Tên kênh: Bác sĩ Hương Y học lối sống\nProfile thương hiệu/kênh: Bác sĩ chia sẻ kiến thức sức khỏe tự nhiên, dễ hiểu, có cơ sở khoa học.\nProfile khách hàng/người đọc: Phụ nữ 28-45 tuổi, bận rộn, hay mệt, muốn chăm sóc sức khỏe gia đình nhưng sợ thông tin sai.\nSản phẩm/dịch vụ: Tư vấn lối sống, khóa học sức khỏe, nội dung giáo dục miễn phí.\nPain point / insight: Ngủ đủ nhưng vẫn mệt, ăn kiêng sai, stress kéo dài, tự mua thuốc theo mạng.\nChủ đề: Ngủ đủ 8 tiếng nhưng sáng dậy vẫn mệt?\nThứ đăng: Thứ 2, Thứ 4, Chủ nhật\nMẫu bố cục: Hook → Nêu hiểu lầm → Giải thích ngắn → 3 gợi ý → CTA\nGiọng văn: Chuyên gia, gần gũi, không hù dọa."}
            />
            <button disabled={loading || !freeText.trim()} onClick={analyzeText} className="mt-4 rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
              {loading ? "Đang phân tích..." : "AI phân tích dữ liệu"}
            </button>
          </section>
        ) : null}

        {tab === "doc" ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold">Nhập từ Google Doc</h2>
            <p className="mt-2 text-sm text-slate-500">Dán link Google Doc. File cần bật quyền “Anyone with the link can view”, hoặc hãy tải về .docx rồi upload. AI sẽ đọc toàn bộ file, tách thành nhiều draft nếu có nhiều nội dung/kênh/chủ đề.</p>
            <input
              value={docUrl}
              onChange={(event) => setDocUrl(event.target.value)}
              className="mt-5 w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-slate-950"
              placeholder="https://docs.google.com/document/d/..."
            />
            <button disabled={loading || !docUrl.trim()} onClick={importGoogleDoc} className="mt-4 rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
              {loading ? "Đang đọc..." : "Đọc Google Doc và phân tích"}
            </button>
          </section>
        ) : null}

        {tab === "upload" ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold">Upload file mô tả</h2>
            <p className="mt-2 text-sm text-slate-500">Hỗ trợ .txt, .md, .docx, .pdf. Với file dài có nhiều nội dung, AI sẽ tách thành nhiều bản draft để người dùng chỉnh sửa/duyệt trước khi lưu.</p>
            <input type="file" accept=".txt,.md,.docx,.pdf" onChange={(event: ChangeEvent<HTMLInputElement>) => setSelectedFile(event.target.files?.[0] || null)} className="mt-5 block w-full rounded-xl border border-slate-300 p-3" />
            <button disabled={loading || !selectedFile} onClick={uploadAndAnalyze} className="mt-4 rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
              {loading ? "Đang phân tích..." : "Upload và phân tích"}
            </button>
          </section>
        ) : null}

        {tab === "manual" ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold">Nhập theo trường sẵn có</h2>
            <form className="mt-5 grid gap-5" onSubmit={saveManual}>
              {renderItemForm(manualItem, updateManual)}
              <button disabled={loading} className="w-fit rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
                {loading ? "Đang lưu..." : "Lưu vào Master Content"}
              </button>
            </form>
          </section>
        ) : null}

        {tab === "review" ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold">Duyệt dữ liệu AI trích xuất</h2>
            <div className="mt-5 grid gap-5">
              {drafts.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                  Chưa có bản nháp. Hãy phân tích mô tả, Google Doc hoặc upload file trước.
                </div>
              ) : (
                drafts.map((draft, index) => (
                  <div key={`${draft.id}-${index}`} className="rounded-2xl border border-slate-200 p-4">
                    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-bold">{draft.channel_name}</h3>
                        <p className="mt-1 text-sm text-slate-500">Confidence: {draft.confidence_score || 0} | Thiếu: {(draft.missing_fields || []).join(", ") || "Không"}</p>
                      </div>
                      <button disabled={loading} onClick={() => approveItem(draft, false, index)} className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                        Duyệt và lưu
                      </button>
                    </div>
                    {renderItemForm(draft, (key, value) => {
                      setDrafts((prev) => prev.map((item, i) => i === index ? { ...item, [key]: value } : item));
                    })}
                  </div>
                ))
              )}
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}
