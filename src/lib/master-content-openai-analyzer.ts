import { MasterDraftOutput, normalizeMasterItem } from "@/lib/master-content-schema";
import { analyzeMasterTextLocally } from "@/lib/master-content-local-analyzer";
import { generateJsonWithConfiguredAi } from "@/lib/ai-provider-runtime";

function localFallback(params: {
  text: string;
  sourceType: string;
  sourceName?: string;
  sourceId?: string;
}, warning: string) {
  return {
    provider: "local_fallback",
    model: "local",
    items: analyzeMasterTextLocally(params),
    warning
  };
}

function buildMasterPrompt(text: string) {
  return `Hãy phân tích nội dung sau thành nhiều bản nháp Master Content nếu tài liệu có nhiều kênh, nhiều sản phẩm, nhiều nhóm chủ đề hoặc nhiều lịch đăng.

Mục tiêu đầu ra:
- Tạo dữ liệu dạng profile dễ hiểu để người dùng có thể tự sửa.
- Không viết bài content hoàn chỉnh.
- Bóc tách thành nhiều items nếu file/link có nhiều nội dung riêng biệt.
- Nếu một kênh có nhiều chủ đề theo các thứ khác nhau, hãy tạo nhiều items cùng channel_name nhưng khác topic/weekdays.
- Trường hook/topic đang dùng như CHỦ ĐỀ, không phải câu hook hoàn chỉnh.
- weekdays là lịch theo thứ dạng: Thứ 2, Thứ 3, Thứ 4, Thứ 5, Thứ 6, Thứ 7, Chủ nhật hoặc rỗng nếu chưa có.
- Nếu thiếu thông tin, điền giá trị gợi ý hợp lý và ghi missing_fields.

JSON trả về bắt buộc có dạng:
{
  "items": [
    {
      "channel_name": "...",
      "platform": "Facebook/TikTok/YouTube/LinkedIn/...",
      "goal": "...",
      "formula": "...",
      "content_bucket": "...",
      "content_pillar": "...",
      "content_angle": "...",
      "brand_profile": "...",
      "audience_profile": "...",
      "product_profile": "...",
      "pain_points": "...",
      "tone_of_voice": "...",
      "content_template": "...",
      "ai_instructions": "...",
      "hook": "...",
      "topic": "...",
      "weekdays": "...",
      "key_message": "...",
      "detailed_content": "...",
      "cta": "...",
      "hashtag": "...",
      "confidence_score": 0.8,
      "missing_fields": ["..."],
      "source_excerpt": "..."
    }
  ]
}

Nội dung đầu vào:
${text}`;
}

export async function analyzeMasterTextWithOpenAI(params: {
  text: string;
  sourceType: string;
  sourceName?: string;
  sourceId?: string;
}) {
  const text = String(params.text || "").trim();

  if (!text) throw new Error("Missing text");

  const fallbackItems = analyzeMasterTextLocally(params);

  try {
    const result = await generateJsonWithConfiguredAi<{ items?: MasterDraftOutput[] }>({
      system:
        "Bạn là chuyên gia chuẩn hóa Master Content cho hệ thống tạo content AI. Nhiệm vụ là đọc dữ liệu mô tả kênh/thương hiệu/sản phẩm và bóc tách thành JSON chuẩn dạng profile dễ hiểu. Luôn trả tiếng Việt tự nhiên, rõ nghĩa.",
      prompt: buildMasterPrompt(text),
      maxTokens: 3500,
      temperature: 0.25,
      fallback: { items: fallbackItems },
    });

    const parsedItems = Array.isArray(result.json?.items) ? result.json.items : [];
    const items = parsedItems.map((item) => ({
      ...normalizeMasterItem({ ...item, hook: item.hook || item.topic, topic: item.topic || item.hook }),
      source_type: params.sourceType,
      source_name: params.sourceName || "",
      source_id: params.sourceId || "",
      status: "pending_review",
      version: 1,
      raw_summary: text.slice(0, 500),
      missing_fields: item.missing_fields || [],
      source_excerpt: item.source_excerpt || text.slice(0, 500),
    }));

    if (!items.length) {
      return localFallback(params, "AI returned no items. Used local fallback analyzer.");
    }

    return {
      provider: result.provider,
      model: result.model,
      items,
      warning: result.provider === "local_fallback" ? "No enabled AI key found. Used local fallback analyzer." : "",
    };
  } catch (error) {
    return localFallback(
      params,
      `AI analysis failed. Used local fallback analyzer. ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}
