import { NextResponse } from 'next/server';
import { getDuePublishItems } from '@/lib/publish-automation';

export const dynamic = 'force-dynamic';

function isAuthorized(req: Request) {
  const secret = process.env.N8N_WEBHOOK_SECRET || '';
  if (!secret) return true;
  return req.headers.get('x-app-secret') === secret || req.headers.get('x-n8n-secret') === secret;
}

export async function GET(req: Request) {
  if (!isAuthorized(req)) return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });

  const url = new URL(req.url);
  const limit = Math.max(1, Math.min(50, Number(url.searchParams.get('limit') || 20)));

  try {
    const data = await getDuePublishItems(limit);
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    }, { status: 500 });
  }
}
