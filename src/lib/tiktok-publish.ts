/**
 * TikTok Content Posting API integration
 *
 * Flow:
 * 1. User authorizes via OAuth2 → get access_token + open_id
 * 2. Init video upload → get upload_url
 * 3. Upload video file to upload_url
 * 4. Create post with video + caption
 *
 * Required env:
 * - TIKTOK_CLIENT_KEY
 * - TIKTOK_CLIENT_SECRET
 *
 * Channel settings in Sheet:
 * - tiktok_access_token
 * - tiktok_open_id
 * - tiktok_refresh_token
 */

const TIKTOK_API_BASE = 'https://open.tiktokapis.com/v2';

type TikTokPublishParams = {
  accessToken: string;
  caption: string;
  videoUrl: string;
  privacyLevel?: 'PUBLIC_TO_EVERYONE' | 'MUTUAL_FOLLOW_FRIENDS' | 'FOLLOWER_OF_CREATOR' | 'SELF_ONLY';
  disableDuet?: boolean;
  disableStitch?: boolean;
  disableComment?: boolean;
  videoCoverTimestampMs?: number;
};

type TikTokResult = {
  ok: boolean;
  publish_id?: string;
  error?: string;
  details?: any;
};

export async function initTikTokDirectPost(params: TikTokPublishParams): Promise<TikTokResult> {
  const {
    accessToken,
    caption,
    videoUrl,
    privacyLevel = 'PUBLIC_TO_EVERYONE',
    disableDuet = false,
    disableStitch = false,
    disableComment = false,
  } = params;

  try {
    // Step 1: Download video to get size
    const videoResponse = await fetch(videoUrl);
    if (!videoResponse.ok) {
      return { ok: false, error: `Cannot download video: ${videoResponse.status}` };
    }
    const videoBuffer = await videoResponse.arrayBuffer();
    const videoSize = videoBuffer.byteLength;

    if (videoSize > 4 * 1024 * 1024 * 1024) {
      return { ok: false, error: 'Video exceeds 4GB limit' };
    }

    // Step 2: Init upload
    const initResponse = await fetch(`${TIKTOK_API_BASE}/post/publish/video/init/`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: JSON.stringify({
        post_info: {
          title: caption.slice(0, 2200),
          privacy_level: privacyLevel,
          disable_duet: disableDuet,
          disable_stitch: disableStitch,
          disable_comment: disableComment,
        },
        source_info: {
          source: 'FILE_UPLOAD',
          video_size: videoSize,
          chunk_size: videoSize,
          total_chunk_count: 1,
        },
      }),
    });

    const initData = await initResponse.json();
    if (initData.error?.code !== 'ok' && initData.error?.code) {
      return {
        ok: false,
        error: `TikTok init failed: ${initData.error?.message || initData.error?.code}`,
        details: initData,
      };
    }

    const uploadUrl = initData.data?.upload_url;
    const publishId = initData.data?.publish_id;

    if (!uploadUrl) {
      return { ok: false, error: 'No upload_url returned', details: initData };
    }

    // Step 3: Upload video
    const uploadResponse = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Range': `bytes 0-${videoSize - 1}/${videoSize}`,
      },
      body: videoBuffer,
    });

    if (!uploadResponse.ok) {
      return {
        ok: false,
        error: `Upload failed: ${uploadResponse.status}`,
        details: await uploadResponse.text().catch(() => ''),
      };
    }

    return {
      ok: true,
      publish_id: publishId,
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function checkTikTokPublishStatus(accessToken: string, publishId: string) {
  const response = await fetch(`${TIKTOK_API_BASE}/post/publish/status/fetch/`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ publish_id: publishId }),
  });
  return response.json();
}

export async function refreshTikTokToken(clientKey: string, clientSecret: string, refreshToken: string) {
  const response = await fetch(`${TIKTOK_API_BASE}/oauth/token/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_key: clientKey,
      client_secret: clientSecret,
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    }),
  });
  const data = await response.json();
  if (data.access_token) {
    return {
      ok: true,
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_in: data.expires_in,
      open_id: data.open_id,
    };
  }
  return { ok: false, error: data.error_description || data.error || 'Token refresh failed' };
}

export function getTikTokOAuthUrl(clientKey: string, redirectUri: string, state?: string) {
  const scope = 'user.info.basic,video.publish,video.upload';
  const params = new URLSearchParams({
    client_key: clientKey,
    response_type: 'code',
    scope,
    redirect_uri: redirectUri,
    state: state || 'tiktok_auth',
  });
  return `https://www.tiktok.com/v2/auth/authorize/?${params}`;
}

export async function exchangeTikTokCode(clientKey: string, clientSecret: string, code: string, redirectUri: string) {
  const response = await fetch(`${TIKTOK_API_BASE}/oauth/token/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_key: clientKey,
      client_secret: clientSecret,
      code,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
    }),
  });
  const data = await response.json();
  if (data.access_token) {
    return {
      ok: true,
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      open_id: data.open_id,
      expires_in: data.expires_in,
    };
  }
  return { ok: false, error: data.error_description || 'OAuth exchange failed', details: data };
}
