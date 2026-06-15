"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";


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
    account_id: String(raw?.account_id || raw?.user_id || raw?.accountId || raw?.["ID"] || ""),
    access_token: String(raw?.access_token || raw?.token || raw?.Token || raw?.["Access Token"] || ""),
    refresh_token: String(raw?.refresh_token || raw?.["Refresh Token"] || ""),
    cookie: String(raw?.cookie || raw?.Cookie || ""),
    extra_key: String(raw?.extra_key || raw?.key_other || raw?.other_key || raw?.["Key khác"] || raw?.["Other Key"] || ""),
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
  if (platform === "facebook_page") {
    return [
      ["channel_name", "Tên kênh"],
      ["page_id", "Page ID"],
      ["access_token", "Token"],
    ] as const;
  }

  if (platform === "facebook_profile") {
    return [
      ["cookie", "Cookie/cURL"],
    ] as const;
  }

  return [
    ["channel_name", "Tên kênh"],
  ] as const;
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
  const payload = {
    id: form.id,
    platform: form.platform,
    channel_name: form.channel_name || form.display_name,
    display_name: form.display_name,
    enabled: form.enabled,
    page_id: form.platform === "facebook_page" ? form.page_id : "",
    account_id: form.platform === "facebook_profile" ? (form.account_id || form.page_id) : "",
    access_token: form.platform === "facebook_page" ? form.access_token : "",
    refresh_token: form.refresh_token,
    cookie: form.platform === "facebook_profile" ? form.cookie : "",
    extra_key: form.extra_key,
    key_other: form.extra_key,
    other_key: form.extra_key,
    note: form.note,
  };

  const res = await fetch(API_BASE, {
    method: mode === "edit" ? "PATCH" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await readJson(res);
  return normalizeChannel({ ...payload, ...(data?.item || data?.channel || data?.data || {}) });
}


function StatCard({ label, value, tone = "default" }: { label: string; value: number; tone?: "default" | "success" | "danger" }) {
  const styles =
    tone === "success"
      ? "border-emerald-200 bg-white text-emerald-700"
      : tone === "danger"
        ? "border-red-200 bg-red-50 text-red-700"
        : "border-slate-200 bg-white text-slate-900";

  return (
    <div className={`rounded-3xl border px-5 py-4 shadow-sm ${styles}`}>
      <div className="text-sm font-semibold text-slate-500">{label}</div>
      <div className="mt-2 text-5xl font-bold leading-none">{value}</div>
    </div>
  );
}

function PlatformCard({
  meta,
  total,
  active,
  needsUpdate,
  onAdd,
}: {
  meta: PlatformMeta;
  total: number;
  active: number;
  needsUpdate: number;
  onAdd: () => void;
}) {
  return (
    <article className="rounded-[32px] border border-slate-200 bg-white px-8 py-7 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <Link href={`/channels/${meta.key}`} className="flex items-center gap-4">
          <img src={meta.icon} alt={meta.subtitle} className="h-14 w-14 rounded-2xl object-cover" />
          <div>
            <div className={`text-2xl font-bold ${meta.accentText}`}>{meta.title}</div>
            <div className="text-sm font-medium text-slate-500">{meta.subtitle}</div>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          <button type="button" onClick={onAdd} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">+ Thêm</button>
          <Link href={`/channels/${meta.key}`} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            Chỉnh sửa
          </Link>
        </div>
      </div>

      <Link href={`/channels/${meta.key}`} className="mt-6 block space-y-2 text-[18px] leading-8">
        <div>
          <span className={`${meta.accentText} font-medium`}>Số lượng: </span>
          <span className={`${meta.accentText} font-bold`}>{total}</span>
          <span className="ml-1 text-slate-500">kênh</span>
        </div>
        <div>
          <span className={`${meta.accentText} font-medium`}>Active: </span>
          <span className={`${meta.accentText} font-bold`}>{active}</span>
          <span className="ml-1 text-slate-500">kênh</span>
        </div>
        <div>
          <span className="font-medium text-red-600">Thiếu thông tin: </span>
          <span className="font-bold text-red-600">{needsUpdate}</span>
          <span className="ml-1 text-slate-500">kênh</span>
        </div>
      </Link>
    </article>
  );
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
              Sửa trong popup, lưu đúng kênh theo ID. Mục “Key khác” sẽ cập nhật đúng channel đang chọn.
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
                onChange={(event) => {
                  const nextPlatform = event.target.value as ChannelPlatform;
                  setForm((prev) => ({
                    ...prev,
                    platform: nextPlatform,
                    page_id: nextPlatform === "facebook_page" ? prev.page_id : "",
                    access_token: nextPlatform === "facebook_page" ? prev.access_token : "",
                    account_id: nextPlatform === "facebook_profile" ? prev.account_id : "",
                    cookie: nextPlatform === "facebook_profile" ? prev.cookie : "",
                    refresh_token: "",
                    extra_key: "",
                  }));
                }}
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
              <label className="grid gap-2 text-sm font-medium text-slate-700">
                Tên kênh
                <input
                  value={form.channel_name}
                  onChange={(event) => setForm((prev) => ({ ...prev, channel_name: event.target.value }))}
                  className="rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-slate-900"
                />
              </label>
            ) : null}

            {form.platform === "facebook_profile" ? (
              <label className="grid gap-2 text-sm font-medium text-slate-700">
                Tên hiển thị
                <input
                  value={form.display_name}
                  onChange={(event) => setForm((prev) => ({ ...prev, display_name: event.target.value }))}
                  placeholder="Không bắt buộc. Hệ thống có thể tự cập nhật sau"
                  className="rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-slate-900"
                />
              </label>
            ) : null}

            {form.platform === "facebook_page" ? (
              <label className="grid gap-2 text-sm font-medium text-slate-700">
                Page ID
                <input
                  value={form.page_id}
                  onChange={(event) => setForm((prev) => ({ ...prev, page_id: event.target.value }))}
                  className="rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-slate-900"
                />
              </label>
            ) : null}

            {form.platform === "facebook_profile" ? (
              <label className="grid gap-2 text-sm font-medium text-slate-700">
                ID
                <input
                  value={form.account_id}
                  onChange={(event) => setForm((prev) => ({ ...prev, account_id: event.target.value }))}
                  placeholder="Không bắt buộc. Hệ thống có thể tự lấy từ Cookie/cURL"
                  className="rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-slate-900"
                />
              </label>
            ) : null}

            {form.platform === "facebook_page" ? (
              <label className="grid gap-2 text-sm font-medium text-slate-700 md:col-span-2">
                Token
                <textarea
                  value={form.access_token}
                  onChange={(event) => setForm((prev) => ({ ...prev, access_token: event.target.value }))}
                  className="min-h-[92px] rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-slate-900"
                />
              </label>
            ) : null}

            {form.platform === "facebook_profile" ? (
              <label className="grid gap-2 text-sm font-medium text-slate-700 md:col-span-2">
                Cookie/cURL
                <textarea
                  value={form.cookie}
                  onChange={(event) => setForm((prev) => ({ ...prev, cookie: event.target.value }))}
                  placeholder="Bắt buộc. Dán Cookie hoặc nguyên lệnh cURL Facebook"
                  className="min-h-[120px] rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-slate-900"
                />
              </label>
            ) : null}

            <label className="grid gap-2 text-sm font-medium text-slate-700 md:col-span-2">
              Ghi chú
              <textarea
                value={form.note}
                onChange={(event) => setForm((prev) => ({ ...prev, note: event.target.value }))}
                className="min-h-[88px] rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-slate-900"
              />
            </label>
          </div>

          <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-600">
            <div className="font-semibold text-slate-900">Các trường bắt buộc cho nền tảng này</div>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {requiredFieldLabels(form.platform).map(([, label]) => <li key={label}>{label}</li>)}
            </ul>

            {form.platform === "facebook_profile" ? (
              <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50 px-3 py-3 text-sm leading-6 text-slate-700">
                Nguồn plugin lấy cURL:{" "}
                <a
                  href="https://chromewebstore.google.com/detail/curl-ws-capture/igmmkgnohedocmchhoanfjahlnddbkpm"
                  target="_blank"
                  rel="noopener noreferrer"
                  title="cURL & WS Capture"
                  className="font-bold text-blue-700 underline underline-offset-2 hover:text-blue-900"
                >
                  cURL &amp; WS Capture
                </a>
                . Cài plugin, mở Facebook cá nhân, thực hiện thao tác đăng bài hoặc mở composer, sau đó copy cURL và dán vào trường Cookie/cURL.
              </div>
            ) : null}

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


export default function ChannelSettingsPage() {
  const [channels, setChannels] = useState<ChannelSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  const platformGroups = useMemo(
    () =>
      PLATFORM_ORDER.map((platform) => {
        const meta = PLATFORM_META[platform];
        const items = channels.filter((item) => item.platform === platform);
        return {
          meta,
          total: items.length,
          active: items.filter((item) => item.enabled).length,
          needsUpdate: items.filter((item) => countMissing(item) > 0).length,
        };
      }),
    [channels],
  );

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

  function openCreateModal(platform?: ChannelPlatform) {
    setModalMode("create");
    setForm({ ...EMPTY_FORM, platform: platform || "facebook_page" });
    setError("");
    setMessage("");
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setForm(EMPTY_FORM);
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

  const totalChannels = channels.length;
  const connectedChannels = channels.filter((item) => item.enabled).length;
  const needsUpdateChannels = channels.filter((item) => countMissing(item) > 0).length;

  return (
    <main className="min-h-screen bg-slate-100 px-5 py-5 text-slate-900 md:px-8">
      <div className="mx-auto max-w-[1320px]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-5xl font-bold tracking-tight text-slate-950">Kết nối kênh đăng</h1>
            <p className="mt-2 text-sm text-slate-500">Quản lý các kênh mạng xã hội. Nhập thông tin xác thực cho từng nền tảng, hệ thống sẽ tự động đăng bài theo lịch.</p>
          </div>

          <div className="flex items-center gap-3">
            <button type="button" onClick={() => openCreateModal()} className="rounded-2xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700">
              + Thêm kênh mới
            </button>
            <button type="button" onClick={loadChannels} className="rounded-2xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              Tải lại
            </button>
          </div>
        </div>

        {message ? <div className="mt-5 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div> : null}
        {error && !modalOpen ? <div className="mt-5 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}

        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Tổng kênh" value={totalChannels} />
          <StatCard label="Đã kết nối" value={connectedChannels} tone="success" />
          <StatCard label="Cần cập nhật" value={needsUpdateChannels} tone="danger" />
          <StatCard label="Nền tảng" value={PLATFORM_ORDER.length} />
        </div>

        <div className="mt-8 grid gap-7 md:grid-cols-2 xl:grid-cols-3">
          {platformGroups.map((group) => (
            <PlatformCard
              key={group.meta.key}
              meta={group.meta}
              total={group.total}
              active={group.active}
              needsUpdate={group.needsUpdate}
              onAdd={() => openCreateModal(group.meta.key)}
            />
          ))}
        </div>

        {loading ? <div className="mt-8 text-sm text-slate-500">Đang tải dữ liệu kênh...</div> : null}
      </div>

      <ChannelModal open={modalOpen} mode={modalMode} form={form} setForm={setForm} saving={saving} error={error} onClose={closeModal} onSubmit={saveChannel} />
    </main>
  );
}
