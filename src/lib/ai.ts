import { generateJsonWithConfiguredAi } from "@/lib/ai-provider-runtime";

export type GenerateContentInput = {
  topic: string;
  goal?: string;
  audience?: string;
  channel?: string;
  notes?: string;
  memoryContext?: string[];
};

export type GeneratedContent = {
  title: string;
  caption: string;
  mediaBrief: string;
  hashtags: string[];
};

function buildPrompt(input: GenerateContentInput) {
  return `Bạn là AI content strategist cho doanh nghiệp Việt Nam.

Yêu cầu:
- Chủ đề: ${input.topic}
- Mục tiêu: ${input.goal || "Chưa nêu"}
- Nhóm người đọc: ${input.audience || "Chưa nêu"}
- Kênh chính: ${input.channel || "Chưa nêu"}
- Ghi chú: ${input.notes || "Không có"}

Memory liên quan từ quá khứ:
${(input.memoryContext || []).map((m, i) => `${i + 1}. ${m}`).join("\n") || "Không có memory liên quan."}

Hãy trả về JSON hợp lệ, không markdown, gồm:
{
  "title": "...",
  "caption": "...",
  "mediaBrief": "...",
  "hashtags": ["..."]
}`;
}

function normalizeGeneratedContent(json: any, fallbackTopic: string): GeneratedContent {
  return {
    title: String(json?.title || `Gợi ý nội dung: ${fallbackTopic}`),
    caption: String(json?.caption || ""),
    mediaBrief: String(json?.mediaBrief || json?.media_brief || "Tạo media phù hợp với nội dung."),
    hashtags: Array.isArray(json?.hashtags) ? json.hashtags.map(String) : [],
  };
}

export async function generateContent(input: GenerateContentInput): Promise<GeneratedContent> {
  const fallback: GeneratedContent = {
    title: `Gợi ý nội dung: ${input.topic}`,
    caption: `Bài viết mẫu về ${input.topic}. Mục tiêu: ${input.goal || "tăng nhận diện"}. Nội dung này được tạo ở chế độ local fallback vì chưa cấu hình API key.`,
    mediaBrief: "Thiết kế ảnh/video ngắn, bố cục rõ ràng, có tiêu đề lớn và CTA ở cuối.",
    hashtags: ["#contentAI", "#marketing"],
  };

  try {
    const result = await generateJsonWithConfiguredAi<any>({
      system: "Bạn là AI content strategist. Trả JSON theo đúng schema người dùng yêu cầu.",
      prompt: buildPrompt(input),
      maxTokens: 1400,
      temperature: 0.7,
      fallback,
    });

    return normalizeGeneratedContent(result.json, input.topic);
  } catch {
    return fallback;
  }
}

export async function createEmbedding(_text: string): Promise<number[] | null> {
  // Embedding giữ fallback null trong bản V5.5 vì API key đã chuyển sang registry đa provider.
  // Nếu cần embedding chính thức, thêm provider embedding riêng trong /account/api-keys.
  return null;
}
