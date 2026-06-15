import { NextResponse } from 'next/server';
import { requireSession } from '@/lib/http';
import { optimizeAdContent, analyzeAdPerformance } from '@/lib/ads-ai-optimizer';

export async function POST(req: Request) {
  const { response } = await requireSession();
  if (response) return response;

  const body = await req.json();
  const { action, content, objective, audience, platform, metrics, ad_content } = body;

  if (action === 'analyze') {
    if (!metrics) return NextResponse.json({ ok: false, error: 'metrics required for analysis' }, { status: 400 });
    const analysis = await analyzeAdPerformance(metrics, ad_content || '');
    return NextResponse.json({ ok: true, analysis });
  }

  if (!content) return NextResponse.json({ ok: false, error: 'content required' }, { status: 400 });

  const result = await optimizeAdContent({ content, objective, audience, platform, currentMetrics: metrics });
  return NextResponse.json({ ok: true, optimization: result });
}
