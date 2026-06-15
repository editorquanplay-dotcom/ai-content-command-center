import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/http';
import { createCampaign, getCampaigns } from '@/lib/facebook-ads';

export async function GET(req: Request) {
  const { response } = await requireSession();
  if (response) return response;

  const { searchParams } = new URL(req.url);
  const accountId = searchParams.get('account_id');

  if (accountId) {
    const account = await prisma.adAccount.findFirst({ where: { accountId } });
    if (!account) return NextResponse.json({ ok: false, error: 'Account not found' }, { status: 404 });

    const fbResult = await getCampaigns(account.accountId, account.accessToken);
    if (!fbResult.ok) return NextResponse.json({ ok: false, error: fbResult.error }, { status: 400 });

    return NextResponse.json({ ok: true, campaigns: fbResult.data?.data || [], source: 'facebook' });
  }

  const campaigns = await prisma.adCampaign.findMany({
    include: { adAccount: { select: { name: true, accountId: true } } },
    orderBy: { createdAt: 'desc' },
  });
  return NextResponse.json({ ok: true, campaigns, source: 'local' });
}

export async function POST(req: Request) {
  const { response } = await requireSession();
  if (response) return response;

  const body = await req.json();
  const { account_id, name, objective, daily_budget, lifetime_budget, status, push_to_facebook } = body;

  if (!account_id || !name || !objective) {
    return NextResponse.json({ ok: false, error: 'account_id, name, objective required' }, { status: 400 });
  }

  const account = await prisma.adAccount.findFirst({ where: { accountId: account_id } });
  if (!account) return NextResponse.json({ ok: false, error: 'Ad account not found' }, { status: 404 });

  let externalId: string | undefined;
  if (push_to_facebook) {
    const fbResult = await createCampaign(account.accountId, account.accessToken, {
      name,
      objective,
      status: status || 'PAUSED',
      daily_budget,
      lifetime_budget,
    });
    if (!fbResult.ok) return NextResponse.json({ ok: false, error: fbResult.error }, { status: 400 });
    externalId = fbResult.data?.id;
  }

  const campaign = await prisma.adCampaign.create({
    data: {
      adAccountId: account.id,
      externalId,
      name,
      objective,
      status: status || 'PAUSED',
      dailyBudget: daily_budget || null,
      lifetimeBudget: lifetime_budget || null,
    },
  });

  return NextResponse.json({ ok: true, campaign, external_id: externalId });
}
