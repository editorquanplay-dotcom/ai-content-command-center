import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/secure-keys";
import { defaultBaseUrl, defaultModel, defaultModels, providerLabel, providerType, parseModelList, uniqueModels } from "@/lib/ai-provider-registry";

type RuntimeProvider = {
  provider: string;
  label: string;
  provider_type: string;
  api_key: string;
  base_url: string;
  model: string;
  models: string[];
  source: "database" | "env";
};

function getEnvProvider(): RuntimeProvider | null {
  const openAiKey = String(process.env.OPENAI_API_KEY || "").trim();
  if (openAiKey) {
    const provider = "openai";
    const model = process.env.OPENAI_CONTENT_MODEL || process.env.OPENAI_CHAT_MODEL || defaultModel(provider);
    return {
      provider,
      label: providerLabel(provider),
      provider_type: "openai",
      api_key: openAiKey,
      base_url: defaultBaseUrl(provider),
      model,
      models: uniqueModels(model, defaultModels(provider)),
      source: "env",
    };
  }

  const anthropicKey = String(process.env.ANTHROPIC_API_KEY || "").trim();
  if (anthropicKey) {
    const provider = "claude";
    const model = process.env.ANTHROPIC_MODEL || defaultModel(provider);
    return {
      provider,
      label: providerLabel(provider),
      provider_type: "anthropic",
      api_key: anthropicKey,
      base_url: defaultBaseUrl(provider),
      model,
      models: uniqueModels(model, defaultModels(provider)),
      source: "env",
    };
  }

  const geminiKey = String(process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY || "").trim();
  if (geminiKey) {
    const provider = "gemini";
    const model = process.env.GEMINI_MODEL || defaultModel(provider);
    return {
      provider,
      label: providerLabel(provider),
      provider_type: "google",
      api_key: geminiKey,
      base_url: defaultBaseUrl(provider),
      model,
      models: uniqueModels(model, defaultModels(provider)),
      source: "env",
    };
  }

  return null;
}

function normalizeRecord(record: any): RuntimeProvider | null {
  if (!record?.encryptedKey) return null;
  const provider = String(record.provider || "openai").trim().toLowerCase();
  const type = String(record.providerType || providerType(provider));
  const decrypted = decryptSecret(record.encryptedKey);
  const configuredModels = parseModelList(record.models);
  const model = String(record.defaultModel || configuredModels[0] || defaultModel(provider) || "gpt-4o-mini").trim();

  return {
    provider,
    label: String(record.label || providerLabel(provider)),
    provider_type: type,
    api_key: decrypted,
    base_url: String(record.baseUrl || defaultBaseUrl(provider) || "").trim(),
    model,
    models: uniqueModels(model, configuredModels.length ? configuredModels : defaultModels(provider)),
    source: "database",
  };
}

export async function getActiveAiProvider(preferredProvider?: string): Promise<RuntimeProvider | null> {
  try {
    const where: any = { enabled: true };
    if (preferredProvider) where.provider = String(preferredProvider).trim().toLowerCase();

    const record = await (prisma.aiProviderKey as any).findFirst({
      where,
      orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
    });

    const normalized = normalizeRecord(record);
    if (normalized) return normalized;
  } catch {
    // Local/dev fallback is handled below.
  }

  return getEnvProvider();
}

function extractJsonText(text: string) {
  const raw = String(text || "").trim();
  if (!raw) return "{}";
  if (raw.startsWith("{") || raw.startsWith("[")) return raw;
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();
  const objectStart = raw.indexOf("{");
  const objectEnd = raw.lastIndexOf("}");
  if (objectStart >= 0 && objectEnd > objectStart) return raw.slice(objectStart, objectEnd + 1);
  return raw;
}

export function safeJsonParse<T = any>(text: string, fallback: T): T {
  try {
    return JSON.parse(extractJsonText(text)) as T;
  } catch {
    return fallback;
  }
}

async function callAnthropicJson(provider: RuntimeProvider, system: string, prompt: string, maxTokens: number) {
  const client = new Anthropic({ apiKey: provider.api_key });
  const message = await client.messages.create({
    model: provider.model,
    max_tokens: maxTokens,
    system,
    messages: [{ role: "user", content: prompt }],
  });

  return message.content.map((block) => (block.type === "text" ? block.text : "")).join("\n");
}

async function callGeminiJson(provider: RuntimeProvider, system: string, prompt: string, maxTokens: number) {
  const base = provider.base_url || "https://generativelanguage.googleapis.com";
  const endpoint = `${base.replace(/\/$/, "")}/v1beta/models/${encodeURIComponent(provider.model)}:generateContent?key=${encodeURIComponent(provider.api_key)}`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        maxOutputTokens: maxTokens,
        responseMimeType: "application/json",
      },
    }),
    cache: "no-store",
  });

  const json: any = await response.json().catch(() => null);
  if (!response.ok) throw new Error(json?.error?.message || `Gemini API failed ${response.status}`);
  return json?.candidates?.[0]?.content?.parts?.map((part: any) => part.text || "").join("\n") || "{}";
}

async function callOpenAiCompatibleJson(provider: RuntimeProvider, system: string, prompt: string, maxTokens: number, temperature: number) {
  const client = new OpenAI({
    apiKey: provider.api_key,
    baseURL: provider.provider_type === "openai" ? undefined : provider.base_url || undefined,
  });

  const completion = await client.chat.completions.create({
    model: provider.model,
    messages: [
      { role: "system", content: system },
      { role: "user", content: prompt },
    ],
    max_tokens: maxTokens,
    temperature,
    response_format: { type: "json_object" },
  });

  return completion.choices[0]?.message?.content || "{}";
}

export async function generateJsonWithConfiguredAi<T = any>(params: {
  system: string;
  prompt: string;
  preferredProvider?: string;
  maxTokens?: number;
  temperature?: number;
  fallback: T;
}): Promise<{ provider: string; provider_label: string; model: string; source: string; raw: string; json: T }> {
  const provider = await getActiveAiProvider(params.preferredProvider);
  if (!provider) {
    return { provider: "local_fallback", provider_label: "Local fallback", model: "none", source: "none", raw: "", json: params.fallback };
  }

  const maxTokens = params.maxTokens || 2000;
  const temperature = typeof params.temperature === "number" ? params.temperature : 0.7;
  const system = `${params.system}\nLuôn trả về JSON hợp lệ, không markdown, không giải thích ngoài JSON.`;
  let raw = "{}";

  if (provider.provider_type === "anthropic") {
    raw = await callAnthropicJson(provider, system, params.prompt, maxTokens);
  } else if (provider.provider_type === "google") {
    raw = await callGeminiJson(provider, system, params.prompt, maxTokens);
  } else {
    raw = await callOpenAiCompatibleJson(provider, system, params.prompt, maxTokens, temperature);
  }

  return {
    provider: provider.provider,
    provider_label: provider.label,
    model: provider.model,
    source: provider.source,
    raw,
    json: safeJsonParse<T>(raw, params.fallback),
  };
}
