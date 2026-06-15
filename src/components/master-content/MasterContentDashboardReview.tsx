"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import MasterContentEditOverlay, { MasterItem } from "@/components/master-content/MasterContentEditOverlay";

type GroupItem = {
  label: string;
  count: number;
  percent: number;
};

function shortText(value: string | undefined, max = 110) {
  const text = String(value || "").trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max)}...`;
}

function buildGroups(items: MasterItem[], key: keyof MasterItem, max = 5): GroupItem[] {
  const total = items.length || 1;
  const map = new Map<string, number>();

  items.forEach((item) => {
    const label = String(item[key] || "Chưa phân loại").trim() || "Chưa phân loại";
    map.set(label, (map.get(label) || 0) + 1);
  });

  return Array.from(map.entries())
    .map(([label, count]) => ({
      label,
      count,
      percent: Math.round((count / total) * 100),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, max);
}

export default function MasterContentDashboardReview() {
  const [items, setItems] = useState<MasterItem[]>([]);
  const [visibleCount, setVisibleCount] = useState(6);
  const [editingItem, setEditingItem] = useState<MasterItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const approved = useMemo(
    () => items.filter((item) => String(item.status || "approved") === "approved").length,
    [items]
  );

  const channels = useMemo(
    () => new Set(items.map((item) => item.channel_name).filter(Boolean)).size,
    [items]
  );

  const sourceGroups = useMemo(() => buildGroups(items, "source_type", 4), [items]);
  const statusGroups = useMemo(() => buildGroups(items, "status", 4), [items]);
  const pillarGroups = useMemo(() => buildGroups(items, "content_pillar", 5), [items]);

  const visibleItems = useMemo(() => items.slice(0, visibleCount), [items, visibleCount]);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/master-content", { cache: "no-store" });
      const data = await response.json();

      if (!response.ok || !data?.ok) {
        throw new Error(data?.error || "Không đọc được Master Content");
      }

      setItems(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không đọc được Master Content");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  function updateEditingItem(key: keyof MasterItem, value: string) {
    setEditingItem((previous) => ({
      ...(previous || {}),
      [key]: value,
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
            status: editingItem.status || "approved",
            source_type: editingItem.source_type || "app_dashboard_edit",
          },
        }),
      });

      const data = await response.json();

      if (!response.ok || !data?.ok) {
        const missing = data?.missing ? ` Thiếu: ${data.missing.join(", ")}` : "";
        throw new Error((data?.error || "Không lưu được dữ liệu") + missing);
      }

      setMessage("Đã lưu thay đổi Master Content.");
      setEditingItem(null);
      await loadItems();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không lưu được dữ liệu");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Review Master Content</h2>
          <p className="mt-1 text-sm text-slate-600">
            Xem nhanh dữ liệu nền cho AI, load thêm nội dung và mở Master Content để chỉnh sửa chi tiết hoặc thêm dữ liệu mới.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadItems}
            disabled={loading || saving}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            {loading ? "Đang tải..." : "Tải lại"}
          </button>

          <Link
            href="/master-content"
            className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-semibold text-white"
            title="Mở Master Content"
          >
            Mở Master Content →
          </Link>
        </div>
      </div>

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

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="text-sm font-semibold text-slate-600">Tổng quan dữ liệu</div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-white p-3">
              <div className="text-xs text-slate-500">Tổng</div>
              <div className="mt-1 text-2xl font-bold">{items.length}</div>
            </div>
            <div className="rounded-xl bg-white p-3">
              <div className="text-xs text-slate-500">Approved</div>
              <div className="mt-1 text-2xl font-bold">{approved}</div>
            </div>
            <div className="rounded-xl bg-white p-3">
              <div className="text-xs text-slate-500">Kênh</div>
              <div className="mt-1 text-2xl font-bold">{channels}</div>
            </div>
          </div>

          <div className="mt-4">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Trạng thái
            </div>
            <div className="space-y-2">
              {statusGroups.map((group) => (
                <div key={group.label}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span>{group.label}</span>
                    <span>{group.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-white">
                    <div
                      className="h-2 rounded-full bg-slate-950"
                      style={{ width: `${Math.max(group.percent, 5)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="mb-3 text-sm font-semibold text-slate-600">Nguồn dữ liệu</div>
          <div className="space-y-3">
            {sourceGroups.map((group) => (
              <div key={group.label}>
                <div className="mb-1 flex justify-between text-xs">
                  <span>{group.label}</span>
                  <span>{group.count} dòng</span>
                </div>
                <div className="h-3 rounded-full bg-slate-100">
                  <div
                    className="h-3 rounded-full bg-slate-700"
                    style={{ width: `${Math.max(group.percent, 5)}%` }}
                  />
                </div>
              </div>
            ))}

            {sourceGroups.length === 0 ? (
              <div className="flex h-32 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-400">
                Chưa có dữ liệu
              </div>
            ) : null}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="mb-3 text-sm font-semibold text-slate-600">Top Pillar</div>
          <div className="space-y-3">
            {pillarGroups.map((group) => (
              <div key={group.label}>
                <div className="mb-1 flex justify-between gap-3 text-xs">
                  <span className="line-clamp-1">{group.label}</span>
                  <span>{group.count}</span>
                </div>
                <div className="h-3 rounded-full bg-slate-100">
                  <div
                    className="h-3 rounded-full bg-slate-500"
                    style={{ width: `${Math.max(group.percent, 5)}%` }}
                  />
                </div>
              </div>
            ))}

            {pillarGroups.length === 0 ? (
              <div className="flex h-32 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-400">
                Chưa có dữ liệu
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mt-5 overflow-x-auto rounded-xl border border-slate-100">
        <table className="w-full min-w-[1100px] border-collapse text-sm">
          <thead className="bg-slate-50">
            <tr className="border-b border-slate-200 text-left text-slate-500">
              <th className="w-[190px] px-4 py-3">Kênh</th>
              <th className="w-[260px] px-4 py-3">Mục tiêu</th>
              <th className="w-[220px] px-4 py-3">Pillar</th>
              <th className="w-[220px] px-4 py-3">Angle</th>
              <th className="w-[260px] px-4 py-3">Hook</th>
              <th className="w-[100px] px-4 py-3">Status</th>
              <th className="w-[90px] px-4 py-3">Thao tác</th>
            </tr>
          </thead>

          <tbody>
            {visibleItems.map((item, index) => (
              <tr
                key={item.record_id || `${item.row_number || "row"}-${index}`}
                className="border-b border-slate-100 align-top last:border-0"
              >
                <td className="px-4 py-4 font-semibold">{item.channel_name}</td>
                <td className="px-4 py-4">{shortText(item.goal, 150)}</td>
                <td className="px-4 py-4">{shortText(item.content_pillar, 120)}</td>
                <td className="px-4 py-4">{shortText(item.content_angle, 120)}</td>
                <td className="px-4 py-4">{shortText(item.hook, 140)}</td>
                <td className="px-4 py-4">{item.status || "approved"}</td>
                <td className="px-4 py-4">
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingItem(item)}
                      className="text-left text-sm font-semibold text-slate-950"
                    >
                      Sửa
                    </button>
                    <Link
                      href="/master-content"
                      className="text-left text-sm font-semibold text-slate-500"
                      title="Mở Master Content"
                    >
                      →
                    </Link>
                  </div>
                </td>
              </tr>
            ))}

            {!loading && visibleItems.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                  Chưa có dữ liệu Master Content.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-slate-500">
          Đang hiển thị {Math.min(visibleCount, items.length)}/{items.length} dòng.
        </div>

        <div className="flex flex-wrap gap-2">
          {visibleCount < items.length ? (
            <button
              type="button"
              onClick={() => setVisibleCount((value) => value + 6)}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold"
            >
              Load thêm
            </button>
          ) : null}

          <Link
            href="/master-content"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold"
          >
            Thêm / chỉnh sửa chi tiết →
          </Link>
        </div>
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
