import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/http';
import { generateJsonWithConfiguredAi } from '@/lib/ai-provider-runtime';

export async function POST(req: Request) {
  const { response } = await requireSession();
  if (response) return response;

  const body = await req.json();
  const { page_id, days } = body;

  const since = new Date();
  since.setDate(since.getDate() - (days || 14));

  const snapshots = await prisma.pageInsightSnapshot.findMany({
    where: { ...(page_id ? { pageId: page_id } : {}), date: { gte: since } },
    orderBy: { date: 'asc' },
  });

  const posts = await prisma.postInsight.findMany({
    where: page_id ? { pageId: page_id } : {},
    orderBy: { publishedAt: 'desc' },
    take: 20,
  });

  const pageNames = [...new Set(snapshots.map((s) => s.pageName).filter(Boolean))];
  const pageContext = page_id
    ? `Page: ${pageNames[0] || page_id}`
    : `Tổng hợp ${pageNames.length} page: ${pageNames.join(', ')}`;

  const dataStr = `
${pageContext}

Page Insights (${snapshots.length} ngày):
${snapshots.map((s) => `[${s.pageName}] ${s.date.toISOString().split('T')[0]}: reach=${s.reach}, impressions=${s.impressions}, engagement=${s.engagement}, views=${s.views}, followers_new=${s.followersNew}, reactions=${s.reactions}`).join('\n')}

Top Posts (${posts.length} bài):
${posts.map((p) => `[${p.postType}] ${p.postMessage?.slice(0, 80) || 'No text'} → reactions=${p.reactions}, comments=${p.comments}, shares=${p.shares}`).join('\n')}`;

  const result = await generateJsonWithConfiguredAi<{
    summary: string;
    trends: { metric: string; direction: string; change_pct: number; note: string }[];
    predictions: { metric: string; next_week: string; confidence: string }[];
    top_content_insights: string[];
    recommendations: string[];
  }>({
    system: `Bạn là chuyên gia phân tích social media cho thị trường Việt Nam. Phân tích dữ liệu và đưa ra nhận xét, dự đoán cụ thể cho từng page/kênh. Luôn ghi rõ tên page trong phân tích.`,
    prompt: `Phân tích dữ liệu page sau và trả về JSON:
${dataStr}

{
  "summary": "Tóm tắt tổng quan 2-3 câu, ghi rõ tên page",
  "trends": [{"metric": "reach/engagement/...", "direction": "up/down/stable", "change_pct": 12.5, "note": "giải thích cho page nào"}],
  "predictions": [{"metric": "reach", "next_week": "dự đoán", "confidence": "high/medium/low"}],
  "top_content_insights": ["Nhận xét về content hiệu quả nhất, ghi rõ page"],
  "recommendations": ["Hành động cụ thể cho từng page/kênh"]
}`,
    fallback: {
      summary: 'Chưa đủ dữ liệu để phân tích',
      trends: [],
      predictions: [],
      top_content_insights: [],
      recommendations: [],
    },
  });

  return NextResponse.json({ ok: true, analysis: result.json });
}
