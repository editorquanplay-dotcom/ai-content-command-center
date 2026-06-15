"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";

type ProviderItem = {
  provider: string;
  label?: string;
  provider_type?: string;
  base_url?: string;
  default_model?: string;
  model?: string;
  models?: string[];
  models_text?: string;
  has_key?: boolean;
  masked_key?: string;
  api_key_masked?: string;
  api_key?: string;
  enabled?: boolean;
  is_default?: boolean;
  status?: string;
  note?: string;
  updated_at?: string | null;
};

type ProviderPreset = {
  provider: string;
  label: string;
  provider_type: string;
  base_url: string;
  default_model: string;
  models: string[];
};

type FormState = {
  provider: string;
  label: string;
  provider_type: string;
  base_url: string;
  default_model: string;
  api_key: string;
  enabled: boolean;
};

const AI_PROVIDER_OPTIONS: ProviderPreset[] = [
  {
    provider: "openai",
    label: "OpenAI",
    provider_type: "openai",
    base_url: "https://api.openai.com/v1",
    default_model: "gpt-4.1-mini",
    models: ["gpt-4.1-mini", "gpt-4.1", "gpt-4o-mini", "gpt-4o", "o4-mini"],
  },
  {
    provider: "anthropic",
    label: "Claude / Anthropic",
    provider_type: "anthropic",
    base_url: "https://api.anthropic.com",
    default_model: "claude-3-5-sonnet-latest",
    models: ["claude-3-5-sonnet-latest", "claude-3-5-haiku-latest", "claude-3-opus-latest"],
  },
  {
    provider: "google",
    label: "Google Gemini",
    provider_type: "google",
    base_url: "https://generativelanguage.googleapis.com/v1beta",
    default_model: "gemini-1.5-pro",
    models: ["gemini-1.5-pro", "gemini-1.5-flash", "gemini-2.0-flash"],
  },
  {
    provider: "openrouter",
    label: "OpenRouter",
    provider_type: "openrouter",
    base_url: "https://openrouter.ai/api/v1",
    default_model: "openai/gpt-4o-mini",
    models: ["openai/gpt-4o-mini", "anthropic/claude-3.5-sonnet", "google/gemini-flash-1.5"],
  },
];

const DEFAULT_PRESET = AI_PROVIDER_OPTIONS[0];

const EMPTY_FORM: FormState = {
  provider: DEFAULT_PRESET.provider,
  label: DEFAULT_PRESET.label,
  provider_type: DEFAULT_PRESET.provider_type,
  base_url: DEFAULT_PRESET.base_url,
  default_model: DEFAULT_PRESET.default_model,
  api_key: "",
  enabled: true,
};

function getProviderPreset(provider?: string) {
  return AI_PROVIDER_OPTIONS.find((item) => item.provider === provider) || DEFAULT_PRESET;
}

function getItemModel(item?: ProviderItem | null) {
  return String(item?.default_model || item?.model || "").trim();
}

function getMaskedKey(item?: ProviderItem | null) {
  return String(item?.masked_key || item?.api_key_masked || item?.api_key || "").trim();
}

function isActiveStatus(item?: ProviderItem | null) {
  const status = String(item?.status || "").trim().toLowerCase();
  if (status) return status !== "inactive" && status !== "disabled" && status !== "off";
  return item?.enabled !== false;
}

function normalizeApiError(error: unknown) {
  const raw = String(error || "").trim();

  if (!raw) return "Không lưu được API key. Vui lòng kiểm tra lại dữ liệu.";

  if (raw.includes("Missing Google service account env")) {
    return "Thiếu cấu hình Google Service Account. Vui lòng kiểm tra GOOGLE_SERVICE_ACCOUNT_EMAIL và GOOGLE_PRIVATE_KEY trong file .env.";
  }

  if (
    raw.includes("permission") ||
    raw.includes("PERMISSION_DENIED") ||
    raw.includes("caller does not have permission")
  ) {
    return "Service Account chưa có quyền ghi Google Sheet. Hãy chia sẻ file Sheet cho email service account với quyền Editor.";
  }

  if (raw.includes("Unable to parse range") || raw.includes("AI_API_KEYS")) {
    return "Không tìm thấy sheet AI_API_KEYS. Vui lòng tạo đúng tab AI_API_KEYS trong file Google Sheet.";
  }

  if (raw.includes("Thiếu provider")) return "Vui lòng chọn nhà cung cấp AI.";
  if (raw.includes("Thiếu model")) return "Vui lòng chọn model mặc định.";
  if (raw.includes("Thiếu API key")) return "Vui lòng nhập API key thật khi tạo mới provider.";
  if (raw.includes("fetch failed") || raw.includes("ECONNREFUSED")) return "Không kết nối được máy chủ. Vui lòng thử lại sau.";

  if (raw.includes("Cannot read AI keys")) return "Không đọc được danh sách API key từ Google Sheet.";
  if (raw.includes("Cannot save AI key")) return "Không lưu được API key vào Google Sheet.";
  if (raw.includes("Cannot update AI key")) return "Không cập nhật được trạng thái provider.";
  if (raw.includes("Cannot delete AI key")) return "Không xóa được provider khỏi Google Sheet.";

  return raw;
}

function buildFormFromProvider(provider: string, items: ProviderItem[]): FormState {
  const preset = getProviderPreset(provider);
  const existing = items.find((item) => item.provider === provider);
  const existingModel = getItemModel(existing);

  return {
    provider,
    label: existing?.label || preset.label,
    provider_type: existing?.provider_type || preset.provider_type,
    base_url: existing?.base_url || preset.base_url,
    default_model: existingModel || preset.default_model,
    api_key: "",
    enabled: isActiveStatus(existing),
  };
}

export default function ApiKeysPage() {
  const [items, setItems] = useState<ProviderItem[]>([]);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const selectedPreset = useMemo(() => getProviderPreset(form.provider), [form.provider]);

  const modelOptions = useMemo(() => {
    const values = [...selectedPreset.models];

    if (form.default_model && !values.includes(form.default_model)) {
      values.unshift(form.default_model);
    }

    return values;
  }, [form.default_model, selectedPreset]);

  const selectedItem = useMemo(() => {
    return items.find((item) => item.provider === form.provider) || null;
  }, [form.provider, items]);

  const readyItems = useMemo(() => {
    return items.filter((item) => Boolean(item.has_key) && isActiveStatus(item));
  }, [items]);

  function patchForm(data: Partial<FormState>) {
    setForm((previous) => ({ ...previous, ...data }));
    setMessage("");
    setError("");
  }

  async function loadItems() {
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/ai-keys", { method: "GET", cache: "no-store" });
      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Cannot read AI keys");
      }

      const rows = Array.isArray(data.items) ? data.items : [];
      const normalizedItems: ProviderItem[] = rows.map((row: ProviderItem) => {
        const preset = getProviderPreset(row.provider);
        const model = getItemModel(row) || preset.default_model;

        return {
          ...row,
          label: row.label || preset.label,
          provider_type: row.provider_type || preset.provider_type,
          base_url: row.base_url || preset.base_url,
          default_model: model,
          model,
          masked_key: getMaskedKey(row),
          enabled: isActiveStatus(row),
          status: row.status || (isActiveStatus(row) ? "active" : "inactive"),
        };
      });

      setItems(normalizedItems);

      const currentProvider = form.provider || DEFAULT_PRESET.provider;
      const nextProvider = normalizedItems.some((item) => item.provider === currentProvider)
        ? currentProvider
        : DEFAULT_PRESET.provider;

      setForm(buildFormFromProvider(nextProvider, normalizedItems));
    } catch (err) {
      setError(normalizeApiError(err instanceof Error ? err.message : String(err)));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadItems();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function selectProvider(providerValue: string) {
    setForm(buildFormFromProvider(providerValue, items));
    setMessage("");
    setError("");
  }

  async function saveKey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");

    try {
      if (!form.provider) throw new Error("Vui lòng chọn nhà cung cấp AI.");
      if (!form.default_model) throw new Error("Vui lòng chọn model mặc định.");
      if (!form.base_url) throw new Error("Vui lòng nhập Base URL.");

      const existing = items.find((item) => item.provider === form.provider);
      const hasExistingKey = Boolean(existing?.has_key);

      if (!form.api_key.trim() && !hasExistingKey) {
        throw new Error("Vui lòng nhập API key thật khi tạo mới provider.");
      }

      const res = await fetch("/api/ai-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({
          provider: form.provider,
          provider_name: form.provider,
          label: form.label,
          name: form.label,
          provider_type: form.provider_type,
          base_url: form.base_url,
          model: form.default_model,
          default_model: form.default_model,
          api_key: form.api_key.trim(),
          status: form.enabled ? "active" : "inactive",
          note: form.label,
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || data?.message || "Cannot save AI key");
      }

      setMessage("Đã lưu API key vào Google Sheet AI_API_KEYS.");
      setForm((previous) => ({ ...previous, api_key: "" }));
      await loadItems();
    } catch (err) {
      setError(normalizeApiError(err instanceof Error ? err.message : String(err)));
    } finally {
      setSaving(false);
    }
  }

  async function updateProvider(item: ProviderItem, enabled: boolean) {
    setError("");
    setMessage("");

    try {
      const preset = getProviderPreset(item.provider);
      const model = getItemModel(item) || preset.default_model;

      const res = await fetch("/api/ai-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({
          provider: item.provider,
          label: item.label || preset.label,
          provider_type: item.provider_type || preset.provider_type,
          base_url: item.base_url || preset.base_url,
          model,
          default_model: model,
          api_key: getMaskedKey(item),
          status: enabled ? "active" : "inactive",
          note: item.note || item.label || preset.label,
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || data?.message || "Cannot update AI key");
      }

      setMessage(enabled ? "Đã bật provider." : "Đã tắt provider.");
      await loadItems();
    } catch (err) {
      setError(normalizeApiError(err instanceof Error ? err.message : String(err)));
    }
  }

  async function deleteProvider(item: ProviderItem) {
    const preset = getProviderPreset(item.provider);
    const model = getItemModel(item) || preset.default_model;

    if (!confirm(`Xóa API key provider ${item.label || preset.label}?`)) return;

    setError("");
    setMessage("");

    try {
      const res = await fetch("/api/ai-keys", {
        method: "DELETE",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({
          provider: item.provider,
          model,
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || data?.message || "Cannot delete AI key");
      }

      setMessage("Đã xóa provider.");
      await loadItems();
    } catch (err) {
      setError(normalizeApiError(err instanceof Error ? err.message : String(err)));
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-950">
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-5 py-6">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Link
              href="/account"
              className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              ← Quay lại tài khoản
            </Link>
            <span className="rounded-full bg-slate-950 px-3 py-1 text-xs font-semibold text-white">
              AI Provider Center
            </span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight">Cài đặt API AI</h1>
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-6 px-5 py-6 lg:grid-cols-[470px_1fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold">Thêm / cập nhật API key</h2>

          {error ? (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {error}
            </div>
          ) : null}

          {message ? (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
              {message}
            </div>
          ) : null}

          <form className="mt-5 grid gap-4" onSubmit={saveKey}>
            <label className="grid gap-2 text-sm font-medium">
              Nhà cung cấp
              <select
                value={form.provider}
                onChange={(event) => selectProvider(event.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-slate-900"
              >
                {AI_PROVIDER_OPTIONS.map((item) => (
                  <option key={item.provider} value={item.provider}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-2 text-sm font-medium">
              Tên hiển thị
              <input
                value={form.label}
                onChange={(event) => patchForm({ label: event.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-slate-900"
              />
            </label>

            <label className="grid gap-2 text-sm font-medium">
              Loại provider
              <select
                value={form.provider_type}
                onChange={(event) => patchForm({ provider_type: event.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-slate-900"
              >
                <option value="openai">OpenAI chính thức</option>
                <option value="anthropic">Anthropic/Claude chính thức</option>
                <option value="google">Google Gemini chính thức</option>
                <option value="openrouter">OpenRouter</option>
                <option value="openai_compatible">OpenAI-compatible / bên thứ 3</option>
              </select>
            </label>

            <label className="grid gap-2 text-sm font-medium">
              Base URL
              <input
                value={form.base_url}
                onChange={(event) => patchForm({ base_url: event.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-slate-900"
                placeholder="https://api.openai.com/v1"
              />
            </label>

            <label className="grid gap-2 text-sm font-medium">
              Model mặc định
              <select
                value={form.default_model}
                onChange={(event) => patchForm({ default_model: event.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-slate-900"
              >
                {modelOptions.map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-2 text-sm font-medium">
              API key
              <input
                value={form.api_key}
                onChange={(event) => patchForm({ api_key: event.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-slate-900"
                placeholder={
                  selectedItem?.has_key
                    ? "Đã có API key, dán key mới nếu muốn thay đổi"
                    : "Dán API key mới"
                }
                type="password"
                autoComplete="off"
              />
            </label>

            {selectedItem?.has_key ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600">
                Key hiện tại: {getMaskedKey(selectedItem)}
              </div>
            ) : null}

            <label className="flex items-center gap-2 rounded-xl border border-slate-200 p-3 text-sm">
              <input
                type="checkbox"
                checked={form.enabled}
                onChange={(event) => patchForm({ enabled: event.target.checked })}
              />
              Bật provider này
            </label>

            <button
              type="submit"
              disabled={
                saving ||
                (!form.api_key.trim() && !items.find((item) => item.provider === form.provider)?.has_key)
              }
              className="rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Đang lưu..." : "Lưu API key"}
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Danh sách API key đang dùng</h2>

            <button
              type="button"
              onClick={loadItems}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium"
            >
              {loading ? "Đang tải..." : "Tải lại"}
            </button>
          </div>

          <div className="mt-5 grid gap-3">
            {items.length === 0 && !loading ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                Chưa có API key nào trong sheet AI_API_KEYS.
              </div>
            ) : null}

            {items.map((item) => {
              const preset = getProviderPreset(item.provider);
              const model = getItemModel(item) || preset.default_model;
              const enabled = isActiveStatus(item);

              return (
                <div
                  key={`${item.provider}-${model}`}
                  className={`rounded-xl border p-4 ${
                    item.has_key && enabled
                      ? "border-emerald-200 bg-emerald-50/30"
                      : item.has_key
                        ? "border-slate-200"
                        : "border-amber-200 bg-amber-50/40"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold">{item.label || preset.label}</h3>
                        <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-600">
                          {item.provider_type || preset.provider_type}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                            enabled
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {enabled ? "Đang bật" : "Đang tắt"}
                        </span>
                      </div>

                      <p className="mt-1 text-sm text-slate-600">
                        {item.has_key ? getMaskedKey(item) : "Chưa có key"}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        Model: <b>{model || "Chưa chọn"}</b>
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => selectProvider(item.provider)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
                      >
                        Sửa
                      </button>

                      {item.has_key ? (
                        <button
                          type="button"
                          onClick={() => updateProvider(item, !enabled)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
                        >
                          {enabled ? "Tắt" : "Bật"}
                        </button>
                      ) : null}

                      {item.has_key ? (
                        <button
                          type="button"
                          onClick={() => deleteProvider(item)}
                          className="rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-700"
                        >
                          Xóa
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {readyItems.length > 0 ? (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              Đang bật: <b>{readyItems.length}</b> provider.
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}
