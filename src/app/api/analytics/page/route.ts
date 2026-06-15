import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/http';
import { getPageInfo, getPageInsights, parseInsightsResponse } from '@/lib/facebook-page-analytics';

export async function GET(req: Request) {
  const { response } = await requireSession();
  if (response) return response;

  const { searchParams } = new URL(req.url);
  const pageId = searchParams.get('page_id');
  const days = parseInt(searchParams.get('days') || '7');

  if (!pageId) {
    const snapshots = await prisma.pageInsightSnapshot.findMany({
      orderBy: { date: 'desc' },
      take: days * 5,
    });

    const byPage = snapshots.reduce<Record<string, typeof snapshots>>((acc, s) => {
      (acc[s.pageId] = acc[s.pageId] || []).push(s);
      return acc;
    }, {});

    return NextResponse.json({ ok: true, pages: byPage });
  }

  const snapshots = await prisma.pageInsightSnapshot.findMany({
    where: { pageId },
    orderBy: { date: 'desc' },
    take: days,
  });

  return NextResponse.json({ ok: true, snapshots });
}

export async function POST(req: Request) {
  const { response } = await requireSession();
  if (response) return response;

  const body = await req.json();
  const { page_id, page_token } = body;

  if (!page_id || !page_token) {
    return NextResponse.json({ ok: false, error: 'page_id and page_token required' }, { status: 400 });
  }

  const [pageInfo, insightsResult] = await Promise.all([
    getPageInfo(page_id, page_token),
    getPageInsights(page_id, page_token, 'day'),
  ]);

  if (!insightsResult.ok) {
    return NextResponse.json({ ok: false, error: insightsResult.error }, { status: 400 });
  }

  const parsed = parseInsightsResponse(insightsResult.data);
  const pageName = pageInfo.data?.name || page_id;
  let synced = 0;

  for (const day of parsed) {
    if (!day.date) continue;
    await prisma.pageInsightSnapshot.upsert({
      where: { pageId_date: { pageId: page_id, date: new Date(day.date) } },
      update: {
        pageName,
        reach: day.reach,
        impressions: day.impressions,
        engagement: day.engagement,
        followersNew: day.followersNew,
        views: day.views,
        reactions: day.reactions,
      },
      create: {
        pageId: page_id,
        pageName,
        date: new Date(day.date),
        followers: pageInfo.data?.followers_count || 0,
        followersNew: day.followersNew,
        reach: day.reach,
        impressions: day.impressions,
        engagement: day.engagement,
        views: day.views,
        reactions: day.reactions,
      },
    });
    synced++;
  }

  return NextResponse.json({ ok: true, synced, pageName });
}
