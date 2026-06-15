import { generateJsonWithConfiguredAi } from "@/lib/ai-provider-runtime";

export type AdOptimizeInput = {
  content: string;
  objective?: string;
  audience?: string;
  platform?: string;
  currentMetrics?: { spend?: number; impressions?: number; clicks?: number; ctr?: number };
};

export type AdVariant = {
  headline: string;
  body: string;
  call_to_action: string;
  targeting_suggestions: string[];
  estimated_appeal: string;
};

export type AdOptimizeResult = {
  variants: AdVariant[];
  budget_suggestion?: string;
  overall_tips: string[];
};

export type PerformanceAnalysis = {
  summary: string;
  issues: string[];
  recommendations: string[];
  budget_action: 'increase' | 'decrease' | 'maintain';
};

function buildOptimizePrompt(input: AdOptimizeInput) {
  return `Bạn là chuyên gia Facebook Ads cho thị trường Việt Nam.

Nội dung gốc:
${input.content}

Mục tiêu quảng cáo: ${input.objective || 'OUTCOME_TRAFFIC'}
Đối tượng: ${input.audience || 'Chưa xác định'}
Nền tảng: ${input.platform || 'Facebook'}

Hãy tạo 3 biến thể quảng cáo A/B test tối ưu. Trả về JSON:
{
  "variants": [
    {
      "headline": "Tiêu đề ngắn gọn, thu hút (max 40 ký tự)",
      "body": "Nội dung quảng cáo hấp dẫn, có CTA rõ ràng",
      "call_to_action": "LEARN_MORE | SHOP_NOW | SIGN_UP | CONTACT_US",
      "targeting_suggestions": ["Nhóm đối tượng phù hợp"],
      "estimated_appeal": "Giải thích tại sao biến thể này hiệu quả"
    }
  ],
  "budget_suggestion": "Gợi ý ngân sách phù hợp (VND/ngày)",
  "overall_tips": ["Mẹo tối ưu quảng cáo"]
}`;
}

function buildAnalysisPrompt(metrics: NonNullable<AdOptimizeInput['currentMetrics']>, adContent: string) {
  return `Bạn là chuyên gia phân tích Facebook Ads.

Dữ liệu hiệu suất:
- Chi phí: ${metrics.spend?.toLocaleString('vi-VN')} VND
- Impressions: ${metrics.impressions?.toLocaleString('vi-VN')}
- Clicks: ${metrics.clicks?.toLocaleString('vi-VN')}
- CTR: ${((metrics.ctr || 0) * 100).toFixed(2)}%

Nội dung ads: ${adContent}

Phân tích và trả về JSON:
{
  "summary": "Tóm tắt hiệu suất 1-2 câu",
  "issues": ["Vấn đề cần giải quyết"],
  "recommendations": ["Hành động cụ thể để cải thiện"],
  "budget_action": "increase | decrease | maintain"
}`;
}

export async function optimizeAdContent(input: AdOptimizeInput): Promise<AdOptimizeResult> {
  const prompt = buildOptimizePrompt(input);
  const result = await generateJsonWithConfiguredAi<AdOptimizeResult>(prompt);
  return result || { variants: [], overall_tips: ['Không thể tạo gợi ý. Hãy thử lại.'] };
}

export async function analyzeAdPerformance(
  metrics: NonNullable<AdOptimizeInput['currentMetrics']>,
  adContent: string,
): Promise<PerformanceAnalysis> {
  const prompt = buildAnalysisPrompt(metrics, adContent);
  const result = await generateJsonWithConfiguredAi<PerformanceAnalysis>(prompt);
  return result || { summary: 'Không thể phân tích', issues: [], recommendations: [], budget_action: 'maintain' };
}
