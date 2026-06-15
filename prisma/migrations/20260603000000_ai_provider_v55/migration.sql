-- V5.5: AI provider settings for official APIs and OpenAI-compatible third-party providers.
ALTER TABLE "AiProviderKey" ADD COLUMN IF NOT EXISTS "providerType" TEXT NOT NULL DEFAULT 'openai';
ALTER TABLE "AiProviderKey" ADD COLUMN IF NOT EXISTS "baseUrl" TEXT;
ALTER TABLE "AiProviderKey" ADD COLUMN IF NOT EXISTS "defaultModel" TEXT;
ALTER TABLE "AiProviderKey" ADD COLUMN IF NOT EXISTS "models" JSONB;
ALTER TABLE "AiProviderKey" ADD COLUMN IF NOT EXISTS "syncToSheet" BOOLEAN NOT NULL DEFAULT true;
