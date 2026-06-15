import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/http';

export async function GET(req: Request) {
  const { response } = await requireSession();
  if (response) return response;

  const { searchParams } = new URL(req.url);
  const accountId = searchParams.get('account_id');

  const where = accountId ? { adAccount: { accountId } } : {};

  const [campaigns, totalSpend, totalImpressions, totalClicks] = await Promise.all([
    prisma.adCampaign.findMany({
      where,
      include: { adAccount: { select: { name: true, accountId: true, currency: true } } },
      orderBy: { updatedAt: 'desc' },
      take: 50,
    }),
    prisma.adCampaign.aggregate({ where, _sum: { spend: true } }),
    prisma.adCampaign.aggregate({ where, _sum: { impressions: true } }),
    prisma.adCampaign.aggregate({ where, _sum: { clicks: true } }),
  ]);

  const spend = Number(totalSpend._sum.spend || 0);
  const impressions = totalImpressions._sum.impressions || 0;
  const clicks = totalClicks._sum.clicks || 0;
  const ctr = impressions > 0 ? (clicks / impressions) * 100 : 0;
  const cpc = clicks > 0 ? spend / clicks : 0;

  const statusBreakdown = campaigns.reduce<Record<string, number>>((acc, c) => {
    acc[c.status] = (acc[c.status] || 0) + 1;
    return acc;
  }, {});

  return NextResponse.json({
    ok: true,
    summary: {
      total_campaigns: campaigns.length,
      total_spend: spend,
      total_impressions: impressions,
      total_clicks: clicks,
      avg_ctr: parseFloat(ctr.toFixed(2)),
      avg_cpc: parseFloat(cpc.toFixed(0)),
      status_breakdown: statusBreakdown,
    },
    campaigns: campaigns.map((c) => ({
      id: c.id,
      name: c.name,
      objective: c.objective,
      status: c.status,
      spend: Number(c.spend),
      impressions: c.impressions,
      clicks: c.clicks,
      ctr: c.impressions > 0 ? parseFloat(((c.clicks / c.impressions) * 100).toFixed(2)) : 0,
      dailyBudget: c.dailyBudget ? Number(c.dailyBudget) : null,
      aiOptimized: c.aiOptimized,
      lastSyncAt: c.lastSyncAt,
      account: c.adAccount.name,
    })),
  });
}
