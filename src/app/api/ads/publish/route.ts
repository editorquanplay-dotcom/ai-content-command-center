import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/http';
import { createCampaign, createAdSet, createAdCreative, createAd } from '@/lib/facebook-ads';

export async function POST(req: Request) {
  const { response } = await requireSession();
  if (response) return response;

  const body = await req.json();
  const { campaign_id } = body;

  if (!campaign_id) return NextResponse.json({ ok: false, error: 'campaign_id required' }, { status: 400 });

  const campaign = await prisma.adCampaign.findUnique({
    where: { id: campaign_id },
    include: {
      adAccount: true,
      adSets: { include: { ads: true } },
    },
  });

  if (!campaign) return NextResponse.json({ ok: false, error: 'Campaign not found' }, { status: 404 });

  const token = campaign.adAccount.accessToken;
  const actId = campaign.adAccount.accountId;
  const results: Record<string, unknown>[] = [];

  // Push campaign if not yet pushed
  if (!campaign.externalId) {
    const fbCampaign = await createCampaign(actId, token, {
      name: campaign.name,
      objective: campaign.objective,
      status: campaign.status,
      daily_budget: campaign.dailyBudget ? Number(campaign.dailyBudget) : undefined,
      lifetime_budget: campaign.lifetimeBudget ? Number(campaign.lifetimeBudget) : undefined,
    });
    if (!fbCampaign.ok) return NextResponse.json({ ok: false, error: `Campaign push failed: ${fbCampaign.error}` }, { status: 400 });

    await prisma.adCampaign.update({
      where: { id: campaign.id },
      data: { externalId: fbCampaign.data.id },
    });
    results.push({ type: 'campaign', id: fbCampaign.data.id });
  }

  const campaignExternalId = campaign.externalId || results[0]?.id;

  // Push ad sets
  for (const adSet of campaign.adSets) {
    if (adSet.externalId) continue;

    const fbAdSet = await createAdSet(actId, token, {
      campaign_id: campaignExternalId as string,
      name: adSet.name,
      status: adSet.status,
      daily_budget: adSet.dailyBudget ? Number(adSet.dailyBudget) : undefined,
      targeting: (adSet.targeting as Record<string, unknown>) || { geo_locations: { countries: ['VN'] } },
      optimization_goal: adSet.optimization || 'LINK_CLICKS',
      billing_event: 'IMPRESSIONS',
      bid_strategy: adSet.bidStrategy || 'LOWEST_COST_WITHOUT_CAP',
    });

    if (!fbAdSet.ok) {
      results.push({ type: 'adset_error', name: adSet.name, error: fbAdSet.error });
      continue;
    }

    await prisma.adSet.update({
      where: { id: adSet.id },
      data: { externalId: fbAdSet.data.id },
    });
    results.push({ type: 'adset', id: fbAdSet.data.id });

    // Push ads within this ad set
    for (const ad of adSet.ads) {
      if (ad.externalId) continue;

      const creative = await createAdCreative(actId, token, {
        name: `Creative - ${ad.name}`,
        object_story_spec: {
          page_id: actId.replace('act_', ''),
          link_data: {
            message: ad.body || '',
            link: ad.linkUrl || 'https://example.com',
            name: ad.headline || ad.name,
            call_to_action: ad.callToAction ? { type: ad.callToAction } : undefined,
            image_url: ad.imageUrl || undefined,
          },
        },
      });

      if (!creative.ok) {
        results.push({ type: 'creative_error', name: ad.name, error: creative.error });
        continue;
      }

      const fbAd = await createAd(actId, token, {
        name: ad.name,
        adset_id: fbAdSet.data.id,
        creative: { creative_id: creative.data.id },
        status: ad.status,
      });

      if (!fbAd.ok) {
        results.push({ type: 'ad_error', name: ad.name, error: fbAd.error });
        continue;
      }

      await prisma.ad.update({
        where: { id: ad.id },
        data: { externalId: fbAd.data.id },
      });
      results.push({ type: 'ad', id: fbAd.data.id });
    }
  }

  return NextResponse.json({ ok: true, results });
}
