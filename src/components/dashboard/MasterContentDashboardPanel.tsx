"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckIcon, FolderIcon, SparklesIcon, TrendIcon } from "@/components/ui/AppIcons";
import MasterContentEditOverlay, { MasterItem } from "@/components/master-content/MasterContentEditOverlay";
import {
  formatWeekdays,
  getChannelName,
  getMasterProfileSummary,
  getMasterStatus,
  getMasterTopic,
  groupMasterItemsByChannel,
} from "@/lib/master-content-ui";

type DashboardMasterItem = MasterItem & {
  channel?: string;
  page?: string;
  objective?: string;
  pillar?: string;
  angle?: string;
  source?: string;
};

function normalizeItems(data: any): DashboardMasterItem[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.drafts)) return data.drafts;
  if (Array.isArray(data?.rows)) return data.rows;
  return [];
}

function countBy(items: DashboardMasterItem[], fn: (item: DashboardMasterItem) => string) {
  const map = new Map<string, number>();
  items.forEach((item) => {
    const key = fn(item);
    map.set(key, (map.get(key) || 0) + 1);
  });
  return Array.from(map.entries())
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}

function shortText(value: string | undefined, max = 88) {
  const text = String(value || "").trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max)}...`;
}

export default function MasterContentDashboardPanel() {
  const [items, setItems] = useState<DashboardMasterItem[]>([]);
  const [editingItem, setEditingItem] = useState<MasterItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [expandedChannels, setExpandedChannels] = useState<Record<string, boolean>>({});

  async function loadMasterContent() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/master-content", { cache: "no-store" });
      const data = await response.json();

      if (!response.ok || data?.ok === false) {
        throw new Error(data?.error || "Không tải được Master Content");
      }

      setItems(normalizeItems(data));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tải được Master Content");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMasterContent();
  }, []);

  function startEdit(item: DashboardMasterItem) {
    setMessage("");
    setError("");
    setEditingItem({
      ...item,
      hook: item.hook || item.topic || "",
      topic: item.topic || item.hook || "",
      status: item.status || "approved",
      source_type: item.source_type || "app_dashboard_edit",
    });
  }

  function updateEditingItem(key: keyof MasterItem, value: string) {
    setEditingItem((previous) => ({
      ...(previous || {}),
      [key]: value,
      ...(key === "hook" ? { topic: value } : {}),
      ...(key === "topic" ? { hook: value } : {}),
    }));
  }

  async function saveEdit() {
    if (!editingItem) return;

    setSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/master-content", {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({
          item: {
            ...editingItem,
            hook: editingItem.hook || editingItem.topic || "",
            topic: editingItem.topic || editingItem.hook || "",
            status: editingItem.status || "approved",
            source_type: editingItem.source_type || "app_dashboard_edit",
          },
        }),
      });

      const data = await response.json();
      if (!response.ok || !data?.ok) {
        const missing = data?.missing ? ` Thiếu: ${data.missing.join(", ")}` : "";
        const fix = Array.isArray(data?.fix) ? ` Cách xử lý: ${data.fix.join(" → ")}` : "";
        throw new Error((data?.error || "Không lưu được dữ liệu") + missing + fix);
      }

      setMessage(data?.warnings?.length ? `Đã lưu thay đổi Master Content. Lưu ý: ${data.warnings.join(" | ")}` : "Đã lưu thay đổi Master Content.");
      setEditingItem(null);
      await loadMasterContent();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không lưu được dữ liệu");
    } finally {
      setSaving(false);
    }
  }

  async function deleteItem(item: DashboardMasterItem) {
    if (!confirm("Xóa dòng Master Content này?")) return;

    setSaving(true);
    setMessage("");
    setError("");

    try {
      const params = new URLSearchParams();
      if (item.record_id) params.set("record_id", item.record_id);
      if (item.row_number) params.set("row_number", String(item.row_number));

      const response = await fetch(`/api/master-content?${params.toString()}`, { method: "DELETE" });
      const data = await response.json();

      if (!response.ok || !data?.ok) {
        const fix = Array.isArray(data?.fix) ? ` Cách xử lý: ${data.fix.join(" → ")}` : "";
        throw new Error((data?.error || "Không xóa được dữ liệu") + fix);
      }

      setMessage(data?.warnings?.length ? `Đã xóa dữ liệu. Lưu ý: ${data.warnings.join(" | ")}` : "Đã xóa dữ liệu.");
      await loadMasterContent();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không xóa được dữ liệu");
    } finally {
      setSaving(false);
    }
  }

  const channelStats = useMemo(() => countBy(items, getChannelName), [items]);
  const statusStats = useMemo(() => countBy(items, getMasterStatus), [items]);
  const approvedCount = items.filter((item) => getMasterStatus(item) === "approved").length;
  const sourceCount = new Set(items.map((item) => item.source_type || item.source).filter(Boolean)).size;
  const groupedItems = useMemo(() => groupMasterItemsByChannel(items), [items]);

  return (
    <section className="overflow-hidden rounded-[32px] border border-white/70 bg-white/90 shadow-[0_25px_80px_rgba(15,23,42,0.08)] backdrop-blur-sm">
      <div className="border-b border-slate-100 bg-[radial-gradient(circle_at_top_left,_rgba(16,185,129,0.10),_transparent_30%),radial-gradient(circle_at_top_right,_rgba(59,130,246,0.10),_transparent_25%)] px-6 py-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600 shadow-sm">
              <SparklesIcon className="h-4 w-4" /> Dữ liệu nền cho AI
            </div>
            <h2 className="mt-3 text-2xl font-bold text-slate-950">Dashboard Master Content</h2>
            <p className="mt-1 max-w-3xl text-sm text-slate-500">
              Theo dõi dữ liệu kênh, mục tiêu, pillar, angle, chủ đề và lịch theo thứ để AI tạo nội dung nhất quán hơn.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={loadMasterContent}
              disabled={loading || saving}
              className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:bg-slate-50 disabled:opacity-50"
            >
              {loading ? "Đang tải..." : "Tải lại"}
            </button>

            <Link
              href="/master-content"
              className="rounded-2xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-slate-950/15 transition hover:-translate-y-0.5"
            >
              Mở Master Content →
            </Link>
          </div>
        </div>
      </div>

      <div className="p-6">
        {message ? (
          <div className="mb-4 flex items-center justify-between rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <span>{message}</span>
            <button type="button" onClick={() => setMessage('')} className="ml-2 rounded-full p-1 hover:bg-emerald-100"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg></button>
          </div>
        ) : null}

        {error ? (
          <div className="mb-4 flex items-center justify-between rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-700">
            <span>{error}</span>
            <button type="button" onClick={() => setError('')} className="ml-2 rounded-full p-1 hover:bg-amber-100"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg></button>
          </div>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-4">
          {[
            ["Tổng dữ liệu", items.length, <FolderIcon className="h-5 w-5" key="total" />, "from-emerald-600 to-teal-600"],
            ["Đã duyệt", approvedCount, <CheckIcon className="h-5 w-5" key="approved" />, "from-blue-600 to-indigo-600"],
            ["Số kênh", channelStats.length, <TrendIcon className="h-5 w-5" key="channel" />, "from-violet-600 to-purple-600"],
            ["Nguồn dữ liệu", sourceCount || 1, <SparklesIcon className="h-5 w-5" key="source" />, "from-orange-500 to-amber-500"],
          ].map(([label, value, icon, gradient]) => (
            <div key={String(label)} className="overflow-hidden rounded-[26px] border border-slate-200 bg-white shadow-sm">
              <div className={`h-1.5 bg-gradient-to-r ${gradient}`} />
              <div className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-slate-500">{label}</span>
                  <span className={`inline-flex rounded-2xl bg-gradient-to-r ${gradient} p-2 text-white shadow-sm`}>
                    {icon}
                  </span>
                </div>
                <div className="mt-3 text-3xl font-bold text-slate-950">{String(value)}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 grid gap-5 xl:grid-cols-[0.85fr_1.15fr]">
          <div className="rounded-[26px] border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 text-sm font-bold text-slate-700">Top kênh có dữ liệu</div>
            <div className="grid gap-2">
              {channelStats.slice(0, 6).map((entry, index) => (
                <div key={entry.label} className="flex items-center justify-between gap-3 rounded-2xl bg-white px-3 py-2 text-sm shadow-sm">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-950 text-xs font-bold text-white">
                      {index + 1}
                    </span>
                    <span className="truncate font-medium text-slate-700">{entry.label}</span>
                  </div>
                  <strong className="text-slate-950">{entry.value}</strong>
                </div>
              ))}

              {channelStats.length === 0 ? (
                <div className="rounded-2xl bg-white px-4 py-5 text-sm text-slate-500">Chưa có dữ liệu Master Content.</div>
              ) : null}
            </div>
          </div>

          <div className="overflow-hidden rounded-[26px] border border-slate-200 bg-white">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
              <div className="text-sm font-bold text-slate-700">Review nhanh Master Content</div>
              <div className="text-xs font-semibold text-slate-400">Cuộn để xem / Sửa / Xóa trực tiếp</div>
            </div>

            <div className="max-h-[430px] overflow-auto">
              {groupedItems.map((group) => {
                const expanded = expandedChannels[group.channel] !== false;

                return (
                  <div key={group.channel} className="border-b border-slate-100 last:border-0">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedChannels((previous) => ({
                          ...previous,
                          [group.channel]: previous[group.channel] === false,
                        }))
                      }
                      className="sticky top-0 z-10 flex w-full items-center justify-between gap-3 bg-slate-50 px-4 py-3 text-left text-sm"
                      aria-expanded={expanded}
                    >
                      <div className="flex min-w-0 items-center gap-2 font-bold text-slate-900">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white text-base font-black text-slate-700">
                          {expanded ? "−" : "+"}
                        </span>
                        <span className="truncate">{group.channel}</span>
                      </div>
                      <div className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-500 shadow-sm">
                        {group.rows.length} chủ đề
                      </div>
                    </button>

                    {expanded ? (
                      <div className="divide-y divide-slate-100">
                        {group.rows.map((item, index) => {
                          const profileSummary = getMasterProfileSummary(item);

                          return (
                            <div key={item.record_id || `${group.channel}-${index}`} className="grid gap-3 px-4 py-3 text-sm md:grid-cols-[1.2fr_1fr_0.85fr_0.7fr]">
                              <div>
                                <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Chủ đề</div>
                                <div className="mt-1 font-semibold text-slate-800">{shortText(getMasterTopic(item), 96) || "-"}</div>
                                <div className="mt-1 text-xs text-slate-500">{formatWeekdays(item.weekdays)}</div>
                                {profileSummary ? <div className="mt-1 text-xs leading-5 text-slate-500">{shortText(profileSummary, 110)}</div> : null}
                              </div>
                              <div>
                                <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Pillar</div>
                                <div className="mt-1 text-slate-600">{shortText(item.content_pillar || item.pillar, 82) || "-"}</div>
                              </div>
                              <div>
                                <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Angle</div>
                                <div className="mt-1 text-slate-600">{shortText(item.content_angle || item.angle, 74) || "-"}</div>
                              </div>
                              <div className="flex items-start justify-between gap-2 md:block">
                                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                                  {getMasterStatus(item)}
                                </span>
                                <div className="mt-0 flex gap-3 md:mt-3 md:flex-col md:gap-2">
                                  <button type="button" onClick={() => startEdit(item)} disabled={saving} className="text-left text-xs font-bold text-slate-950 disabled:opacity-50">
                                    Sửa
                                  </button>
                                  <button type="button" onClick={() => deleteItem(item)} disabled={saving} className="text-left text-xs font-bold text-red-700 disabled:opacity-50">
                                    Xóa
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                );
              })}

              {groupedItems.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-slate-500">Chưa có dữ liệu để hiển thị.</div>
              ) : null}
            </div>
          </div>
        </div>

        {statusStats.length > 0 ? (
          <div className="mt-5 flex flex-wrap gap-2">
            {statusStats.map((entry) => (
              <span key={entry.label} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-sm">
                {entry.label}: {entry.value}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      {editingItem ? (
        <MasterContentEditOverlay
          item={editingItem}
          saving={saving}
          onCancel={() => setEditingItem(null)}
          onSave={saveEdit}
          onChange={updateEditingItem}
        />
      ) : null}
    </section>
  );
}
