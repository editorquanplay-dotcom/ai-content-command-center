"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";


type ChannelPlatform =
  | "facebook_page"
  | "facebook_profile"
  | "tiktok"
  | "youtube"
  | "linkedin_page"
  | "instagram_page";

type ChannelSetting = {
  id: string;
  platform: ChannelPlatform;
  channel_name: string;
  display_name: string;
  enabled: boolean;
  status?: string;
  page_id?: string;
  account_id?: string;
  access_token?: string;
  refresh_token?: string;
  cookie?: string;
  extra_key?: string;
  key_other?: string;
  other_key?: string;
  note?: string;
  curl?: string;
  created_at?: string;
  updated_at?: string;
};

type FormState = {
  id?: string;
  platform: ChannelPlatform;
  channel_name: string;
  display_name: string;
  enabled: boolean;
  page_id: string;
  account_id: string;
  access_token: string;
  refresh_token: string;
  cookie: string;
  extra_key: string;
  note: string;
  curl: string;
};

type PlatformMeta = {
  key: ChannelPlatform;
  title: string;
  subtitle: string;
  icon: string;
  accentText: string;
};

const API_BASE = "/api/channel-settings";

const PLATFORM_ORDER: ChannelPlatform[] = [
  "facebook_page",
  "facebook_profile",
  "tiktok",
  "youtube",
  "linkedin_page",
  "instagram_page",
];

const PLATFORM_META: Record<ChannelPlatform, PlatformMeta> = {
  facebook_page: {
    key: "facebook_page",
    title: "Fanpage",
    subtitle: "Facebook",
    icon: "/icons/facebook-page.png",
    accentText: "text-blue-600",
  },
  facebook_profile: {
    key: "facebook_profile",
    title: "Facebook cá nhân",
    subtitle: "Facebook",
    icon: "/icons/facebook-profile.png",
    accentText: "text-blue-600",
  },
  tiktok: {
    key: "tiktok",
    title: "Tiktok",
    subtitle: "TikTok",
    icon: "/icons/tiktok.png",
    accentText: "text-black",
  },
  youtube: {
    key: "youtube",
    title: "Youtube",
    subtitle: "YouTube",
    icon: "/icons/youtube.png",
    accentText: "text-red-600",
  },
  linkedin_page: {
    key: "linkedin_page",
    title: "Fanpage",
    subtitle: "LinkedIn",
    icon: "/icons/linkedin.png",
    accentText: "text-sky-700",
  },
  instagram_page: {
    key: "instagram_page",
    title: "Fanpage",
    subtitle: "Instagram",
    icon: "/icons/instagram.png",
    accentText: "text-pink-600",
  },
};

const EMPTY_FORM: FormState = {
  platform: "facebook_page",
  channel_name: "",
  display_name: "",
  enabled: true,
  page_id: "",
  account_id: "",
  access_token: "",
  refresh_token: "",
  cookie: "",
  extra_key: "",
  note: "",
  curl: "",
};

function normalizeChannel(raw: any): ChannelSetting {
  const id =
    String(raw?.id || raw?._id || raw?.channel_id || raw?.page_id || raw?.account_id || "").trim() ||
    crypto.randomUUID();

  return {
    id,
    platform: (raw?.platform || "facebook_page") as ChannelPlatform,
    channel_name: String(raw?.channel_name || raw?.name || raw?.Name || ""),
    display_name: String(raw?.display_name || raw?.label || raw?.title || raw?.["Tên hiển thị"] || raw?.Name || ""),
    enabled: Boolean(raw?.enabled ?? raw?.active ?? raw?.Status === "active" ?? true),
    status: String(raw?.status || ""),
    page_id: String(raw?.page_id || raw?.pageId || raw?.["Page ID"] || raw?.["ID/Page ID"] || ""),
    account_id: String(raw?.account_id || raw?.user_id || raw?.accountId || raw?.["Account ID"] || ""),
    access_token: String(raw?.access_token || raw?.token || raw?.Token || raw?.["Access Token"] || ""),
    refresh_token: String(raw?.refresh_token || raw?.["Refresh Token"] || ""),
    cookie: String(raw?.cookie || raw?.Cookie || ""),
    extra_key: String(raw?.extra_key || raw?.key_other || raw?.other_key || raw?.["Key khác"] || raw?.["Other Key"] || ""),
    curl: String(raw?.curl || raw?.raw_curl || raw?.curl_json || raw?.["cURL"] || ""),
    note: String(raw?.note || raw?.Note || raw?.["Ghi chú"] || ""),
    created_at: raw?.created_at || "",
    updated_at: raw?.updated_at || "",
  };
}

function buildForm(item?: Partial<ChannelSetting>): FormState {
  return {
    id: item?.id,
    platform: (item?.platform as ChannelPlatform) || "facebook_page",
    channel_name: item?.channel_name || "",
    display_name: item?.display_name || "",
    enabled: item?.enabled ?? true,
    page_id: item?.page_id || "",
    account_id: item?.account_id || item?.page_id || "",
    access_token: item?.access_token || "",
    refresh_token: item?.refresh_token || "",
    cookie: item?.cookie || "",
    extra_key: item?.extra_key || item?.key_other || item?.other_key || "",
    note: item?.note || "",
  };
}

function requiredFieldLabels(platform: ChannelPlatform) {
  switch (platform) {
    case "facebook_page":
      return [["display_name", "Tên hiển thị"], ["page_id", "Page ID"], ["access_token", "Access token"]] as const;
    case "facebook_profile":
      return [["display_name", "Tên hiển thị"], ["curl", "cURL / JSON session từ cURL & WS Capture"]] as const;
    case "tiktok":
      return [["display_name", "Tên hiển thị"], ["account_id", "Account ID"], ["access_token", "Access token"]] as const;
    case "youtube":
      return [["display_name", "Tên hiển thị"], ["account_id", "Channel ID"], ["refresh_token", "Refresh token"]] as const;
    case "linkedin_page":
      return [["display_name", "Tên hiển thị"], ["account_id", "Organization ID"], ["access_token", "Access token"]] as const;
    case "instagram_page":
      return [["display_name", "Tên hiển thị"], ["account_id", "Instagram Business ID"], ["access_token", "Access token"]] as const;
  }
}

function countMissing(item: ChannelSetting) {
  return requiredFieldLabels(item.platform).filter(([key]) => !String((item as any)[key] || "").trim()).length;
}

function friendlyError(error: unknown) {
  const text = String(error || "");
  if (!text) return "Có lỗi xảy ra. Vui lòng thử lại.";
  if (text.includes("Failed to fetch")) return "Không kết nối được máy chủ. Vui lòng kiểm tra API backend.";
  if (text.includes("Unexpected token <")) return "API trả về HTML thay vì JSON. Vui lòng kiểm tra route /api/channel-settings.";
  return text;
}

async function readJson(res: Response) {
  const data = await res.json().catch(() => null);
  if (!res.ok || data?.ok === false) throw new Error(data?.error || data?.message || "Yêu cầu thất bại.");
  return data;
}

function collectItems(data: any) {
  const rawItems = Array.isArray(data?.channels)
    ? data.channels
    : Array.isArray(data?.items)
      ? data.items
      : Array.isArray(data?.data)
        ? data.data
        : [];
  return rawItems.map(normalizeChannel);
}

function maskSecret(value?: string) {
  const raw = String(value || "");
  if (!raw) return "Chưa có";
  if (raw.length < 18) return "Đã cấu hình";
  return `${raw.slice(0, 8)}...${raw.slice(-5)}`;
}

async function saveChannelRequest(mode: "create" | "edit", form: FormState) {
  if (form.platform === "facebook_profile") {
    const channelName = String(form.display_name || form.channel_name || "").trim();
    const curlText = String(form.curl || "").trim();

    if (!channelName) {
      throw new Error("Vui lòng nhập tên hiển thị.");
    }

    if (!curlText) {
      throw new Error("Vui lòng dán JSON/cURL session từ plugin cURL & WS Capture.");
    }

    const res = await fetch("/api/facebook-profile-curl/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        channel_name: channelName,
        channel_id: form.account_id || form.page_id || "",
        curl: curlText,
        note: form.note || "",
      }),
    });

    const data = await readJson(res);

    return normalizeChannel({
      id: data?.channel_id || data?.detected?.fb_user_id || form.account_id || form.page_id || channelName,
      platform: "facebook_profile",
      channel_name: channelName,
      display_name: channelName,
      account_id: data?.channel_id || form.account_id || "",
      page_id: data?.channel_id || form.page_id || "",
      enabled: form.enabled,
      note: form.note,
      fb_friendly_name: data?.detected?.friendly_name || "FBSessionCapture",
      // Không gửi fb_variables placeholder. Dữ liệu import do API ghi trực tiếp vào Sheet.
    });
  }
  const payload = {
    id: form.id,
    platform: form.platform,
    channel_name: form.channel_name || form.display_name,
    display_name: form.display_name,
    enabled: form.enabled,
    page_id: form.page_id,
    account_id: form.account_id || form.page_id,
    access_token: form.access_token,
    refresh_token: form.refresh_token,
    cookie: form.cookie,
    extra_key: form.extra_key,
    key_other: form.extra_key,
    other_key: form.extra_key,
    note: form.note,
    curl: form.curl,
  };

  const res = await fetch(API_BASE, {
    method: mode === "edit" ? "PATCH" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await readJson(res);
  return normalizeChannel({ ...payload, ...(data?.item || data?.channel || data?.data || {}) });
}


function ChannelModal({
  open,
  mode,
  form,
  setForm,
  saving,
  error,
  onClose,
  onSubmit,
}: {
  open: boolean;
  mode: "create" | "edit";
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  saving: boolean;
  error: string;
  onClose: () => void;
  onSubmit: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-3xl rounded-[28px] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
          <div>
            <h3 className="text-2xl font-bold text-slate-900">
              {mode === "create" ? "Thêm kênh mới" : "Cập nhật kênh đăng"}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Fanpage chỉ cần Page ID và Access token. Facebook cá nhân dùng JSON/cURL session từ plugin cURL & WS Capture để server kiểm tra và cập nhật dữ liệu.
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">
            Đóng
          </button>
        </div>

        <div className="max-h-[75vh] overflow-y-auto px-6 py-5">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="grid gap-2 text-sm font-medium text-slate-700">
              Nền tảng
              <select
                value={form.platform}
                onChange={(event) => setForm((prev) => ({ ...prev, platform: event.target.value as ChannelPlatform }))}
                className="rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-slate-900"
              >
                {PLATFORM_ORDER.map((platform) => (
                  <option key={platform} value={platform}>
                    {PLATFORM_META[platform].subtitle} - {PLATFORM_META[platform].title}
                  </option>
                ))}
              </select>
            </label>

            {form.platform === "facebook_page" ? (
              <>
                <label className="grid gap-2 text-sm font-medium text-slate-700">
                  Tên kênh
                  <input
                    value={form.channel_name}
                    onChange={(event) => setForm((prev) => ({ ...prev, channel_name: event.target.value, display_name: event.target.value }))}
                    className="rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-slate-900"
                  />
                </label>

                <label className="grid gap-2 text-sm font-medium text-slate-700">
                  Page ID / Account ID
                  <input
                    value={form.page_id || form.account_id}
                    onChange={(event) => setForm((prev) => ({ ...prev, page_id: event.target.value, account_id: event.target.value }))}
                    className="rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-slate-900"
                  />
                </label>

                <label className="grid gap-2 text-sm font-medium text-slate-700 md:col-span-2">
                  Access token
                  <textarea
                    value={form.access_token}
                    onChange={(event) => setForm((prev) => ({ ...prev, access_token: event.target.value }))}
                    className="min-h-[92px] rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-slate-900"
                  />
                </label>
              </>
            ) : form.platform === "facebook_profile" ? (
              <>
                <label className="grid gap-2 text-sm font-medium text-slate-700">
                  Tên hiển thị
                  <input
                    value={form.display_name || form.channel_name}
                    onChange={(event) => setForm((prev) => ({ ...prev, display_name: event.target.value, channel_name: event.target.value }))}
                    className="rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-slate-900"
                  />
                </label>

                <label className="grid gap-2 text-sm font-medium text-slate-700">
                  ID / Account ID
                  <input
                    value={form.account_id || form.page_id}
                    placeholder="Không bắt buộc, server sẽ tự lấy từ cURL nếu bỏ trống"
                    onChange={(event) => setForm((prev) => ({ ...prev, account_id: event.target.value, page_id: event.target.value }))}
                    className="rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-slate-900"
                  />
                </label>

                <label className="grid gap-2 text-sm font-medium text-slate-700 md:col-span-2">
                  <span>
                    cURL / JSON session Facebook cá nhân
                    <span className="mt-1 block text-xs font-normal leading-5 text-slate-500">
                      Lấy JSON/cURL từ plugin cURL &amp; WS Capture khi đang đăng nhập Facebook. Không bắt buộc ComposerStoryCreateMutation; server sẽ dùng session để kiểm tra và cập nhật Sheet.
                    </span>
                  </span>
                  <textarea
                    value={form.curl || ""}
                    onChange={(event) => setForm((prev) => ({ ...prev, curl: event.target.value }))}
                    placeholder="Dán JSON/cURL session từ plugin cURL & WS Capture tại đây"
                    className="min-h-[180px] rounded-xl border border-slate-300 px-3 py-3 font-mono text-xs font-normal leading-5 outline-none focus:border-slate-900"
                  />
                </label>
              </>
            ) : (
              <>
                <label className="grid gap-2 text-sm font-medium text-slate-700">
                  Tên hiển thị
                  <input value={form.display_name} onChange={(event) => setForm((prev) => ({ ...prev, display_name: event.target.value }))} className="rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-slate-900" />
                </label>

                <label className="grid gap-2 text-sm font-medium text-slate-700">
                  Account ID
                  <input
                    value={form.page_id || form.account_id}
                    onChange={(event) => setForm((prev) => ({ ...prev, page_id: event.target.value, account_id: event.target.value }))}
                    className="rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-slate-900"
                  />
                </label>

                <label className="grid gap-2 text-sm font-medium text-slate-700 md:col-span-2">
                  Access token
                  <textarea value={form.access_token} onChange={(event) => setForm((prev) => ({ ...prev, access_token: event.target.value }))} className="min-h-[92px] rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-slate-900" />
                </label>

                <label className="grid gap-2 text-sm font-medium text-slate-700">
                  Refresh token
                  <input value={form.refresh_token} onChange={(event) => setForm((prev) => ({ ...prev, refresh_token: event.target.value }))} className="rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-slate-900" />
                </label>

                <label className="grid gap-2 text-sm font-medium text-slate-700">
                  Key khác
                  <input value={form.extra_key} onChange={(event) => setForm((prev) => ({ ...prev, extra_key: event.target.value }))} className="rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-slate-900" />
                </label>
              </>
            )}

            <label className="grid gap-2 text-sm font-medium text-slate-700 md:col-span-2">
              Ghi chú
              <textarea value={form.note} onChange={(event) => setForm((prev) => ({ ...prev, note: event.target.value }))} className="min-h-[88px] rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-slate-900" />
            </label>
          </div>

          <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-600">
            <div className="font-semibold text-slate-900">Các trường bắt buộc cho nền tảng này</div>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {requiredFieldLabels(form.platform).map(([, label]) => <li key={label}>{label}</li>)}
            </ul>
            <label className="mt-3 flex items-center gap-2 font-medium text-slate-800">
              <input type="checkbox" checked={form.enabled} onChange={(event) => setForm((prev) => ({ ...prev, enabled: event.target.checked }))} />
              Bật kênh này
            </label>
          </div>

          {error ? <div className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 px-6 py-4">
          <button type="button" onClick={onClose} className="rounded-2xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">Hủy</button>
          <button type="button" onClick={onSubmit} disabled={saving} className="rounded-2xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">
            {saving ? "Đang lưu..." : mode === "create" ? "Lưu kênh" : "Cập nhật kênh"}
          </button>
        </div>
      </div>
    </div>
  );
}


export default function ChannelPlatformPage() {
  const params = useParams();
  const platform = String(params?.platform || "facebook_page") as ChannelPlatform;
  const meta = PLATFORM_META[platform] || PLATFORM_META.facebook_page;

  const [channels, setChannels] = useState<ChannelSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [form, setForm] = useState<FormState>({ ...EMPTY_FORM, platform });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const filtered = useMemo(() => channels.filter((item) => item.platform === platform), [channels, platform]);

  async function loadChannels() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(API_BASE, { method: "GET", cache: "no-store" });
      const data = await readJson(res);
      setChannels(collectItems(data));
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadChannels();
  }, []);

  function openCreateModal() {
    setModalMode("create");
    setForm({ ...EMPTY_FORM, platform });
    setError("");
    setMessage("");
    setModalOpen(true);
  }

  function openEditModal(item: ChannelSetting) {
    setModalMode("edit");
    setForm(buildForm(item));
    setError("");
    setMessage("");
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setForm({ ...EMPTY_FORM, platform });
    setError("");
  }

  function validateForm() {
    for (const [key, label] of requiredFieldLabels(form.platform)) {
      if (!String((form as any)[key] || "").trim()) return `Vui lòng nhập ${label}.`;
    }
    return "";
  }

  async function saveChannel() {
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const saved = await saveChannelRequest(modalMode, form);
      setChannels((previous) => {
        if (modalMode === "edit" && form.id) {
          return previous.map((item) =>
            item.id === form.id
              ? { ...item, ...saved, id: form.id, extra_key: form.extra_key, key_other: form.extra_key, other_key: form.extra_key }
              : item,
          );
        }
        return [saved, ...previous];
      });
      setMessage(modalMode === "edit" ? "Đã cập nhật kênh thành công." : "Đã thêm kênh mới thành công.");
      closeModal();
      await loadChannels();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 px-5 py-5 text-slate-900 md:px-8">
      <div className="mx-auto max-w-[1320px]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link href="/channels" className="mb-3 inline-flex rounded-full border border-slate-200 bg-white px-3 py-1 text-sm font-semibold text-slate-600 hover:bg-slate-50">
              ← Quay lại tổng quan
            </Link>
            <div className="flex items-center gap-4">
              <img src={meta.icon} alt={meta.subtitle} className="h-14 w-14 rounded-2xl object-cover" />
              <div>
                <h1 className="text-5xl font-bold tracking-tight text-slate-950">{meta.subtitle} - {meta.title}</h1>
                <p className="mt-2 text-sm text-slate-500">Danh sách kênh thuộc nền tảng này. Có thể thêm mới, chỉnh sửa và lưu trực tiếp trong popup.</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button type="button" onClick={openCreateModal} className="rounded-2xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700">
              + Thêm kênh mới
            </button>
            <button type="button" onClick={loadChannels} className="rounded-2xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              Tải lại
            </button>
          </div>
        </div>

        {message ? <div className="mt-5 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div> : null}
        {error && !modalOpen ? <div className="mt-5 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}

        <div className="mt-7 overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-sm">
          <div className="grid grid-cols-[1.2fr_1fr_1fr_1fr_0.8fr] border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm font-bold text-slate-600">
            <div>Kênh</div>
            <div>ID</div>
            <div>Token / Cookie</div>
            <div>Key khác</div>
            <div className="text-right">Thao tác</div>
          </div>

          {filtered.map((item) => (
            <div key={item.id} className="grid grid-cols-[1.2fr_1fr_1fr_1fr_0.8fr] items-center gap-3 border-b border-slate-100 px-5 py-4 text-sm">
              <div>
                <div className="font-bold text-slate-950">{item.display_name || item.channel_name || "Chưa đặt tên"}</div>
                <div className="mt-1 text-xs text-slate-500">{item.enabled ? "Đang bật" : "Đang tắt"} · Thiếu {countMissing(item)} trường</div>
              </div>
              <div className="text-slate-600">{item.page_id || item.account_id || "Chưa có"}</div>
              <div className="text-slate-600">{maskSecret(item.access_token || item.cookie || item.refresh_token)}</div>
              <div className="text-slate-600">{item.extra_key || "Chưa có"}</div>
              <div className="text-right">
                <button type="button" onClick={() => openEditModal(item)} className="rounded-xl border border-slate-200 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50">
                  Sửa
                </button>
              </div>
            </div>
          ))}

          {!loading && filtered.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              Chưa có kênh nào. Bấm “Thêm kênh mới” để tạo kênh đầu tiên.
            </div>
          ) : null}
        </div>

        {loading ? <div className="mt-8 text-sm text-slate-500">Đang tải dữ liệu kênh...</div> : null}
      </div>

      <ChannelModal open={modalOpen} mode={modalMode} form={form} setForm={setForm} saving={saving} error={error} onClose={closeModal} onSubmit={saveChannel} />
    </main>
  );
}
