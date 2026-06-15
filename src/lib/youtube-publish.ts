/**
 * YouTube Data API v3 integration
 *
 * Features:
 * - Upload video (regular or Short)
 * - Add video to playlist
 *
 * Required env:
 * - YOUTUBE_CLIENT_ID
 * - YOUTUBE_CLIENT_SECRET
 *
 * Channel settings in Sheet:
 * - youtube_access_token
 * - youtube_refresh_token
 * - youtube_channel_id
 */

const YT_API_BASE = 'https://www.googleapis.com/youtube/v3';
const YT_UPLOAD_BASE = 'https://www.googleapis.com/upload/youtube/v3';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';

type YouTubeUploadParams = {
  accessToken: string;
  title: string;
  description?: string;
  tags?: string[];
  videoUrl: string;
  privacyStatus?: 'public' | 'private' | 'unlisted';
  categoryId?: string;
  isShort?: boolean;
  playlistId?: string;
  madeForKids?: boolean;
};

type YouTubeResult = {
  ok: boolean;
  videoId?: string;
  videoUrl?: string;
  error?: string;
  details?: any;
};

export async function uploadYouTubeVideo(params: YouTubeUploadParams): Promise<YouTubeResult> {
  const {
    accessToken,
    title,
    description = '',
    tags = [],
    videoUrl,
    privacyStatus = 'public',
    categoryId = '22',
    isShort = false,
    playlistId,
    madeForKids = false,
  } = params;

  try {
    // Download video
    const videoResponse = await fetch(videoUrl);
    if (!videoResponse.ok) {
      return { ok: false, error: `Cannot download video: ${videoResponse.status}` };
    }
    const videoBuffer = await videoResponse.arrayBuffer();
    const videoSize = videoBuffer.byteLength;

    const videoTitle = isShort ? `${title} #Shorts` : title;

    // Step 1: Initiate resumable upload
    const initResponse = await fetch(
      `${YT_UPLOAD_BASE}/videos?uploadType=resumable&part=snippet,status`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8',
          'X-Upload-Content-Type': 'video/*',
          'X-Upload-Content-Length': String(videoSize),
        },
        body: JSON.stringify({
          snippet: {
            title: videoTitle.slice(0, 100),
            description: description.slice(0, 5000),
            tags: tags.slice(0, 30),
            categoryId,
          },
          status: {
            privacyStatus,
            selfDeclaredMadeForKids: madeForKids,
          },
        }),
      }
    );

    if (!initResponse.ok) {
      const errText = await initResponse.text();
      return { ok: false, error: `Init upload failed: ${initResponse.status} ${errText}` };
    }

    const uploadUrl = initResponse.headers.get('Location');
    if (!uploadUrl) {
      return { ok: false, error: 'No upload Location header returned' };
    }

    // Step 2: Upload video data
    const uploadResponse = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': 'video/*',
        'Content-Length': String(videoSize),
      },
      body: videoBuffer,
    });

    if (!uploadResponse.ok) {
      const errText = await uploadResponse.text();
      return { ok: false, error: `Upload failed: ${uploadResponse.status} ${errText}` };
    }

    const uploadData = await uploadResponse.json();
    const videoId = uploadData.id;

    if (!videoId) {
      return { ok: false, error: 'No video ID returned', details: uploadData };
    }

    // Step 3: Add to playlist if specified
    if (playlistId) {
      await addVideoToPlaylist(accessToken, videoId, playlistId).catch((e) => {
        console.error(`[youtube] Failed to add to playlist: ${e}`);
      });
    }

    return {
      ok: true,
      videoId,
      videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function addVideoToPlaylist(
  accessToken: string,
  videoId: string,
  playlistId: string
): Promise<{ ok: boolean; error?: string }> {
  const response = await fetch(`${YT_API_BASE}/playlistItems?part=snippet`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      snippet: {
        playlistId,
        resourceId: {
          kind: 'youtube#video',
          videoId,
        },
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    return { ok: false, error: `Playlist add failed: ${response.status} ${errText}` };
  }

  return { ok: true };
}

export async function listYouTubePlaylists(accessToken: string) {
  const response = await fetch(
    `${YT_API_BASE}/playlists?part=snippet&mine=true&maxResults=50`,
    {
      headers: { 'Authorization': `Bearer ${accessToken}` },
    }
  );
  if (!response.ok) {
    return { ok: false, error: `List playlists failed: ${response.status}` };
  }
  const data = await response.json();
  return {
    ok: true,
    playlists: (data.items || []).map((item: any) => ({
      id: item.id,
      title: item.snippet?.title,
      description: item.snippet?.description,
      itemCount: item.contentDetails?.itemCount,
    })),
  };
}

export async function createYouTubePlaylist(
  accessToken: string,
  title: string,
  description?: string,
  privacyStatus: 'public' | 'private' | 'unlisted' = 'public'
) {
  const response = await fetch(`${YT_API_BASE}/playlists?part=snippet,status`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      snippet: { title, description: description || '' },
      status: { privacyStatus },
    }),
  });
  if (!response.ok) {
    return { ok: false, error: `Create playlist failed: ${response.status}` };
  }
  const data = await response.json();
  return { ok: true, playlistId: data.id, title: data.snippet?.title };
}

export async function refreshYouTubeToken(clientId: string, clientSecret: string, refreshToken: string) {
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  const data = await response.json();
  if (data.access_token) {
    return {
      ok: true,
      access_token: data.access_token,
      expires_in: data.expires_in,
    };
  }
  return { ok: false, error: data.error_description || 'Token refresh failed' };
}

export function getYouTubeOAuthUrl(clientId: string, redirectUri: string, state?: string) {
  const scope = [
    'https://www.googleapis.com/auth/youtube.upload',
    'https://www.googleapis.com/auth/youtube',
    'https://www.googleapis.com/auth/youtube.force-ssl',
  ].join(' ');
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope,
    access_type: 'offline',
    prompt: 'consent',
    state: state || 'youtube_auth',
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

export async function exchangeYouTubeCode(clientId: string, clientSecret: string, code: string, redirectUri: string) {
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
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
      expires_in: data.expires_in,
    };
  }
  return { ok: false, error: data.error_description || 'OAuth exchange failed', details: data };
}
