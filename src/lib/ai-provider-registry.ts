export type AiProviderKind = "openai" | "anthropic" | "google" | "openai_compatible";

export type AiProviderPreset = {
  provider: string;
  label: string;
  provider_type: AiProviderKind;
  default_base_url: string;
  default_model: string;
  models: string[];
  description: string;
};

export const AI_PROVIDER_PRESETS: AiProviderPreset[] = [
  {
    provider: "openai",
    label: "OpenAI chính thức",
    provider_type: "openai",
    default_base_url: "https://api.openai.com/v1",
    default_model: "gpt-4.1-mini",
    models: ["gpt-4.1-mini", "gpt-4.1", "gpt-4o-mini", "gpt-4o", "o4-mini"],
    description: "Dùng API key chính thức của OpenAI cho tạo content và phân tích Master Content.",
  },
  {
    provider: "claude",
    label: "Claude / Anthropic chính thức",
    provider_type: "anthropic",
    default_base_url: "https://api.anthropic.com",
    default_model: "claude-3-5-sonnet-latest",
    models: ["claude-3-5-sonnet-latest", "claude-3-5-haiku-latest"],
    description: "Dùng API key chính thức của Anthropic Claude.",
  },
  {
    provider: "gemini",
    label: "Google Gemini chính thức",
    provider_type: "google",
    default_base_url: "https://generativelanguage.googleapis.com",
    default_model: "gemini-1.5-flash",
    models: ["gemini-1.5-flash", "gemini-1.5-pro", "gemini-2.0-flash"],
    description: "Dùng API key chính thức của Google Gemini.",
  },
  {
    provider: "woku",
    label: "Woku Shop / bên thứ 3",
    provider_type: "openai_compatible",
    default_base_url: "https://llm.wokushop.com/v1",
    default_model: "gpt-4o-mini",
    models: ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini", "gpt-4.1", "claude-sonnet", "gemini-flash"],
    description: "Dùng nhà cung cấp OpenAI-compatible. Có thể sửa Base URL và danh sách model theo dashboard nhà cung cấp.",
  },
  {
    provider: "openai_compatible",
    label: "OpenAI-compatible khác",
    provider_type: "openai_compatible",
    default_base_url: "https://api.example.com/v1",
    default_model: "custom-model",
    models: ["custom-model"],
    description: "Dùng API key từ bên thứ 3 có endpoint tương thích OpenAI Chat Completions.",
  },
];

export function getPreset(provider: string) {
  const normalized = String(provider || "").trim().toLowerCase();
  return AI_PROVIDER_PRESETS.find((item) => item.provider === normalized) || null;
}

export function providerLabel(provider: string) {
  return getPreset(provider)?.label || provider;
}

export function providerType(provider: string) {
  return getPreset(provider)?.provider_type || "openai_compatible";
}

export function defaultBaseUrl(provider: string) {
  return getPreset(provider)?.default_base_url || "";
}

export function defaultModel(provider: string) {
  return getPreset(provider)?.default_model || "";
}

export function defaultModels(provider: string) {
  return getPreset(provider)?.models || [];
}

export function normalizeProvider(value: unknown) {
  return String(value || "").trim().toLowerCase().replace(/\s+/g, "_");
}

export function parseModelList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).map((item) => item.trim()).filter(Boolean);
  return String(value || "")
    .split(/[\n,;]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function uniqueModels(primary: string, values: string[]) {
  const set = new Set<string>();
  if (primary) set.add(primary);
  values.forEach((item) => item && set.add(item));
  return Array.from(set);
}
