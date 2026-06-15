const FB_API = 'https://graph.facebook.com/v21.0';

type Result<T = unknown> = { ok: boolean; data?: T; error?: string };

async function fbGet<T = any>(path: string, token: string, params: Record<string, string> = {}): Promise<Result<T>> {
  const qs = new URLSearchParams({ access_token: token, ...params }).toString();
  const res = await fetch(`${FB_API}${path}?${qs}`);
  const json = await res.json();
  if (json.error) return { ok: false, error: json.error.message };
  return { ok: true, data: json };
}

export async function getPageInfo(pageId: string, token: string) {
  return fbGet(`/${pageId}`, token, {
    fields: 'id,name,fan_count,followers_count,category,about,picture',
  });
}

export async function getPageInsights(pageId: string, token: string, period = 'day', since?: string, until?: string) {
  const metrics = [
    'page_impressions_unique',
    'page_post_engagements',
    'page_views_total',
    'page_actions_post_reactions_total',
    'page_follows',
  ].join(',');

  const params: Record<string, string> = { metric: metrics, period };
  if (since) params.since = since;
  if (until) params.until = until;

  return fbGet(`/${pageId}/insights`, token, params);
}

export async function getPagePosts(pageId: string, token: string, limit = 25) {
  return fbGet(`/${pageId}/posts`, token, {
    fields: 'id,message,created_time,permalink_url',
    limit: String(limit),
  });
}

export async function getPostInsights(postId: string, token: string) {
  return fbGet(`/${postId}/insights`, token, {
    metric: 'post_impressions,post_impressions_unique,post_engaged_users,post_clicks,post_reactions_by_type_total',
  });
}

export async function getPageConversations(pageId: string, token: string) {
  return fbGet(`/${pageId}/conversations`, token, {
    fields: 'participants,updated_time,message_count',
    limit: '50',
  });
}

export type ParsedPageInsight = {
  date: string;
  followers: number;
  followersNew: number;
  reach: number;
  impressions: number;
  engagement: number;
  views: number;
  reactions: number;
};

export function parseInsightsResponse(data: any): ParsedPageInsight[] {
  if (!data?.data) return [];

  const dateMap = new Map<string, Partial<ParsedPageInsight>>();

  for (const metric of data.data) {
    const name = metric.name;
    for (const val of metric.values || []) {
      const date = val.end_time?.split('T')[0];
      if (!date) continue;

      if (!dateMap.has(date)) dateMap.set(date, { date });
      const entry = dateMap.get(date)!;

      switch (name) {
        case 'page_impressions_unique':
          entry.reach = val.value || 0;
          entry.impressions = val.value || 0;
          break;
        case 'page_post_engagements': entry.engagement = val.value || 0; break;
        case 'page_views_total': entry.views = val.value || 0; break;
        case 'page_follows': entry.followers = val.value || 0; break;
        case 'page_actions_post_reactions_total':
          if (typeof val.value === 'object') {
            entry.reactions = Object.values(val.value as Record<string, number>).reduce((a, b) => a + b, 0);
          } else {
            entry.reactions = val.value || 0;
          }
          break;
      }
    }
  }

  return Array.from(dateMap.values()).map((e) => ({
    date: e.date || '',
    followers: e.followers || 0,
    followersNew: e.followersNew || 0,
    reach: e.reach || 0,
    impressions: e.impressions || 0,
    engagement: e.engagement || 0,
    views: e.views || 0,
    reactions: e.reactions || 0,
  }));
}

export type ParsedPostInsight = {
  postId: string;
  message: string;
  type: string;
  publishedAt: string;
  permalink: string;
  picture?: string;
  reach: number;
  impressions: number;
  engagement: number;
  clicks: number;
  comments: number;
  shares: number;
  reactions: number;
};

export function parsePostsResponse(postsData: any): ParsedPostInsight[] {
  if (!postsData?.data) return [];

  return postsData.data.map((post: any) => ({
    postId: post.id,
    message: post.message || '',
    type: 'status',
    publishedAt: post.created_time || '',
    permalink: post.permalink_url || '',
    picture: post.full_picture,
    reach: 0,
    impressions: 0,
    engagement: 0,
    clicks: 0,
    comments: 0,
    shares: 0,
    reactions: 0,
  }));
}
