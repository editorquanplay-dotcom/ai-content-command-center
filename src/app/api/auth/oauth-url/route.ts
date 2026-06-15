import { NextResponse } from 'next/server';
import { getTikTokOAuthUrl } from '@/lib/tiktok-publish';
import { getYouTubeOAuthUrl } from '@/lib/youtube-publish';

export const dynamic = 'force-dynamic';

function getPublicOrigin(req: Request): string {
  const url = new URL(req.url);
  if (process.env.APP_PUBLIC_URL) return process.env.APP_PUBLIC_URL.replace(/\/$/, '');
  const forwardedHost = req.headers.get('x-forwarded-host');
  const forwardedProto = req.headers.get('x-forwarded-proto') || 'http';
  if (forwardedHost) return `${forwardedProto}://${forwardedHost}`;
  return url.origin;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const platform = url.searchParams.get('platform');
  const origin = getPublicOrigin(req);

  if (platform === 'tiktok') {
    const clientKey = process.env.TIKTOK_CLIENT_KEY || '';
    if (!clientKey) {
      return NextResponse.json({ ok: false, error: 'TIKTOK_CLIENT_KEY not configured' });
    }
    const redirectUri = `${origin}/api/auth/tiktok/callback`;
    return NextResponse.json({ ok: true, url: getTikTokOAuthUrl(clientKey, redirectUri) });
  }

  if (platform === 'youtube') {
    const clientId = process.env.YOUTUBE_CLIENT_ID || '';
    if (!clientId) {
      return NextResponse.json({ ok: false, error: 'YOUTUBE_CLIENT_ID not configured' });
    }
    const redirectUri = `${origin}/api/auth/youtube/callback`;
    return NextResponse.json({ ok: true, url: getYouTubeOAuthUrl(clientId, redirectUri) });
  }

  return NextResponse.json({ ok: false, error: 'Invalid platform. Use ?platform=tiktok or ?platform=youtube' });
}
