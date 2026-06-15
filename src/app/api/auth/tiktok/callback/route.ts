import { NextResponse } from 'next/server';
import { exchangeTikTokCode } from '@/lib/tiktok-publish';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const error = url.searchParams.get('error');

  if (error) {
    return NextResponse.json({ ok: false, error: `TikTok auth error: ${error}` });
  }
  if (!code) {
    return NextResponse.json({ ok: false, error: 'Missing code parameter' });
  }

  const clientKey = process.env.TIKTOK_CLIENT_KEY || '';
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET || '';
  if (!clientKey || !clientSecret) {
    return NextResponse.json({ ok: false, error: 'TIKTOK_CLIENT_KEY or TIKTOK_CLIENT_SECRET not configured' });
  }

  const redirectUri = `${url.origin}/api/auth/tiktok/callback`;
  const result = await exchangeTikTokCode(clientKey, clientSecret, code, redirectUri);

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error, details: result.details });
  }

  return NextResponse.json({
    ok: true,
    message: 'TikTok OAuth successful. Save these tokens to your channel settings sheet.',
    access_token: result.access_token,
    refresh_token: result.refresh_token,
    open_id: result.open_id,
    expires_in: result.expires_in,
  });
}
