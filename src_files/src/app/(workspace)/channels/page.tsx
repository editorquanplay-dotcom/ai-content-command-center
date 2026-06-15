"use client";

import { useEffect, useMemo, useState } from "react";

type ChannelItem = {
  name: string;
  platform?: string;
  channelId?: string;
  pageId?: string;
  tokenHint?: string;
  hasToken?: boolean;
  hasId?: boolean;
  tokenStatus?: string;
  idStatus?: string;
  missingFields?: string[];
  sheetName?: string;
  group?: string;
  active?: boolean;
};

type FormState = {
  channel_name: string;
  platform: string;
  channel_id: string;
  token: string;
  credential_name: string;
};

const EMPTY_FORM: FormState = {
  channel_name: "",
  platform: "facebook_page",
  channel_id: "",
  token: "",
  credential_name: "",
};

function platformLabel(value?: string) {
  const key = String(value || "").toLowerCase();
  if (key.includes("profile") || key.includes("personal")) return "Facebook cá nhân";
  if (key.includes("page") || key.includes("facebook")) return "Facebook Fanpage";
  if (key.includes("tiktok")) return "TikTok";
  if (key.includes("youtube")) return "YouTube";
  if (key.includes("linkedin")) return "LinkedIn";
  return value || "Chưa set";
}

function statusBadge(ok: boolean | undefined, okText: string, missingText: string) {
  if (ok) {
    return <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">{okText}</span>;
  }

  return <span className="rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-bold text-red-700">{missingText}</span>;
}

export default function ChannelsPage() {
  const [items, setItems] = useState<ChannelItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [source, setSource] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<FormState>(EMPTY_FORM);

  async function loadChannels() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/channel-settings", { cache: "no-store" });
      const data = await response.json();

      if (!response.ok || data?.ok === false) {
        throw new Error(data?.error || "Không đọc được danh sách kênh");
      }

      setItems(Array.isArray(data.items) ? data.items : []);
      setSource(data.source || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không đọc được danh sách kênh");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadChannels();
  }, []);

  const stats = useMemo(() => {
    const total = items.length;
    const connected = items.filter((item) => item.hasId && item.hasToken).length;
    const missing = items.filter((item) => !item.hasId || !item.hasToken).length;
    const platforms = new Set(items.map((item) => platformLabel(item.platform))).size;

    return { total, connected, missing, platforms };
  }, [items]);

  function startEdit(item: ChannelItem) {
    setMessage("");
    setError("");
    setEditing({
      channel_name: item.name || "",
      platform: item.platform || "facebook_page",
      channel_id: item.channelId || item.pageId || "",
      token: "",
      credential_name: "",
    });
  }

  async function saveChannel() {
    setSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/channel-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify(editing),
      });

      const data = await response.json();
      if (!response.ok || data?.ok === false) {
        throw new Error(data?.error || "Không lưu được kênh");
      }

      setMessage("Đã gửi cập nhật kênh sang n8n/AppScript. Bấm Tải lại để kiểm tra lại file quản lý.");
      setEditing(EMPTY_FORM);
      await loadChannels();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không lưu được kênh");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="px-3 py-4">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Kết nối kênh đăng</h1>
          <p className="mt-1 text-sm text-slate-600">
            Danh sách này đồng bộ từ file quản lý kênh trong Google Sheet. Kênh thiếu ID hoặc token sẽ được báo đỏ để cập nhật.
          </p>
          {source ? <p className="mt-2 text-xs font-semibold text-slate-500">Nguồn dữ liệu: {source}</p> : null}
        </div>

        <button
          type="button"
          onClick={loadChannels}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50"
        >
          Tải lại
        </button>
      </div>

      {message ? <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">{message}</div> : null}
      {error ? <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</div> : null}

      <div className="mb-5 grid gap-4 md:grid-cols-4">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-semibold text-slate-500">Tổng kênh</p>
          <p className="mt-3 text-3xl font-black">{stats.total}</p>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-semibold text-slate-500">Đã đủ ID/token</p>
          <p className="mt-3 text-3xl font-black text-emerald-700">{stats.connected}</p>
        </section>
        <section className="rounded-2xl border border-red-200 bg-red-50 p-5 shadow-sm">
          <p className="text-sm font-semibold text-red-700">Cần cập nhật</p>
          <p className="mt-3 text-3xl font-black text-red-700">{stats.missing}</p>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-semibold text-slate-500">Nền tảng</p>
          <p className="mt-3 text-3xl font-black">{stats.platforms}</p>
        </section>
      </div>

      {editing.channel_name ? (
        <section className="mb-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Cập nhật kênh</h2>
              <p className="mt-1 text-sm text-slate-500">Nhập ID/token rồi lưu để n8n/AppScript cập nhật lại file quản lý.</p>
            </div>
            <button type="button" onClick={() => setEditing(EMPTY_FORM)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold">
              Hủy
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="grid gap-2 text-sm font-semibold text-slate-700">
              Tên kênh
              <input value={editing.channel_name} onChange={(event) => setEditing((prev) => ({ ...prev, channel_name: event.target.value }))} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white" />
            </label>
            <label className="grid gap-2 text-sm font-semibold text-slate-700">
              Nền tảng
              <select value={editing.platform} onChange={(event) => setEditing((prev) => ({ ...prev, platform: event.target.value }))} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white">
                <option value="facebook_page">Facebook Fanpage</option>
                <option value="facebook_profile">Facebook cá nhân</option>
                <option value="tiktok">TikTok</option>
                <option value="youtube">YouTube</option>
                <option value="linkedin">LinkedIn</option>
              </select>
            </label>
            <label className="grid gap-2 text-sm font-semibold text-slate-700">
              ID kênh / Page ID
              <input value={editing.channel_id} onChange={(event) => setEditing((prev) => ({ ...prev, channel_id: event.target.value }))} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white" />
            </label>
            <label className="grid gap-2 text-sm font-semibold text-slate-700">
              Token
              <input value={editing.token} onChange={(event) => setEditing((prev) => ({ ...prev, token: event.target.value }))} placeholder="Dán token mới nếu cần cập nhật" className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white" />
            </label>
            <label className="grid gap-2 text-sm font-semibold text-slate-700 md:col-span-2">
              Credential name / ghi chú
              <input value={editing.credential_name} onChange={(event) => setEditing((prev) => ({ ...prev, credential_name: event.target.value }))} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal outline-none focus:border-slate-950 focus:bg-white" />
            </label>
          </div>

          <button type="button" onClick={saveChannel} disabled={saving || !editing.channel_name} className="mt-5 rounded-2xl bg-slate-950 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-slate-950/15 disabled:opacity-50">
            {saving ? "Đang lưu..." : "Lưu cập nhật kênh"}
          </button>
        </section>
      ) : null}

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold">Danh sách kênh từ file quản lý</h2>
            <p className="text-sm text-slate-500">Chỉ các kênh thật được đưa sang dropdown tạo content. Các dòng nhóm như Fanpage/Facebook cá nhân sẽ bị loại bỏ.</p>
          </div>
        </div>

        <div className="max-h-[620px] overflow-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-4">Kênh</th>
                <th className="px-5 py-4">Nền tảng</th>
                <th className="px-5 py-4">ID</th>
                <th className="px-5 py-4">Token</th>
                <th className="px-5 py-4">Sheet</th>
                <th className="px-5 py-4">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td className="px-5 py-6 text-slate-500" colSpan={6}>Đang tải danh sách kênh...</td></tr>
              ) : items.length === 0 ? (
                <tr><td className="px-5 py-6 text-slate-500" colSpan={6}>Chưa có kênh hợp lệ trong file quản lý.</td></tr>
              ) : items.map((item) => (
                <tr key={item.name} className={!item.hasId || !item.hasToken ? "bg-red-50/35" : "bg-white"}>
                  <td className="px-5 py-4 align-top">
                    <div className="font-bold text-slate-950">{item.name}</div>
                    {item.missingFields?.length ? <div className="mt-1 text-xs font-semibold text-red-600">Thiếu: {item.missingFields.join(", ")}</div> : null}
                  </td>
                  <td className="px-5 py-4 align-top text-slate-600">{platformLabel(item.platform)}</td>
                  <td className="px-5 py-4 align-top">{statusBadge(item.hasId, item.channelId || "Đã có ID", "Thiếu ID")}</td>
                  <td className="px-5 py-4 align-top">{statusBadge(item.hasToken, item.tokenHint || "Đã có token", "Thiếu token")}</td>
                  <td className="px-5 py-4 align-top text-slate-600">{item.sheetName || item.name}</td>
                  <td className="px-5 py-4 align-top">
                    <button type="button" onClick={() => startEdit(item)} className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold hover:bg-slate-50">
                      Cập nhật
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
