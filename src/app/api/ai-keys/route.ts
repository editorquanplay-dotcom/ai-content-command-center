import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { encryptSecret, maskApiKey } from "@/lib/secure-keys";
import {
  AI_PROVIDER_PRESETS,
  defaultBaseUrl,
  defaultModel,
  defaultModels,
  normalizeProvider,
  parseModelList,
  providerLabel,
  providerType,
  uniqueModels,
} from "@/lib/ai-provider-registry";
import { deleteAiKeyFromSheetBestEffort, getAiKeysSheetSyncStatus, syncAiKeyToSheetBestEffort } from "@/lib/api-keys-sheet-sync";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type DbKeyRecord = {
  provider: string;
  label?: string | null;
  providerType?: string | null;
  baseUrl?: string | null;
  defaultModel?: string | null;
  models?: unknown;
  encryptedKey?: string | null;
  maskedKey?: string | null;
  enabled?: boolean;
  isDefault?: boolean;
  syncToSheet?: boolean;
  updatedAt?: Date | string | null;
};

function serializeRecord(record: DbKeyRecord | null, providerName: string) {
  const configuredModels = parseModelList(record?.models);
  const model = String(record?.defaultModel || configuredModels[0] || defaultModel(providerName) || "").trim();
  const models = uniqueModels(model, configuredModels.length ? configuredModels : defaultModels(providerName));

  return {
    provider: providerName,
    label: record?.label || providerLabel(providerName),
    provider_type: record?.providerType || providerType(providerName),
    base_url: record?.baseUrl || defaultBaseUrl(providerName),
    default_model: model,
    models,
    models_text: models.join("\n"),
    has_key: Boolean(record?.maskedKey),
    masked_key: record?.maskedKey || "",
    enabled: record?.enabled ?? false,
    is_default: record?.isDefault ?? false,
    sync_to_sheet: record?.syncToSheet ?? true,
    updated_at: record?.updatedAt || null,
  };
}

function validateProvider(provider: string) {
  if (!provider) throw new Error("Missing provider");
  if (!/^[a-z0-9_\-]+$/.test(provider)) throw new Error("Provider chỉ được gồm chữ, số, gạch dưới hoặc gạch ngang");
  return provider;
}

function buildSheetItem(record: any, rawApiKey?: string) {
  return {
    provider: record.provider,
    label: record.label || providerLabel(record.provider),
    provider_type: record.providerType || providerType(record.provider),
    base_url: record.baseUrl || defaultBaseUrl(record.provider),
    default_model: record.defaultModel || defaultModel(record.provider),
    models: parseModelList(record.models).join("\n"),
    encrypted_key: rawApiKey || record.encryptedKey,
    masked_key: record.maskedKey,
    enabled: record.enabled ? "TRUE" : "FALSE",
    is_default: record.isDefault ? "TRUE" : "FALSE",
    updated_at: new Date().toISOString(),
  };
}

export async function GET() {
  try {
    let records: DbKeyRecord[] = [];
    try {
      records = (await (prisma.aiProviderKey as any).findMany({
        orderBy: [{ isDefault: "desc" }, { provider: "asc" }],
        select: {
          provider: true,
          label: true,
          providerType: true,
          baseUrl: true,
          defaultModel: true,
          models: true,
          maskedKey: true,
          enabled: true,
          isDefault: true,
          syncToSheet: true,
          updatedAt: true,
        },
      })) as DbKeyRecord[];
    } catch {
      records = [];
    }

    const presetProviders = AI_PROVIDER_PRESETS.map((item) => item.provider);
    const allProviders = Array.from(new Set([...presetProviders, ...records.map((item) => item.provider)]));
    const byProvider = new Map(records.map((item) => [item.provider, item]));

    return NextResponse.json({
      ok: true,
      presets: AI_PROVIDER_PRESETS,
      sheet_sync_status: getAiKeysSheetSyncStatus(),
      items: allProviders.map((provider) => serializeRecord(byProvider.get(provider) || null, provider)),
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Cannot read AI keys",
      },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const provider = validateProvider(normalizeProvider(body.provider));
    let existing: any = null;
    try { existing = await (prisma.aiProviderKey as any).findUnique({ where: { provider } }); } catch {}
    const apiKey = String(body.api_key || body.apiKey || "").trim();
    const enabled = Boolean(body.enabled ?? true);
    const makeDefault = Boolean(body.is_default || body.isDefault);
    const syncToSheet = Boolean(body.sync_to_sheet ?? body.syncToSheet ?? true);
    const models = uniqueModels(
      String(body.default_model || body.defaultModel || defaultModel(provider) || "").trim(),
      parseModelList(body.models || body.models_text || body.modelsText || defaultModels(provider)),
    );
    const defaultModelValue = String(body.default_model || body.defaultModel || models[0] || defaultModel(provider) || "").trim();
    const providerTypeValue = String(body.provider_type || body.providerType || providerType(provider)).trim();
    const baseUrl = String(body.base_url || body.baseUrl || defaultBaseUrl(provider) || "").trim();
    const label = String(body.label || providerLabel(provider)).trim();

    if (!apiKey && !existing?.encryptedKey) {
      return NextResponse.json({ ok: false, error: "Missing api_key" }, { status: 400 });
    }

    if (makeDefault) {
      await (prisma.aiProviderKey as any).updateMany({ data: { isDefault: false } });
    }

    const data: any = {
      label,
      providerType: providerTypeValue,
      baseUrl,
      defaultModel: defaultModelValue,
      models,
      enabled,
      isDefault: makeDefault || Boolean(existing?.isDefault),
      syncToSheet,
    };

    if (apiKey) {
      data.encryptedKey = encryptSecret(apiKey);
      data.maskedKey = maskApiKey(apiKey);
    }

    const saved = await (prisma.aiProviderKey as any).upsert({
      where: { provider },
      update: data,
      create: {
        provider,
        encryptedKey: data.encryptedKey,
        maskedKey: data.maskedKey,
        ...data,
      },
      select: {
        provider: true,
        label: true,
        providerType: true,
        baseUrl: true,
        defaultModel: true,
        models: true,
        encryptedKey: true,
        maskedKey: true,
        enabled: true,
        isDefault: true,
        syncToSheet: true,
        updatedAt: true,
      },
    });

    const sheetSync = syncToSheet ? await syncAiKeyToSheetBestEffort(buildSheetItem(saved, apiKey || undefined)) : { ok: false, warning: "Đã tắt đồng bộ sheet", result: null };

    return NextResponse.json({
      ok: true,
      message: "AI provider key saved",
      item: serializeRecord(saved, saved.provider),
      sheet_sync: sheetSync,
      warnings: sheetSync.ok ? [] : [`Chưa đồng bộ được AI_API_KEYS sheet: ${sheetSync.warning}`],
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Cannot save AI key",
      },
      { status: 500 },
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const provider = validateProvider(normalizeProvider(body.provider));

    if (body.is_default || body.isDefault) {
      await (prisma.aiProviderKey as any).updateMany({ data: { isDefault: false } });
    }

    const updateData: any = {};
    if (typeof body.enabled === "boolean") updateData.enabled = body.enabled;
    if (body.is_default || body.isDefault) updateData.isDefault = true;
    if (typeof body.sync_to_sheet === "boolean" || typeof body.syncToSheet === "boolean") updateData.syncToSheet = Boolean(body.sync_to_sheet ?? body.syncToSheet);
    if (body.provider_type || body.providerType) updateData.providerType = String(body.provider_type || body.providerType).trim();
    if (body.base_url !== undefined || body.baseUrl !== undefined) updateData.baseUrl = String(body.base_url ?? body.baseUrl ?? "").trim();
    if (body.default_model || body.defaultModel) updateData.defaultModel = String(body.default_model || body.defaultModel).trim();
    if (body.models || body.models_text || body.modelsText) updateData.models = parseModelList(body.models || body.models_text || body.modelsText);
    if (body.label) updateData.label = String(body.label).trim();

    const updated = await (prisma.aiProviderKey as any).update({
      where: { provider },
      data: updateData,
      select: {
        provider: true,
        label: true,
        providerType: true,
        baseUrl: true,
        defaultModel: true,
        models: true,
        encryptedKey: true,
        maskedKey: true,
        enabled: true,
        isDefault: true,
        syncToSheet: true,
        updatedAt: true,
      },
    });

    const sheetSync = updated.syncToSheet ? await syncAiKeyToSheetBestEffort(buildSheetItem(updated)) : { ok: false, warning: "Đã tắt đồng bộ sheet", result: null };

    return NextResponse.json({
      ok: true,
      message: "AI provider key updated",
      item: serializeRecord(updated, updated.provider),
      sheet_sync: sheetSync,
      warnings: sheetSync.ok ? [] : [`Chưa đồng bộ được AI_API_KEYS sheet: ${sheetSync.warning}`],
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Cannot update AI key",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const provider = validateProvider(normalizeProvider(searchParams.get("provider")));

    await (prisma.aiProviderKey as any).delete({ where: { provider } });
    const sheetSync = await deleteAiKeyFromSheetBestEffort(provider);

    return NextResponse.json({
      ok: true,
      message: "AI provider key deleted",
      provider,
      sheet_sync: sheetSync,
      warnings: sheetSync.ok ? [] : [`Chưa xóa được trong AI_API_KEYS sheet: ${sheetSync.warning}`],
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Cannot delete AI key",
      },
      { status: 500 },
    );
  }
}
