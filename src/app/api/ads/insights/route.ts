import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/http';
import { getAccountInsights, getInsights } from '@/lib/facebook-ads';

export async function GET(req: Request) {
  const { response } = await requireSession();
  if (response) return response;

  const { searchParams } = new URL(req.url);
  const accountId = searchParams.get('account_id');
  const campaignId = searchParams.get('campaign_id');
  const datePreset = searchParams.get('date_preset') || 'last_7d';
  const since = searchParams.get('since');
  const until = searchParams.get('until');

  if (!accountId) return NextResponse.json({ ok: false, error: 'account_id required' }, { status: 400 });

  const account = await prisma.adAccount.findFirst({ where: { accountId } });
  if (!account) return NextResponse.json({ ok: false, error: 'Account not found' }, { status: 404 });

  const insightParams = {
    date_preset: since ? undefined : datePreset,
    time_range: since && until ? { since, until } : undefined,
  };

  if (campaignId) {
    const result = await getInsights(campaignId, account.accessToken, { ...insightParams, level: 'ad' });
    if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    return NextResponse.json({ ok: true, insights: result.data?.data || [] });
  }

  const result = await getAccountInsights(account.accountId, account.accessToken, insightParams);
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });

  const insights = result.data?.data || [];

  // Sync metrics to local campaigns
  for (const row of insights) {
    if (row.campaign_id) {
      await prisma.adCampaign.updateMany({
        where: { externalId: row.campaign_id },
        data: {
          spend: parseFloat(row.spend || '0'),
          impressions: parseInt(row.impressions || '0'),
          clicks: parseInt(row.clicks || '0'),
          lastSyncAt: new Date(),
        },
      });
    }
  }

  return NextResponse.json({ ok: true, insights, synced: insights.length });
}
