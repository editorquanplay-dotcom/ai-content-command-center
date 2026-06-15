"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ContentChannel } from "@/lib/content-studio-schema";
import { normalizeTime24, todayIso } from "@/lib/content-studio-time";
import {
  CalendarIcon,
  ClockIcon,
  FolderIcon,
  PenIcon,
  SparklesIcon,
  TagIcon,
  XIcon,
} from "@/components/ui/AppIcons";
import {
  formatWeekdays,
  getChannelName,
  getMasterTopic,
  parseWeekdays,
  WEEKDAY_OPTIONS,
} from "@/lib/master-content-ui";

const FORMAT_OPTIONS = [
  "Text",
  "Ảnh",
  "Video",
  "Reel/Short/Tiktok",
  "Carousel",
  "Link",
];

const PLATFORM_OPTIONS = [
  { value: "", label: "Tu dong (theo kenh)", icon: "🔄" },
  { value: "facebook_page", label: "Facebook Fanpage", icon: "📘" },
  { value: "facebook_profile", label: "Facebook ca nhan", icon: "👤" },
  { value: "tiktok", label: "TikTok", icon: "🎵" },
  { value: "youtube", label: "YouTube", icon: "▶️" },
  { value: "instagram", label: "Instagram", icon: "📷" },
  { value: "linkedin", label: "LinkedIn", icon: "💼" },
];

type DraftItem = {
  post_id?: string;
  channel_name?: string;
  platform?: string;
  title?: string;
  hook?: string;
  content?: string;
  cta?: string;
  hashtags?: string;
  format?: string;
  media_link?: string;
  schedule_date?: string;
  time_post?: string;
  status?: string;
  source?: string;
};

type MasterContentItem = {
  record_id?: string;
  channel_name?: string;
  platform?: string;
  goal?: string;
  content_pillar?: string;
  content_angle?: string;
  hook?: string;
  topic?: string;
  weekdays?: string;
  key_message?: string;
  cta?: string;
  hashtag?: string;
  status?: string;
};

function groupChannels(channels: ContentChannel[]) {
  const map = new Map<string, ContentChannel[]>();
  channels.forEach((channel) => {
    const group = channel.group || "Kênh đăng";
    if (!map.has(group)) map.set(group, []);
    map.get(group)?.push(channel);
  });
  return Array.from(map.entries());
}

function SectionTitle({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-5">
      <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
        {icon} {title}
      </div>
      <p className="mt-2 text-sm text-slate-500">{description}</p>
    </div>
  );
}

function normalizeComparable(value: unknown) {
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

function sameChannelName(item: MasterContentItem, channelName: string) {
  return (
    normalizeComparable(getChannelName(item)) ===
    normalizeComparable(channelName)
  );
}

function parseIsoDate(value: string) {
  const [year, month, day] = String(value || todayIso())
    .split("-")
    .map(Number);
  if (!year || !month || !day) return new Date();
  return new Date(year, month - 1, day);
}

function addDays(date: Date, days: number) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

function weekdayOptionFromDate(date: Date) {
  return WEEKDAY_OPTIONS.find((item) => item.jsDay === date.getDay());
}

function buildPlanDays(mode: "single" | "week" | "month", startDate: string) {
  const horizon = mode === "month" ? 30 : mode === "week" ? 7 : 1;
  const start = parseIsoDate(startDate);
  return Array.from({ length: horizon }, (_, index) => {
    const date = addDays(start, index);
    const option = weekdayOptionFromDate(date);
    return {
      date,
      weekdayValue: option?.value || "",
      weekdayLabel: option?.label || "",
      dateLabel: `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`,
    };
  });
}

export default function ContentStudioClient() {
  const router = useRouter();
  const [tab, setTab] = useState<"manual" | "ai" | "drafts">("manual");
  const [mode, setMode] = useState<"single" | "week" | "month">("single");
  const [channels, setChannels] = useState<ContentChannel[]>([]);
  const [masterItems, setMasterItems] = useState<MasterContentItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [editingDraft, setEditingDraft] = useState<number | null>(null);
  const [rewritePrompt, setRewritePrompt] = useState("");

  const firstChannel = channels[0]?.channel_name || "";
  const [manualForm, setManualForm] = useState({
    channel_name: "",
    platform: "",
    content: "",
    schedule_date: todayIso(),
    time_post: "09:00",
    format: "Text",
    media_link: "",
    status: "draft",
  });
  const [aiForm, setAiForm] = useState({
    topic: "Đường huyết ổn định",
    goal: "Tăng nhận diện",
    audience: "Phụ nữ 35-55 tuổi",
    channel: "",
    platform_type: "",
    format: "Text",
    note: "",
    start_date: todayIso(),
    time_post: "09:00",
  });
  const [ignoreMissingMaster, setIgnoreMissingMaster] = useState(false);
  const [drafts, setDrafts] = useState<DraftItem[]>([]);

  const selectedDrafts = useMemo(() => drafts.length, [drafts]);
  const visibleChannels = useMemo(
    () =>
      channels.filter(
        (channel) => channel.channel_name && channel.active !== false,
      ),
    [channels],
  );
  const selectedManualChannel = useMemo(
    () =>
      visibleChannels.find(
        (channel) => channel.channel_name === manualForm.channel_name,
      ),
    [visibleChannels, manualForm.channel_name],
  );
  const selectedAiChannel = useMemo(
    () =>
      visibleChannels.find(
        (channel) => channel.channel_name === aiForm.channel,
      ),
    [visibleChannels, aiForm.channel],
  );
  const selectedMasterItems = useMemo(
    () => masterItems.filter((item) => sameChannelName(item, aiForm.channel)),
    [masterItems, aiForm.channel],
  );
  const masterTopicsWithContent = useMemo(
    () => selectedMasterItems.filter((item) => getMasterTopic(item)),
    [selectedMasterItems],
  );
  const aiPlanDays = useMemo(
    () => buildPlanDays(mode, aiForm.start_date),
    [mode, aiForm.start_date],
  );
  const missingWeekdayLabels = useMemo(() => {
    if (mode === "single") return [] as string[];
    const covered = new Set<string>();
    masterTopicsWithContent.forEach((item) =>
      parseWeekdays(item.weekdays).forEach((weekday) => covered.add(weekday)),
    );
    const missing = new Map<string, string>();
    aiPlanDays.forEach((day) => {
      if (day.weekdayValue && !covered.has(day.weekdayValue))
        missing.set(day.weekdayValue, `${day.weekdayLabel} (${day.dateLabel})`);
    });
    return Array.from(missing.values());
  }, [mode, masterTopicsWithContent, aiPlanDays]);
  const hasMissingMasterByWeekday =
    mode !== "single" && missingWeekdayLabels.length > 0;
  const canGenerateAiPlan =
    Boolean(aiForm.channel) &&
    (!hasMissingMasterByWeekday || ignoreMissingMaster);

  useEffect(() => {
    async function loadChannels() {
      try {
        const response = await fetch("/api/content-studio/channels", {
          cache: "no-store",
        });
        const data = await response.json();
        const nextChannels = Array.isArray(data.channels) ? data.channels : [];
        setChannels(nextChannels);
        if (nextChannels[0]?.channel_name) {
          setManualForm((previous) =>
            previous.channel_name
              ? previous
              : {
                  ...previous,
                  channel_name: nextChannels[0].channel_name,
                  platform: nextChannels[0].platform || "",
                },
          );
          setAiForm((previous) =>
            previous.channel
              ? previous
              : { ...previous, channel: nextChannels[0].channel_name },
          );
        }
      } catch {
        setChannels([]);
      }
    }
    loadChannels();
  }, []);

  useEffect(() => {
    async function loadMasterContent() {
      try {
        const response = await fetch("/api/master-content", {
          cache: "no-store",
        });
        const data = await response.json();
        setMasterItems(Array.isArray(data.items) ? data.items : []);
      } catch {
        setMasterItems([]);
      }
    }
    loadMasterContent();
  }, []);

  useEffect(() => {
    if (!manualForm.channel_name && firstChannel)
      setManualForm((previous) => ({
        ...previous,
        channel_name: firstChannel,
      }));
    if (!aiForm.channel && firstChannel)
      setAiForm((previous) => ({ ...previous, channel: firstChannel }));
  }, [firstChannel, manualForm.channel_name, aiForm.channel]);

  function updateManual(key: string, value: string) {
    setManualForm((previous) => {
      const next = { ...previous, [key]: value } as typeof previous;
      if (key === "channel_name") {
        const found = channels.find(
          (channel) => channel.channel_name === value,
        );
        next.platform = found?.platform || "";
      }
      return next;
    });
  }
  const updateAi = (key: string, value: string) => {
    if (["channel", "start_date"].includes(key)) setIgnoreMissingMaster(false);
    setAiForm((previous) => ({ ...previous, [key]: value }));
  };

  async function saveManualContent() {
    setLoading(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/content-studio/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({
          ...manualForm,
          time_post: normalizeTime24(manualForm.time_post),
        }),
      });
      const data = await response.json();
      if (!response.ok || data?.ok === false)
        throw new Error(data?.error || "Không lưu được nội dung");
      setMessage("Đã lưu thành công! Đang chuyển sang lịch đăng...");
      setTimeout(() => router.push("/calendar"), 800);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không lưu được nội dung");
    } finally {
      setLoading(false);
    }
  }

  async function generateAiContent() {
    if (hasMissingMasterByWeekday && !ignoreMissingMaster) {
      setError(
        `Thiếu Master Content đã set thứ đăng cho: ${missingWeekdayLabels.join(", ")}. Hãy bổ sung hoặc bấm "Bỏ qua" để dùng 1 chủ đề hiện có cho toàn bộ lịch.`,
      );
      return;
    }

    setLoading(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/content-studio/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({
          ...aiForm,
          mode,
          platform_type: aiForm.platform_type,
          start_date: aiForm.start_date,
          ignore_missing_master: ignoreMissingMaster,
          channels: visibleChannels.map((channel) => ({
            channel_name: channel.channel_name,
            platform: channel.platform,
            group: channel.group,
          })),
          master_content: selectedMasterItems,
          time_post: normalizeTime24(aiForm.time_post),
        }),
      });
      const data = await response.json();
      if (!response.ok || data?.ok === false)
        throw new Error(data?.error || "Không tạo được nội dung");
      setDrafts(Array.isArray(data.items) ? data.items : []);
      setMessage(
        data.warning
          ? `Đã tạo ${data.items?.length || 0} bản nháp. ${data.warning}`
          : `Đã tạo ${data.items?.length || 0} bản nháp.`,
      );
      setTab("drafts");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tạo được nội dung");
    } finally {
      setLoading(false);
    }
  }

  async function saveDraft(index: number) {
    const draft = drafts[index];
    if (!draft) return;
    setLoading(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/content-studio/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({
          ...draft,
          channel_name: draft.channel_name || aiForm.channel,
          schedule_date: draft.schedule_date || todayIso(),
          time_post: normalizeTime24(draft.time_post || aiForm.time_post),
          format: draft.format || aiForm.format,
          status: draft.status || "draft",
          source: draft.source || "ai_generated_reviewed",
        }),
      });
      const data = await response.json();
      if (!response.ok || data?.ok === false)
        throw new Error(data?.error || "Khong luu duoc ban nhap");
      setDrafts((previous) =>
        previous.map((item, i) => (i === index ? data.item : item)),
      );
      setMessage("Da luu thanh cong! Dang chuyen sang lich dang...");
      setTimeout(() => router.push("/calendar"), 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Khong luu duoc ban nhap");
    } finally {
      setLoading(false);
    }
  }

  async function rewriteDraftWithAi(index: number) {
    const draft = drafts[index];
    if (!draft || !rewritePrompt.trim()) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/content-studio/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({
          mode: "single",
          channel: draft.channel_name || aiForm.channel,
          platform_type: draft.platform || aiForm.platform_type,
          topic: draft.title || draft.hook || aiForm.topic,
          goal: aiForm.goal,
          audience: aiForm.audience,
          format: draft.format || aiForm.format,
          start_date: draft.schedule_date || todayIso(),
          time_post: draft.time_post || aiForm.time_post,
          note: `Viet lai noi dung dua tren yeu cau: ${rewritePrompt}\n\nNoi dung cu:\n${draft.content || ""}`,
          master_content: [],
        }),
      });
      const data = await response.json();
      if (data?.ok && data.items?.[0]) {
        const rewritten = data.items[0];
        setDrafts((prev) =>
          prev.map((d, i) =>
            i === index
              ? {
                  ...d,
                  title: rewritten.title || d.title,
                  hook: rewritten.hook || d.hook,
                  content: rewritten.content || d.content,
                  cta: rewritten.cta || d.cta,
                  hashtags: rewritten.hashtags || d.hashtags,
                }
              : d,
          ),
        );
        setRewritePrompt("");
        setMessage("AI da viet lai noi dung thanh cong!");
      } else {
        throw new Error(data?.error || "Khong viet lai duoc");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Khong viet lai duoc");
    } finally {
      setLoading(false);
    }
  }

  function channelSelect(value: string, onChange: (value: string) => void, platformFilter?: string) {
    const filtered = platformFilter
      ? visibleChannels.filter((ch) => ch.platform === platformFilter)
      : visibleChannels;
    const grouped = new Map<string, ContentChannel[]>();
    filtered.forEach((ch) => {
      const plat = ch.platform || "Khác";
      if (!grouped.has(plat)) grouped.set(plat, []);
      grouped.get(plat)!.push(ch);
    });

    return (
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white"
      >
        {filtered.length === 0 ? (
          <option value="">{platformFilter ? "Không có kênh nào thuộc nền tảng này" : "Chưa có kênh trong file quản lý"}</option>
        ) : null}
        {Array.from(grouped.entries()).map(([platform, chs]) => (
          <optgroup key={platform} label={platform}>
            {chs.map((channel) => (
              <option key={channel.channel_name} value={channel.channel_name}>
                {channel.channel_name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    );
  }

  function channelWarning(channel?: ContentChannel) {
    if (!channel?.needs_update) return null;
    const missing = channel.missing_fields?.join(", ") || "ID/token";
    return (
      <div className="mt-2 rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
        Kênh này đang thiếu {missing}. Vào mục Kênh đăng để cập nhật trước khi
        tự động đăng.
      </div>
    );
  }

  return (
    <main className="px-3 py-4">
      <div className="overflow-hidden rounded-[34px] border border-white/70 bg-white shadow-[0_25px_80px_rgba(15,23,42,0.08)]">
        <div className="bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.12),_transparent_28%),radial-gradient(circle_at_top_right,_rgba(168,85,247,0.12),_transparent_24%)] px-6 py-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600 shadow-sm">
            <SparklesIcon className="h-4 w-4" /> Ban AI Điều Hành
          </div>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-950">
            Tạo nội dung content
          </h1>
          <p className="mt-2 max-w-4xl text-sm leading-6 text-slate-600">
            Trải nghiệm tạo content theo phong cách vận hành hiện đại: tự
            viết/paste nội dung, tạo bằng AI, lên lịch đăng và quản lý bản nháp
            trong một luồng liền mạch.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {[
              [
                "manual",
                "Tự viết / Paste content",
                <PenIcon className="h-4 w-4" key="m" />,
              ],
              [
                "ai",
                "Tạo content bằng AI",
                <SparklesIcon className="h-4 w-4" key="a" />,
              ],
              [
                "drafts",
                `Bản nháp (${selectedDrafts})`,
                <FolderIcon className="h-4 w-4" key="d" />,
              ],
            ].map(([key, label, icon]) => (
              <button
                key={String(key)}
                type="button"
                onClick={() => setTab(key as any)}
                className={`inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition ${tab === key ? "bg-slate-950 text-white shadow-lg shadow-slate-950/15" : "border border-slate-200 bg-white text-slate-700 shadow-sm hover:-translate-y-0.5 hover:bg-slate-50"}`}
              >
                {icon}
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="px-6 pb-6 pt-5">
          {message ? (
            <div className="mb-4 flex items-center justify-between rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              <span>{message}</span>
              <button type="button" onClick={() => setMessage('')} className="ml-2 rounded-full p-1 hover:bg-emerald-100"><XIcon className="h-4 w-4" /></button>
            </div>
          ) : null}
          {error ? (
            <div className="mb-4 flex items-center justify-between rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
              <span>{error}</span>
              <button type="button" onClick={() => setError('')} className="ml-2 rounded-full p-1 hover:bg-red-100"><XIcon className="h-4 w-4" /></button>
            </div>
          ) : null}

          {tab === "manual" ? (
            <section className="grid gap-5 xl:grid-cols-[1.25fr_400px]">
              <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
                <SectionTitle
                  icon={<PenIcon className="h-4 w-4" />}
                  title="Tự viết hoặc paste content"
                  description="Dành cho nội dung đã có sẵn. Chỉ cần nhập nội dung, chọn kênh, giờ đăng và lưu lại."
                />
                <textarea
                  value={manualForm.content}
                  onChange={(event) =>
                    updateManual("content", event.target.value)
                  }
                  className="mt-2 min-h-80 w-full rounded-[28px] border border-slate-200 bg-slate-50 p-5 text-sm leading-7 outline-none transition focus:border-slate-950 focus:bg-white"
                  placeholder="Paste hoặc tự viết nội dung ở đây..."
                />
                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={saveManualContent}
                    disabled={
                      loading ||
                      !manualForm.content.trim() ||
                      !manualForm.channel_name
                    }
                    className="inline-flex items-center gap-2 rounded-2xl bg-slate-950 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-slate-950/15 transition hover:-translate-y-0.5 disabled:opacity-50"
                  >
                    <TagIcon className="h-4 w-4" />{" "}
                    {loading ? "Đang lưu..." : "Lưu nội dung"}
                  </button>
                </div>
              </div>
              <aside className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
                <SectionTitle
                  icon={<CalendarIcon className="h-4 w-4" />}
                  title="Thông tin đăng"
                  description="Tùy chỉnh lịch đăng, định dạng và liên kết media theo từng page."
                />
                <div className="grid gap-4">
                  <label className="grid gap-2 text-sm font-semibold text-slate-700">
                    Kênh đăng
                    {channelSelect(manualForm.channel_name, (value) =>
                      updateManual("channel_name", value),
                    )}
                    {channelWarning(selectedManualChannel)}
                  </label>
                  <label className="grid gap-2 text-sm font-semibold text-slate-700">
                    <span>Thời gian đăng</span>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3">
                        <CalendarIcon className="h-4 w-4 text-slate-500" />
                        <input
                          type="date"
                          value={manualForm.schedule_date}
                          onChange={(event) =>
                            updateManual("schedule_date", event.target.value)
                          }
                          className="w-full bg-transparent text-sm font-normal outline-none"
                        />
                      </label>
                      <label className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3">
                        <ClockIcon className="h-4 w-4 text-slate-500" />
                        <input
                          type="time"
                          value={manualForm.time_post || ''}
                          onChange={(event) =>
                            updateManual("time_post", event.target.value)
                          }
                          className="w-full bg-transparent text-sm font-normal outline-none"
                        />
                      </label>
                    </div>
                  </label>
                  <label className="grid gap-2 text-sm font-semibold text-slate-700">
                    Định dạng đăng
                    <select
                      value={manualForm.format}
                      onChange={(event) =>
                        updateManual("format", event.target.value)
                      }
                      className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white"
                    >
                      {FORMAT_OPTIONS.map((format) => (
                        <option key={format}>{format}</option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-2 text-sm font-semibold text-slate-700">
                    Link media
                    <input
                      value={manualForm.media_link}
                      onChange={(event) =>
                        updateManual("media_link", event.target.value)
                      }
                      className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white"
                      placeholder="Google Drive / link ảnh / link video..."
                    />
                  </label>
                  <label className="grid gap-2 text-sm font-semibold text-slate-700">
                    Status
                    <select
                      value={manualForm.status}
                      onChange={(event) =>
                        updateManual("status", event.target.value)
                      }
                      className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white"
                    >
                      <option value="draft">draft</option>
                      <option value="scheduled">scheduled</option>
                      <option value="pending_review">pending_review</option>
                      <option value="approved">approved</option>
                    </select>
                  </label>
                </div>
              </aside>
            </section>
          ) : null}

          {tab === "ai" ? (
            <section className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
              <SectionTitle
                icon={<SparklesIcon className="h-4 w-4" />}
                title="Tạo content bằng AI"
                description="Sinh nhanh nội dung theo chủ đề, đối tượng và kênh chính. Khi tạo theo tuần/tháng, AI sẽ ưu tiên chủ đề và thứ đăng đã set trong Master Content."
              />
              <div className="mb-5 flex flex-wrap gap-2">
                {[
                  ["single", "Tạo nội dung đơn"],
                  ["week", "Tạo kế hoạch 1 tuần"],
                  ["month", "Tạo kế hoạch 1 tháng"],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => { setMode(key as any); setIgnoreMissingMaster(false); }}
                    className={`rounded-2xl px-4 py-3 text-sm font-semibold transition ${mode === key ? "bg-slate-950 text-white shadow-lg shadow-slate-950/15" : "border border-slate-200 bg-white text-slate-700 shadow-sm hover:-translate-y-0.5 hover:bg-slate-50"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="mb-5 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                <div className="font-semibold text-slate-800">
                  Master Content đang áp dụng: {selectedMasterItems.length} dòng
                  / {masterTopicsWithContent.length} chủ đề cho kênh{" "}
                  {aiForm.channel || "chưa chọn"}
                </div>
                <div className="mt-2 flex max-h-28 flex-wrap gap-2 overflow-auto">
                  {selectedMasterItems.slice(0, 12).map((item, index) => (
                    <span
                      key={item.record_id || `${getMasterTopic(item)}-${index}`}
                      className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-600 shadow-sm"
                    >
                      {getMasterTopic(item) || "Chưa có chủ đề"} ·{" "}
                      {formatWeekdays(item.weekdays)}
                    </span>
                  ))}
                  {selectedMasterItems.length === 0 ? (
                    <span className="text-xs text-slate-400">
                      Kênh này chưa có chủ đề trong Master Content.
                    </span>
                  ) : null}
                </div>
              </div>

              {hasMissingMasterByWeekday ? (
                <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  <div className="font-bold">
                    Thiếu Master Content cho một số thứ trong lịch tạo{" "}
                    {mode === "month" ? "1 tháng" : "1 tuần"}.
                  </div>
                  <div className="mt-1 text-xs leading-5">
                    Cần bổ sung chủ đề có set thứ đăng cho:{" "}
                    {missingWeekdayLabels.join(", ")}. Khi đủ thứ, AI sẽ lần
                    lượt tạo nội dung đúng theo từng ngày trong tuần/tháng.
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        window.location.href = `/master-content?channel=${encodeURIComponent(aiForm.channel)}`;
                      }}
                      className="rounded-xl bg-slate-950 px-3 py-2 text-xs font-semibold text-white"
                    >
                      Bổ sung Master Content
                    </button>
                    <button
                      type="button"
                      onClick={() => setIgnoreMissingMaster(true)}
                      className="rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-800"
                    >
                      Bỏ qua và dùng 1 chủ đề cho toàn bộ lịch
                    </button>
                  </div>
                  {ignoreMissingMaster ? (
                    <div className="mt-2 text-xs font-semibold text-emerald-700">
                      Đã chọn bỏ qua: hệ thống sẽ dùng chủ đề đầu tiên hiện có
                      của kênh để tạo cho toàn bộ lịch.
                    </div>
                  ) : null}
                </div>
              ) : mode !== "single" ? (
                <div className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">
                  Master Content đã đủ thứ cho khoảng thời gian đang chọn. AI sẽ
                  tạo lần lượt theo lịch hiện hành.
                </div>
              ) : null}
              <div className="mb-5">
                <p className="mb-2 text-sm font-semibold text-slate-700">Nền tảng nội dung</p>
                <div className="flex flex-wrap gap-2">
                  {PLATFORM_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => { updateAi("platform_type", opt.value); updateAi("channel", ""); }}
                      className={`rounded-2xl px-4 py-2.5 text-sm font-semibold transition ${
                        aiForm.platform_type === opt.value
                          ? "bg-blue-600 text-white shadow-md"
                          : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {opt.icon} {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="grid gap-2 text-sm font-semibold text-slate-700">
                  Chu de goi y
                  <input
                    value={aiForm.topic}
                    onChange={(event) => updateAi("topic", event.target.value)}
                    className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white"
                  />
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700">
                  Mục tiêu
                  <input
                    value={aiForm.goal}
                    onChange={(event) => updateAi("goal", event.target.value)}
                    className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white"
                  />
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700">
                  Nhóm người đọc
                  <input
                    value={aiForm.audience}
                    onChange={(event) =>
                      updateAi("audience", event.target.value)
                    }
                    className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white"
                  />
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700">
                  Kênh chính
                  {channelSelect(aiForm.channel, (value) =>
                    updateAi("channel", value),
                  aiForm.platform_type || undefined)}
                  {channelWarning(selectedAiChannel)}
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700">
                  Định dạng
                  <select
                    value={aiForm.format}
                    onChange={(event) => updateAi("format", event.target.value)}
                    className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white"
                  >
                    {FORMAT_OPTIONS.map((format) => (
                      <option key={format}>{format}</option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700">
                  {mode === "single" ? "Ngày đăng" : "Ngày bắt đầu"}
                  <label className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3">
                    <CalendarIcon className="h-4 w-4 text-slate-500" />
                    <input
                      type="date"
                      value={aiForm.start_date}
                      onChange={(event) =>
                        updateAi("start_date", event.target.value)
                      }
                      className="w-full bg-transparent text-sm font-normal outline-none"
                    />
                  </label>
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700">
                  Giờ đăng mặc định
                  <label className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3">
                    <ClockIcon className="h-4 w-4 text-slate-500" />
                    <input
                      type="time"
                      value={aiForm.time_post || ''}
                      onChange={(event) =>
                        updateAi("time_post", event.target.value)
                      }
                      className="w-full bg-transparent text-sm font-normal outline-none"
                    />
                  </label>
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700 md:col-span-2">
                  Ghi chú thêm
                  <textarea
                    value={aiForm.note}
                    onChange={(event) => updateAi("note", event.target.value)}
                    className="min-h-28 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white"
                    placeholder="VD: ưu tiên video ngắn, giọng chuyên gia, CTA đặt lịch tư vấn..."
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={generateAiContent}
                disabled={loading || !canGenerateAiPlan}
                className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-slate-950 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-slate-950/15 transition hover:-translate-y-0.5 disabled:opacity-50"
              >
                <SparklesIcon className="h-4 w-4" />{" "}
                {loading ? "Đang tạo..." : "Giao việc cho Ban AI"}
              </button>
            </section>
          ) : null}

          {tab === "drafts" ? (
            <section className="grid gap-4">
              {drafts.length === 0 ? (
                <div className="rounded-[28px] border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                  Chua co ban nhap. Hay tu viet/paste content hoac tao bang AI.
                </div>
              ) : (
                drafts.map((draft, index) => (
                  <article
                    key={`${draft.post_id}-${index}`}
                    className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="inline-flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                          <span className="rounded-full bg-slate-100 px-2.5 py-1">
                            {draft.channel_name || "Chua chon kenh"}
                          </span>
                          {draft.platform ? (
                            <span className="rounded-full bg-blue-100 px-2.5 py-1 text-blue-700">
                              {draft.platform}
                            </span>
                          ) : null}
                          <span className="rounded-full bg-slate-100 px-2.5 py-1">
                            {draft.format || "Text"}
                          </span>
                          <span className="rounded-full bg-slate-100 px-2.5 py-1">
                            {draft.status || "draft"}
                          </span>
                        </div>
                        <h3 className="mt-3 text-lg font-bold text-slate-950">
                          {draft.title || draft.hook || "Ban nhap content"}
                        </h3>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setEditingDraft(editingDraft === index ? null : index)
                          }
                          className="rounded-2xl border border-slate-300 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50"
                        >
                          {editingDraft === index ? "Dong" : "Sua"}
                        </button>
                        <button
                          type="button"
                          onClick={() => saveDraft(index)}
                          disabled={loading}
                          className="rounded-2xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-slate-950/15 transition hover:-translate-y-0.5 disabled:opacity-50"
                        >
                          {loading ? "Dang luu..." : "Luu & Len lich"}
                        </button>
                      </div>
                    </div>

                    {/* ── Inline edit form ── */}
                    {editingDraft === index ? (
                      <div className="mt-4 grid gap-3 rounded-2xl border border-blue-200 bg-blue-50/50 p-4">
                        <label className="grid gap-1 text-sm font-semibold text-slate-700">
                          Tieu de
                          <input
                            value={draft.title || ""}
                            onChange={(e) =>
                              setDrafts((prev) =>
                                prev.map((d, i) =>
                                  i === index ? { ...d, title: e.target.value } : d,
                                ),
                              )
                            }
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
                          />
                        </label>
                        <label className="grid gap-1 text-sm font-semibold text-slate-700">
                          Hook
                          <input
                            value={draft.hook || ""}
                            onChange={(e) =>
                              setDrafts((prev) =>
                                prev.map((d, i) =>
                                  i === index ? { ...d, hook: e.target.value } : d,
                                ),
                              )
                            }
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
                          />
                        </label>
                        <label className="grid gap-1 text-sm font-semibold text-slate-700">
                          Noi dung
                          <textarea
                            value={draft.content || ""}
                            onChange={(e) =>
                              setDrafts((prev) =>
                                prev.map((d, i) =>
                                  i === index
                                    ? { ...d, content: e.target.value }
                                    : d,
                                ),
                              )
                            }
                            rows={6}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm leading-6 outline-none focus:border-blue-500"
                          />
                        </label>
                        <div className="grid gap-3 md:grid-cols-2">
                          <label className="grid gap-1 text-sm font-semibold text-slate-700">
                            CTA
                            <input
                              value={draft.cta || ""}
                              onChange={(e) =>
                                setDrafts((prev) =>
                                  prev.map((d, i) =>
                                    i === index
                                      ? { ...d, cta: e.target.value }
                                      : d,
                                  ),
                                )
                              }
                              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
                            />
                          </label>
                          <label className="grid gap-1 text-sm font-semibold text-slate-700">
                            Hashtags
                            <input
                              value={draft.hashtags || ""}
                              onChange={(e) =>
                                setDrafts((prev) =>
                                  prev.map((d, i) =>
                                    i === index
                                      ? { ...d, hashtags: e.target.value }
                                      : d,
                                  ),
                                )
                              }
                              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
                            />
                          </label>
                        </div>

                        {/* AI Rewrite */}
                        <div className="mt-2 rounded-xl border border-purple-200 bg-purple-50/50 p-3">
                          <p className="mb-2 text-xs font-bold text-purple-700">
                            AI viet lai tu mo ta
                          </p>
                          <div className="flex gap-2">
                            <input
                              value={rewritePrompt}
                              onChange={(e) => setRewritePrompt(e.target.value)}
                              placeholder="VD: Viet ngan gon hon, giong van than thien..."
                              className="flex-1 rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm outline-none focus:border-purple-500"
                            />
                            <button
                              type="button"
                              onClick={() => rewriteDraftWithAi(index)}
                              disabled={loading || !rewritePrompt.trim()}
                              className="rounded-xl bg-purple-600 px-4 py-2 text-sm font-bold text-white hover:bg-purple-700 disabled:opacity-50"
                            >
                              {loading ? "..." : "AI Viet lai"}
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                        {draft.hook ? (
                          <p className="mt-4 font-semibold text-slate-800">
                            {draft.hook}
                          </p>
                        ) : null}
                        <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-600">
                          {draft.content}
                        </p>
                        {draft.cta ? (
                          <p className="mt-3 text-sm font-semibold text-slate-800">
                            CTA: {draft.cta}
                          </p>
                        ) : null}
                        {draft.hashtags ? (
                          <p className="mt-2 text-sm text-slate-500">
                            {draft.hashtags}
                          </p>
                        ) : null}
                      </>
                    )}
                  </article>
                ))
              )}
            </section>
          ) : null}
        </div>
      </div>
    </main>
  );
}
