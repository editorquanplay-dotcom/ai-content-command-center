"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import MasterContentEditOverlay, { MasterItem } from "@/components/master-content/MasterContentEditOverlay";
import {
  formatWeekdays,
  getChannelName,
  getMasterProfileSummary,
  getMasterStatus,
  getMasterTopic,
  groupMasterItemsByChannel,
} from "@/lib/master-content-ui";

type Props = {
  compact?: boolean;
  title?: string;
  maxRows?: number;
  onStats?: (stats: { total: number; approved: number; channels: number }) => void;
};

function shortText(value: string | undefined, max = 120) {
  const text = String(value || "").trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max)}...`;
}

export default function MasterContentInlineTable({
  compact = false,
  title = "Dữ liệu Master Sheet",
  maxRows,
  onStats,
}: Props) {
  const [items, setItems] = useState<MasterItem[]>([]);
  const [draft, setDraft] = useState<MasterItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [expandedChannels, setExpandedChannels] = useState<Record<string, boolean>>({});

  const visibleItems = useMemo(() => {
    if (!maxRows || maxRows <= 0) return items;
    return items.slice(0, maxRows);
  }, [items, maxRows]);

  const groupedItems = useMemo(() => groupMasterItemsByChannel(visibleItems), [visibleItems]);
  const shouldScroll = visibleItems.length > 50;

  const stats = useMemo(() => {
    const total = items.length;
    const approved = items.filter((item) => getMasterStatus(item) === "approved").length;
    const channels = new Set(items.map((item) => getChannelName(item)).filter(Boolean)).size;
    return { total, approved, channels };
  }, [items]);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/master-content", { cache: "no-store" });
      const data = await response.json();

      if (!response.ok || !data?.ok) {
        throw new Error(data?.error || "Không đọc được Master Content");
      }

      const nextItems = Array.isArray(data.items) ? data.items : [];
      setItems(nextItems);

      const total = nextItems.length;
      const approved = nextItems.filter((item: MasterItem) => getMasterStatus(item) === "approved").length;
      const channels = new Set(nextItems.map((item: MasterItem) => getChannelName(item)).filter(Boolean)).size;
      onStats?.({ total, approved, channels });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không đọc được Master Content");
    } finally {
      setLoading(false);
    }
  }, [onStats]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  function startEdit(item: MasterItem) {
    setMessage("");
    setError("");
    setDraft({
      ...item,
      hook: item.hook || item.topic || "",
      topic: item.topic || item.hook || "",
      status: item.status || "approved",
      source_type: item.source_type || "app_inline_edit",
    });
  }

  function updateDraft(key: keyof MasterItem, value: string) {
    setDraft((previous) => ({
      ...(previous || {}),
      [key]: value,
      ...(key === "hook" ? { topic: value } : {}),
      ...(key === "topic" ? { hook: value } : {}),
    }));
  }

  async function saveEdit() {
    if (!draft) return;

    setSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/master-content", {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({
          item: {
            ...draft,
            hook: draft.hook || draft.topic || "",
            topic: draft.topic || draft.hook || "",
            status: draft.status || "approved",
            source_type: draft.source_type || "app_inline_edit",
          },
        }),
      });

      const data = await response.json();

      if (!response.ok || !data?.ok) {
        const missing = data?.missing ? ` Thiếu: ${data.missing.join(", ")}` : "";
        const fix = Array.isArray(data?.fix) ? ` Cách xử lý: ${data.fix.join(" → ")}` : "";
        throw new Error((data?.error || "Không lưu được dữ liệu") + missing + fix);
      }

      setMessage(data?.warnings?.length ? `Đã lưu thay đổi. Lưu ý: ${data.warnings.join(" | ")}` : "Đã lưu thay đổi.");
      setDraft(null);
      await loadItems();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không lưu được dữ liệu");
    } finally {
      setSaving(false);
    }
  }

  async function deleteItem(item: MasterItem) {
    if (!confirm("Xóa dòng Master Content này?")) return;

    setSaving(true);
    setMessage("");
    setError("");

    try {
      const params = new URLSearchParams();
      if (item.record_id) params.set("record_id", item.record_id);
      if (item.row_number) params.set("row_number", String(item.row_number));

      const response = await fetch(`/api/master-content?${params.toString()}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok || !data?.ok) {
        const fix = Array.isArray(data?.fix) ? ` Cách xử lý: ${data.fix.join(" → ")}` : "";
        throw new Error((data?.error || "Không xóa được dữ liệu") + fix);
      }

      setMessage(data?.warnings?.length ? `Đã xóa dữ liệu. Lưu ý: ${data.warnings.join(" | ")}` : "Đã xóa dữ liệu.");
      await loadItems();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không xóa được dữ liệu");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">{title}</h2>
          <p className="mt-1 text-sm text-slate-500">
            Review dữ liệu Master Content theo từng page. Mỗi page là dòng cha, các chủ đề là dòng con để tránh trùng lặp dòng chính.
          </p>
        </div>

        <button
          type="button"
          onClick={loadItems}
          disabled={loading || saving}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
        >
          {loading ? "Đang tải..." : "Tải lại"}
        </button>
      </div>

      {!compact ? (
        <div className="mb-5 grid gap-4 md:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-4">
            <div className="text-sm text-slate-500">Tổng dữ liệu</div>
            <div className="mt-2 text-2xl font-bold">{stats.total}</div>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <div className="text-sm text-slate-500">Đã duyệt</div>
            <div className="mt-2 text-2xl font-bold">{stats.approved}</div>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <div className="text-sm text-slate-500">Số kênh</div>
            <div className="mt-2 text-2xl font-bold">{stats.channels}</div>
          </div>
        </div>
      ) : null}

      {message ? (
        <div className="mb-4 flex items-center justify-between rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span>{message}</span>
          <button type="button" onClick={() => setMessage('')} className="ml-2 rounded-full p-1 hover:bg-emerald-100"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg></button>
        </div>
      ) : null}

      {error ? (
        <div className="mb-4 flex items-center justify-between rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} className="ml-2 rounded-full p-1 hover:bg-red-100"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg></button>
        </div>
      ) : null}

      <div className={`rounded-xl border border-slate-100 ${shouldScroll ? "max-h-[72vh] overflow-auto" : "overflow-x-auto"}`}>
        <table className="w-full min-w-[1280px] border-collapse text-sm">
          <thead className="sticky top-0 z-10 bg-slate-50">
            <tr className="border-b border-slate-200 text-left text-slate-500">
              <th className="w-[220px] px-4 py-3">Kênh / Page</th>
              <th className="w-[260px] px-4 py-3">Mục tiêu</th>
              <th className="w-[220px] px-4 py-3">Pillar</th>
              <th className="w-[220px] px-4 py-3">Angle</th>
              <th className="w-[260px] px-4 py-3">Chủ đề</th>
              <th className="w-[170px] px-4 py-3">Thứ đăng</th>
              <th className="w-[100px] px-4 py-3">Status</th>
              <th className="w-[90px] px-4 py-3">Thao tác</th>
            </tr>
          </thead>

          <tbody>
            {groupedItems.map((group) => (
              <FragmentGroup
                key={group.channel}
                group={group}
                expanded={expandedChannels[group.channel] !== false}
                onToggle={() =>
                  setExpandedChannels((previous) => ({
                    ...previous,
                    [group.channel]: previous[group.channel] === false,
                  }))
                }
                onEdit={startEdit}
                onDelete={deleteItem}
                saving={saving}
              />
            ))}

            {!loading && visibleItems.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                  Chưa có dữ liệu Master Content.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {maxRows && items.length > maxRows ? (
        <div className="mt-4 text-sm text-slate-500">
          Đang hiển thị {maxRows}/{items.length} dòng. Mở mục Master Content để xem toàn bộ dữ liệu.
        </div>
      ) : null}

      {items.length > 50 ? (
        <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">
          Danh sách có hơn 50 dòng nên bảng đã chuyển sang chế độ cuộn, header được cố định để dễ rà soát.
        </div>
      ) : null}

      {draft ? (
        <MasterContentEditOverlay
          item={draft}
          saving={saving}
          onCancel={() => setDraft(null)}
          onSave={saveEdit}
          onChange={updateDraft}
        />
      ) : null}
    </section>
  );
}

function FragmentGroup({
  group,
  expanded,
  onToggle,
  onEdit,
  onDelete,
  saving,
}: {
  group: { channel: string; rows: MasterItem[] };
  expanded: boolean;
  onToggle: () => void;
  onEdit: (item: MasterItem) => void;
  onDelete: (item: MasterItem) => void;
  saving: boolean;
}) {
  return (
    <>
      <tr className="border-b border-slate-200 bg-slate-50/80 align-top">
        <td className="px-4 py-4 font-bold text-slate-950">
          <button
            type="button"
            onClick={onToggle}
            className="inline-flex max-w-full items-center gap-2 text-left"
            aria-expanded={expanded}
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white text-base font-black text-slate-700">
              {expanded ? "−" : "+"}
            </span>
            <span className="truncate">{group.channel}</span>
          </button>
        </td>
        <td className="px-4 py-4 text-slate-500" colSpan={6}>
          
        </td>
        <td className="px-4 py-4" />
      </tr>

      {expanded
        ? group.rows.map((item, index) => {
            const key = item.record_id || `${item.row_number || "row"}-${index}`;
            const profileSummary = getMasterProfileSummary(item);

            return (
              <tr key={key} className="border-b border-slate-100 align-top last:border-0">
                <td className="px-4 py-4 text-xs text-slate-300">
                  <span className="ml-4 inline-block h-6 w-6 rounded-bl-xl border-b border-l border-slate-200" aria-hidden="true" />
                </td>
                <td className="px-4 py-4">
                  <div>{shortText(item.goal, 160)}</div>
                  {profileSummary ? <div className="mt-1 text-xs leading-5 text-slate-500">{shortText(profileSummary, 180)}</div> : null}
                </td>
                <td className="px-4 py-4">{shortText(item.content_pillar, 120)}</td>
                <td className="px-4 py-4">{shortText(item.content_angle, 120)}</td>
                <td className="px-4 py-4 font-medium text-slate-800">{shortText(getMasterTopic(item), 140) || "-"}</td>
                <td className="px-4 py-4 text-slate-600">{formatWeekdays(item.weekdays)}</td>
                <td className="px-4 py-4">{getMasterStatus(item)}</td>
                <td className="px-4 py-4">
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => onEdit(item)}
                      disabled={saving}
                      className="text-left text-sm font-semibold text-slate-950 disabled:opacity-50"
                    >
                      Sửa
                    </button>

                    <button
                      type="button"
                      onClick={() => onDelete(item)}
                      disabled={saving}
                      className="text-left text-sm font-semibold text-red-700 disabled:opacity-50"
                    >
                      Xóa
                    </button>
                  </div>
                </td>
              </tr>
            );
          })
        : null}
    </>
  );
}
