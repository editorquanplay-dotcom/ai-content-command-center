import { NextResponse } from 'next/server';
import { initTikTokDirectPost, refreshTikTokToken, checkTikTokPublishStatus } from '@/lib/tiktok-publish';

export const dynamic = 'force-dynamic';

function isAuthorized(req: Request) {
  const secret = process.env.N8N_WEBHOOK_SECRET || '';
  if (!secret) return true;
  const appSecret = req.headers.get('x-app-secret') || req.headers.get('x-n8n-secret') || '';
  if (appSecret === secret) return true;
  const authHeader = req.headers.get('authorization') || '';
  if (authHeader === `Bearer ${secret}`) return true;
  return false;
}

export async function POST(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { access_token, refresh_token, caption, video_url, privacy_level } = body;

    let token = access_token;

    if (!token && refresh_token) {
      const clientKey = process.env.TIKTOK_CLIENT_KEY || '';
      const clientSecret = process.env.TIKTOK_CLIENT_SECRET || '';
      if (clientKey && clientSecret) {
        const refreshResult = await refreshTikTokToken(clientKey, clientSecret, refresh_token);
        if (refreshResult.ok) token = refreshResult.access_token;
        else return NextResponse.json({ ok: false, error: `Token refresh failed: ${refreshResult.error}` });
      }
    }

    if (!token) {
      return NextResponse.json({ ok: false, error: 'No access_token or refresh_token provided' });
    }
    if (!video_url) {
      return NextResponse.json({ ok: false, error: 'video_url is required' });
    }

    const result = await initTikTokDirectPost({
      accessToken: token,
      caption: caption || '',
      videoUrl: video_url,
      privacyLevel: privacy_level || 'PUBLIC_TO_EVERYONE',
    });

    if (result.ok && result.publish_id) {
      await new Promise(r => setTimeout(r, 5000));
      const status = await checkTikTokPublishStatus(token, result.publish_id).catch(() => null);
      return NextResponse.json({ ...result, publish_status: status });
    }

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : String(error) }, { status: 500 });
  }
}
