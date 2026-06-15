const FB_GRAPH_API = 'https://graph.facebook.com/v21.0';

type PublishParams = {
  pageId: string;
  accessToken: string;
  message: string;
  mediaUrl?: string;
  mediaType?: string;
  link?: string;
};

type PublishResult = {
  ok: boolean;
  id?: string;
  post_id?: string;
  published_url?: string;
  permalink_url?: string;
  error?: string;
};

export async function publishToFacebookPage(params: PublishParams): Promise<PublishResult> {
  const { pageId, accessToken, message, mediaUrl, mediaType, link } = params;

  try {
    if (mediaType === 'image' && mediaUrl) {
      return publishPhoto(pageId, accessToken, message, mediaUrl);
    }

    if (mediaType === 'video' && mediaUrl) {
      return publishVideo(pageId, accessToken, message, mediaUrl);
    }

    return publishTextOrLink(pageId, accessToken, message, link);
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

async function publishTextOrLink(pageId: string, token: string, message: string, link?: string): Promise<PublishResult> {
  const body: Record<string, string> = { message, access_token: token };
  if (link) body.link = link;

  const res = await fetch(`${FB_GRAPH_API}/${pageId}/feed`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, error: data?.error?.message || `Facebook API ${res.status}` };
  }

  const postId = data.id || '';
  return {
    ok: true,
    id: postId,
    post_id: postId,
    published_url: `https://www.facebook.com/${postId.replace('_', '/posts/')}`,
    permalink_url: `https://www.facebook.com/${postId.replace('_', '/posts/')}`,
  };
}

async function publishPhoto(pageId: string, token: string, message: string, imageUrl: string): Promise<PublishResult> {
  const body = { message, url: imageUrl, access_token: token };

  const res = await fetch(`${FB_GRAPH_API}/${pageId}/photos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, error: data?.error?.message || `Facebook Photo API ${res.status}` };
  }

  const postId = data.post_id || data.id || '';
  return {
    ok: true,
    id: postId,
    post_id: postId,
    published_url: `https://www.facebook.com/${pageId}/posts/${postId}`,
    permalink_url: `https://www.facebook.com/${pageId}/posts/${postId}`,
  };
}

async function publishVideo(pageId: string, token: string, message: string, videoUrl: string): Promise<PublishResult> {
  const body = { description: message, file_url: videoUrl, access_token: token };

  const res = await fetch(`${FB_GRAPH_API}/${pageId}/videos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, error: data?.error?.message || `Facebook Video API ${res.status}` };
  }

  return {
    ok: true,
    id: data.id || '',
    post_id: data.id || '',
    published_url: `https://www.facebook.com/${pageId}/videos/${data.id || ''}`,
    permalink_url: `https://www.facebook.com/${pageId}/videos/${data.id || ''}`,
  };
}
