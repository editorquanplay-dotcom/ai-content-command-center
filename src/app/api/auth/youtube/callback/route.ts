import { NextResponse } from 'next/server';
import { exchangeYouTubeCode } from '@/lib/youtube-publish';

export const dynamic = 'force-dynamic';

function getPublicOrigin(req: Request): string {
  if (process.env.APP_PUBLIC_URL) return process.env.APP_PUBLIC_URL.replace(/\/$/, '');
  const url = new URL(req.url);
  const forwardedHost = req.headers.get('x-forwarded-host');
  const forwardedProto = req.headers.get('x-forwarded-proto') || 'http';
  if (forwardedHost) return `${forwardedProto}://${forwardedHost}`;
  return url.origin;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const error = url.searchParams.get('error');

  if (error) {
    return NextResponse.json({ ok: false, error: `YouTube auth error: ${error}` });
  }
  if (!code) {
    return NextResponse.json({ ok: false, error: 'Missing code parameter' });
  }

  const clientId = process.env.YOUTUBE_CLIENT_ID || '';
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET || '';
  if (!clientId || !clientSecret) {
    return NextResponse.json({ ok: false, error: 'YOUTUBE_CLIENT_ID or YOUTUBE_CLIENT_SECRET not configured' });
  }

  const origin = getPublicOrigin(req);
  const redirectUri = `${origin}/api/auth/youtube/callback`;
  const result = await exchangeYouTubeCode(clientId, clientSecret, code, redirectUri);

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error, details: result.details });
  }

  // Auto-save tokens to channel settings via webhook
  const webhookUrl = process.env.N8N_CHANNEL_UPSERT_WEBHOOK_URL;
  const webhookSecret = process.env.N8N_WEBHOOK_SECRET || '';
  if (webhookUrl && result.refresh_token) {
    try {
      await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-app-secret': webhookSecret,
        },
        body: JSON.stringify({
          action: 'upsert_channel_field',
          channel_name: url.searchParams.get('channel') || '',
          fields: {
            yt_refresh_token: result.refresh_token,
            access_token: result.access_token,
          },
        }),
      });
    } catch {}
  }

  return NextResponse.json({
    ok: true,
    message: 'YouTube OAuth successful! Tokens saved.',
    access_token: result.access_token,
    refresh_token: result.refresh_token,
    expires_in: result.expires_in,
  });
}
