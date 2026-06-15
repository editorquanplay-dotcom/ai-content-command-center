"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type ChannelItem = {
  page?: string;
  channel_name?: string;
  name?: string;
  platform?: string;
  active?: string;
  id?: string;
  channelId?: string;
  pageId?: string;
  token_status?: string;
  token_masked?: string;
  credential_name?: string;
  raw?: Record<string, any>;
};

type FormState = {
  channel_name: string;
  platform: string;
  channel_id: string;
  token: string;
};

const EMPTY_FORM: FormState = {
  channel_name: "",
  platform: "Facebook Fanpage",
  channel_id: "",
  token: "",
};

const PLATFORM_OPTIONS = [
  { label: "Facebook Fanpage", value: "Facebook Fanpage" },
  { label: "Facebook cá nhân", value: "Facebook cá nhân" },
  { label: "TikTok", value: "TikTok" },
  { label: "YouTube", value: "YouTube" },
  { label: "LinkedIn", value: "LinkedIn" },
];

export default function AccountChannelsPage() {
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [channels, setChannels] = useState<ChannelItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  const canSubmit = useMemo(() => form.channel_name.trim() !== "" && form.channel_id.trim() !== "", [form.channel_name, form.channel_id]);

  async function loadChannels() {
    setLoadingList(true);
    try {
      const response = await fetch("/api/channel-settings", { method: "GET", cache: "no-store" });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) throw new Error(data?.error || "Không đọc được danh sách kênh");
      setChannels(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không đọc được danh sách kênh");
    } finally {
      setLoadingList(false);
    }
  }

  useEffect(() => { loadChannels(); }, []);

  function openAddModal() {
    setForm(EMPTY_FORM);
    setEditingIndex(null);
    setSuccess("");
    setError("");
    setShowModal(true);
  }

  function openEditModal(index: number) {
    const ch = channels[index];
    const name = ch.channel_name || ch.name || ch.page || "";
    const id = ch.channelId || ch.pageId || ch.id || "";
    setForm({
      channel_name: name,
      platform: ch.platform || "Facebook Fanpage",
      channel_id: id,
      token: "",
    });
    setEditingIndex(index);
    setSuccess("");
    setError("");
    setShowModal(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setSuccess("");
    setError("");
    try {
      const payload = {
        channel_name: form.channel_name.trim(),
        platform: form.platform,
        channel_id: form.channel_id.trim(),
        page_id: form.channel_id.trim(),
        token: form.token.trim(),
      };
      const response = await fetch("/api/channel-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) throw new Error(data?.error || data?.message || "Lưu kênh thất bại");
      setSuccess(editingIndex !== null ? "Đã cập nhật kênh thành công." : "Đã thêm kênh mới thành công.");
      setShowModal(false);
      setForm(EMPTY_FORM);
      setEditingIndex(null);
      await loadChannels();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không lưu được kênh");
    } finally {
      setSaving(false);
    }
  }

  function updateForm(key: keyof FormState, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-950">
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-5 py-6">
          <h1 className="text-3xl font-bold tracking-tight">Cài đặt kênh</h1>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-5 py-6">
        {success ? <div className="mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{success}</div> : null}
        {error ? <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Danh sách kênh</h2>
            <div className="flex gap-2">
              <button type="button" onClick={loadChannels} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium">
                {loadingList ? "Đang tải..." : "Tải lại"}
              </button>
              <button type="button" onClick={openAddModal} className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white">
                + Thêm kênh mới
              </button>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th className="py-3 pr-4">Tên kênh</th>
                  <th className="py-3 pr-4">Nền tảng</th>
                  <th className="py-3 pr-4">ID</th>
                  <th className="py-3 pr-4">Token</th>
                  <th className="py-3 pr-4">Trạng thái</th>
                  <th className="py-3 pr-4"></th>
                </tr>
              </thead>
              <tbody>
                {channels.length === 0 ? (
                  <tr><td colSpan={6} className="py-6 text-slate-500">Chưa có kênh nào.</td></tr>
                ) : (
                  channels.map((item, index) => {
                    const name = item.channel_name || item.name || item.page || "";
                    return (
                      <tr key={`${name}-${index}`} className="border-b border-slate-100">
                        <td className="py-3 pr-4 font-medium">{name}</td>
                        <td className="py-3 pr-4">{item.platform || "-"}</td>
                        <td className="py-3 pr-4">{item.channelId || item.pageId || item.id || "-"}</td>
                        <td className="py-3 pr-4">{item.token_masked || item.token_status || "-"}</td>
                        <td className="py-3 pr-4">{item.active || "-"}</td>
                        <td className="py-3 pr-4">
                          <button type="button" onClick={() => openEditModal(index)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50">Sửa</button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {showModal ? (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4" onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}>
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-xl font-bold">{editingIndex !== null ? "Sửa kênh" : "Thêm kênh mới"}</h3>
              <button onClick={() => setShowModal(false)} className="rounded-full p-1.5 hover:bg-slate-100 text-slate-500">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>

            <form className="grid gap-4" onSubmit={handleSubmit}>
              <label className="grid gap-2 text-sm font-medium">
                Tên kênh
                <input value={form.channel_name} onChange={(e) => updateForm("channel_name", e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-slate-900" placeholder="VD: Bác sĩ Hương Y học lối sống" />
              </label>

              <label className="grid gap-2 text-sm font-medium">
                Nền tảng
                <select value={form.platform} onChange={(e) => updateForm("platform", e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-slate-900">
                  {PLATFORM_OPTIONS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </label>

              <label className="grid gap-2 text-sm font-medium">
                ID kênh / Page ID
                <input value={form.channel_id} onChange={(e) => updateForm("channel_id", e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-slate-900" placeholder="VD: 123456789" />
              </label>

              <label className="grid gap-2 text-sm font-medium">
                Token
                <input value={form.token} onChange={(e) => updateForm("token", e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-slate-900" placeholder={editingIndex !== null ? "Để trống nếu không thay đổi" : "Access token"} type="password" autoComplete="off" />
              </label>

              <div className="flex gap-3 mt-2">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium">Hủy</button>
                <button type="submit" disabled={!canSubmit || saving} className="flex-1 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
                  {saving ? "Đang lưu..." : "Lưu"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </main>
  );
}
