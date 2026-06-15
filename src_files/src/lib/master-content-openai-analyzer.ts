import OpenAI from "openai";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/secure-keys";
import { MasterDraftOutput, normalizeMasterItem } from "@/lib/master-content-schema";
import { analyzeMasterTextLocally } from "@/lib/master-content-local-analyzer";

const MASTER_CONTENT_SCHEMA = {
  name: "master_content_analysis",
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      items: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            channel_name: { type: "string" },
            platform: { type: "string" },
            goal: { type: "string" },
            formula: { type: "string" },
            content_bucket: { type: "string" },
            content_pillar: { type: "string" },
            content_angle: { type: "string" },
            brand_profile: { type: "string" },
            audience_profile: { type: "string" },
            product_profile: { type: "string" },
            pain_points: { type: "string" },
            tone_of_voice: { type: "string" },
            content_template: { type: "string" },
            ai_instructions: { type: "string" },
            hook: { type: "string" },
            topic: { type: "string" },
            weekdays: { type: "string" },
            key_message: { type: "string" },
            detailed_content: { type: "string" },
            cta: { type: "string" },
            hashtag: { type: "string" },
            confidence_score: { type: "number" },
            missing_fields: { type: "array", items: { type: "string" } },
            source_excerpt: { type: "string" }
          },
          required: [
            "channel_name",
            "platform",
            "goal",
            "formula",
            "content_bucket",
            "content_pillar",
            "content_angle",
            "brand_profile",
            "audience_profile",
            "product_profile",
            "pain_points",
            "tone_of_voice",
            "content_template",
            "ai_instructions",
            "hook",
            "topic",
            "weekdays",
            "key_message",
            "detailed_content",
            "cta",
            "hashtag",
            "confidence_score",
            "missing_fields",
            "source_excerpt"
          ]
        }
      }
    },
    required: ["items"]
  },
  strict: true
} as const;

function localFallback(params: {
  text: string;
  sourceType: string;
  sourceName?: string;
  sourceId?: string;
}, warning: string) {
  return {
    provider: "local_fallback",
    items: analyzeMasterTextLocally(params),
    warning
  };
}

async function getOpenAIKey() {
  const record = await prisma.aiProviderKey.findFirst({
    where: {
      provider: "openai",
      enabled: true
    },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }]
  });

  if (!record) return "";
  return decryptSecret(record.encryptedKey);
}

export async function analyzeMasterTextWithOpenAI(params: {
  text: string;
  sourceType: string;
  sourceName?: string;
  sourceId?: string;
}) {
  const text = String(params.text || "").trim();

  if (!text) {
    throw new Error("Missing text");
  }

  let apiKey = "";

  try {
    apiKey = await getOpenAIKey();
  } catch (error) {
    return localFallback(
      params,
      `Cannot read/decrypt OpenAI key. ${error instanceof Error ? error.message : String(error)}`
    );
  }

  if (!apiKey) {
    return localFallback(params, "No enabled OpenAI key found. Used local fallback analyzer.");
  }

  try {
    const client = new OpenAI({ apiKey });

    const response = await client.responses.create({
      model: process.env.OPENAI_MASTER_ANALYZER_MODEL || "gpt-4.1-mini",
      input: [
        {
          role: "system",
          content:
            "Bạn là chuyên gia chuẩn hóa Master Content cho hệ thống tạo content AI. " +
            "Nhiệm vụ: đọc dữ liệu mô tả kênh/thương hiệu/sản phẩm và bóc tách thành JSON chuẩn dạng profile dễ hiểu. " +
            "Không viết bài content hoàn chỉnh. Chỉ trích xuất dữ liệu nền, profile khách hàng, sản phẩm, pain point, giọng văn và mẫu bố cục để bước sau tạo content. " +
            "Nếu thiếu thông tin, hãy điền giá trị hợp lý và ghi missing_fields. " +
            "Luôn trả tiếng Việt tự nhiên, rõ nghĩa."
        },
        {
          role: "user",
          content:
            "Hãy phân tích nội dung sau thành các trường Master Content chuẩn.\n\n" +
            "Các trường cần có: channel_name, platform, goal, formula, content_bucket, content_pillar, content_angle, brand_profile, audience_profile, product_profile, pain_points, tone_of_voice, content_template, ai_instructions, hook, topic, weekdays, key_message, detailed_content, cta, hashtag, confidence_score, missing_fields, source_excerpt. Trong đó hook/topic đang được dùng như CHỦ ĐỀ, không phải câu hook hoàn chỉnh; weekdays là lịch theo thứ dạng Thứ 2, Thứ 3, ... hoặc rỗng nếu chưa có. Nếu người dùng chỉ mô tả tự do, hãy tự chuẩn hóa thành profile rõ nghĩa, ngắn gọn và dễ chỉnh sửa.\n\n" +
            "Nội dung đầu vào:\n" +
            text
        }
      ],
      text: {
        format: {
          type: "json_schema",
          ...MASTER_CONTENT_SCHEMA
        }
      }
    });

    const raw = response.output_text || "{}";
    const parsed = JSON.parse(raw) as { items?: MasterDraftOutput[] };

    const items = (parsed.items || []).map((item) => ({
      ...normalizeMasterItem({ ...item, hook: item.hook || item.topic, topic: item.topic || item.hook }),
      source_type: params.sourceType,
      source_name: params.sourceName || "",
      source_id: params.sourceId || "",
      status: "pending_review",
      version: 1,
      raw_summary: text.slice(0, 500),
      missing_fields: item.missing_fields || [],
      source_excerpt: item.source_excerpt || text.slice(0, 500)
    }));

    if (!items.length) {
      return localFallback(params, "OpenAI returned no items. Used local fallback analyzer.");
    }

    return {
      provider: "openai",
      items,
      warning: ""
    };
  } catch (error) {
    return localFallback(
      params,
      `OpenAI analysis failed. Used local fallback analyzer. ${error instanceof Error ? error.message : String(error)}`
    );
  }
}
