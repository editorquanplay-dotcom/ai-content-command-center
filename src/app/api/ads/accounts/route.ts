import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/http';
import { discoverAdAccounts } from '@/lib/facebook-ads';

export async function GET() {
  const { session, response } = await requireSession();
  if (response) return response;
  const accounts = await prisma.adAccount.findMany({ orderBy: { createdAt: 'desc' } });
  return NextResponse.json({ ok: true, accounts });
}

export async function POST(req: Request) {
  const { session, response } = await requireSession();
  if (response) return response;

  const body = await req.json();
  const { access_token, workspace_id } = body;
  if (!access_token) return NextResponse.json({ ok: false, error: 'access_token required' }, { status: 400 });

  const discovered = await discoverAdAccounts(access_token);
  if (!discovered.ok) return NextResponse.json({ ok: false, error: discovered.error }, { status: 400 });
  if (!discovered.data?.length) return NextResponse.json({ ok: false, error: 'No ad accounts found for this token' }, { status: 404 });

  const results = [];
  for (const acc of discovered.data) {
    const existing = await prisma.adAccount.findFirst({ where: { accountId: acc.account_id } });
    if (existing) {
      results.push({ ...existing, action: 'exists' });
      continue;
    }
    const created = await prisma.adAccount.create({
      data: {
        workspaceId: workspace_id || 'default',
        accountId: acc.account_id,
        name: acc.name || `Ad Account ${acc.account_id}`,
        currency: acc.currency || 'VND',
        timezone: acc.timezone_name || 'Asia/Ho_Chi_Minh',
        accessToken: access_token,
      },
    });
    results.push({ ...created, action: 'created' });
  }

  return NextResponse.json({ ok: true, accounts: results });
}
