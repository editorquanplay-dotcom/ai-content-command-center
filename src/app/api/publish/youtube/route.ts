import { NextResponse } from 'next/server';
import { uploadYouTubeVideo, refreshYouTubeToken, addVideoToPlaylist } from '@/lib/youtube-publish';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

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
    const {
      access_token, refresh_token,
      title, description, tags,
      video_url, privacy_status,
      is_short, playlist_id, category_id,
    } = body;

    let token = access_token;

    if (!token && refresh_token) {
      const clientId = process.env.YOUTUBE_CLIENT_ID || '';
      const clientSecret = process.env.YOUTUBE_CLIENT_SECRET || '';
      if (clientId && clientSecret) {
        const refreshResult = await refreshYouTubeToken(clientId, clientSecret, refresh_token);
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

    const result = await uploadYouTubeVideo({
      accessToken: token,
      title: title || 'Untitled',
      description: description || '',
      tags: tags ? (Array.isArray(tags) ? tags : String(tags).split(',').map((t: string) => t.trim())) : [],
      videoUrl: video_url,
      privacyStatus: privacy_status || 'public',
      isShort: is_short || false,
      playlistId: playlist_id || undefined,
      categoryId: category_id || '22',
    });

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : String(error) }, { status: 500 });
  }
}
