const FB_API = 'https://graph.facebook.com/v21.0';

type FbResult<T = Record<string, unknown>> = { ok: boolean; data?: T; error?: string };

async function fbGet<T = any>(path: string, token: string, params: Record<string, string> = {}): Promise<FbResult<T>> {
  const qs = new URLSearchParams({ access_token: token, ...params }).toString();
  const res = await fetch(`${FB_API}${path}?${qs}`);
  const json = await res.json();
  if (json.error) return { ok: false, error: json.error.message || JSON.stringify(json.error) };
  return { ok: true, data: json };
}

async function fbPost<T = any>(path: string, token: string, body: Record<string, unknown>): Promise<FbResult<T>> {
  const res = await fetch(`${FB_API}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ access_token: token, ...body }),
  });
  const json = await res.json();
  if (json.error) return { ok: false, error: json.error.message || JSON.stringify(json.error) };
  return { ok: true, data: json };
}

// ── Ad Account Discovery ──

export type AdAccountInfo = {
  id: string;
  account_id: string;
  name: string;
  currency: string;
  timezone_name: string;
  account_status: number;
};

export async function discoverAdAccounts(token: string): Promise<FbResult<AdAccountInfo[]>> {
  // Try User token path first
  const userResult = await fbGet<{ data: AdAccountInfo[] }>('/me/adaccounts', token, {
    fields: 'id,account_id,name,currency,timezone_name,account_status',
  });
  if (userResult.ok && userResult.data?.data?.length) {
    return { ok: true, data: userResult.data.data };
  }

  // If User token fails, try Page token path: get page's business, then BM ad accounts
  const meResult = await fbGet<{ id: string; business?: { id: string } }>('/me', token, {
    fields: 'id,business',
  });
  if (meResult.ok && meResult.data?.business?.id) {
    const bmId = meResult.data.business.id;
    const accounts: AdAccountInfo[] = [];

    const owned = await fbGet<{ data: AdAccountInfo[] }>(`/${bmId}/owned_ad_accounts`, token, {
      fields: 'id,account_id,name,currency,timezone_name,account_status',
    });
    if (owned.ok && owned.data?.data) accounts.push(...owned.data.data);

    const client = await fbGet<{ data: AdAccountInfo[] }>(`/${bmId}/client_ad_accounts`, token, {
      fields: 'id,account_id,name,currency,timezone_name,account_status',
    });
    if (client.ok && client.data?.data) accounts.push(...client.data.data);

    if (accounts.length > 0) return { ok: true, data: accounts };
  }

  return { ok: false, error: userResult.error || 'No ad accounts found. Use a User token or System User token with ads_management permission.' };
}

// ── Campaign CRUD ──

export type CampaignParams = {
  name: string;
  objective: string;
  status?: string;
  daily_budget?: number;
  lifetime_budget?: number;
  special_ad_categories?: string[];
};

export async function createCampaign(accountId: string, token: string, params: CampaignParams) {
  return fbPost(`/act_${accountId}/campaigns`, token, {
    name: params.name,
    objective: params.objective,
    status: params.status || 'PAUSED',
    daily_budget: params.daily_budget ? Math.round(params.daily_budget * 100) : undefined,
    lifetime_budget: params.lifetime_budget ? Math.round(params.lifetime_budget * 100) : undefined,
    special_ad_categories: params.special_ad_categories || ['NONE'],
  });
}

export async function getCampaigns(accountId: string, token: string) {
  return fbGet(`/act_${accountId}/campaigns`, token, {
    fields: 'id,name,objective,status,daily_budget,lifetime_budget,start_time,stop_time,created_time,updated_time',
    limit: '100',
  });
}

export async function updateCampaign(campaignId: string, token: string, updates: Partial<CampaignParams>) {
  return fbPost(`/${campaignId}`, token, updates);
}

// ── Ad Set CRUD ──

export type AdSetParams = {
  name: string;
  campaign_id: string;
  status?: string;
  daily_budget?: number;
  optimization_goal?: string;
  billing_event?: string;
  bid_strategy?: string;
  targeting?: {
    age_min?: number;
    age_max?: number;
    genders?: number[];
    geo_locations?: { countries?: string[]; cities?: { key: string }[] };
    interests?: { id: string; name: string }[];
    flexible_spec?: unknown[];
  };
  start_time?: string;
  end_time?: string;
};

export async function createAdSet(accountId: string, token: string, params: AdSetParams) {
  return fbPost(`/act_${accountId}/adsets`, token, {
    name: params.name,
    campaign_id: params.campaign_id,
    status: params.status || 'PAUSED',
    daily_budget: params.daily_budget ? Math.round(params.daily_budget * 100) : undefined,
    optimization_goal: params.optimization_goal || 'LINK_CLICKS',
    billing_event: params.billing_event || 'IMPRESSIONS',
    bid_strategy: params.bid_strategy || 'LOWEST_COST_WITHOUT_CAP',
    targeting: params.targeting || { geo_locations: { countries: ['VN'] }, age_min: 18, age_max: 65 },
    start_time: params.start_time,
    end_time: params.end_time,
  });
}

export async function getAdSets(campaignId: string, token: string) {
  return fbGet(`/${campaignId}/adsets`, token, {
    fields: 'id,name,status,daily_budget,targeting,optimization_goal,bid_strategy,start_time,end_time',
    limit: '100',
  });
}

// ── Ad Creative + Ad CRUD ──

export type AdCreativeParams = {
  name: string;
  page_id: string;
  message?: string;
  headline?: string;
  description?: string;
  link_url?: string;
  image_url?: string;
  video_id?: string;
  call_to_action_type?: string;
};

export async function createAdCreative(accountId: string, token: string, params: AdCreativeParams) {
  const linkData: Record<string, unknown> = {
    link: params.link_url || `https://www.facebook.com/${params.page_id}`,
    message: params.message || '',
  };
  if (params.image_url) linkData.image_hash = params.image_url;
  if (params.headline) linkData.name = params.headline;
  if (params.description) linkData.description = params.description;
  if (params.call_to_action_type) {
    linkData.call_to_action = { type: params.call_to_action_type };
  }

  return fbPost(`/act_${accountId}/adcreatives`, token, {
    name: params.name,
    object_story_spec: {
      page_id: params.page_id,
      link_data: linkData,
    },
  });
}

export type AdParams = {
  name: string;
  adset_id: string;
  creative_id: string;
  status?: string;
};

export async function createAd(accountId: string, token: string, params: AdParams) {
  return fbPost(`/act_${accountId}/ads`, token, {
    name: params.name,
    adset_id: params.adset_id,
    creative: { creative_id: params.creative_id },
    status: params.status || 'PAUSED',
  });
}

export async function getAds(adsetId: string, token: string) {
  return fbGet(`/${adsetId}/ads`, token, {
    fields: 'id,name,status,creative{id,name,object_story_spec},created_time',
    limit: '100',
  });
}

// ── Insights ──

export type InsightParams = {
  date_preset?: string;
  time_range?: { since: string; until: string };
  level?: string;
  fields?: string;
};

const DEFAULT_INSIGHT_FIELDS = 'campaign_name,campaign_id,adset_name,adset_id,ad_name,ad_id,spend,impressions,clicks,ctr,cpc,actions,cost_per_action_type,reach,frequency';

export async function getInsights(objectId: string, token: string, params: InsightParams = {}) {
  const queryParams: Record<string, string> = {
    fields: params.fields || DEFAULT_INSIGHT_FIELDS,
    level: params.level || 'campaign',
  };
  if (params.date_preset) queryParams.date_preset = params.date_preset;
  if (params.time_range) queryParams.time_range = JSON.stringify(params.time_range);
  if (!params.date_preset && !params.time_range) queryParams.date_preset = 'last_7d';

  return fbGet(`/${objectId}/insights`, token, queryParams);
}

export async function getAccountInsights(accountId: string, token: string, params: InsightParams = {}) {
  return getInsights(`act_${accountId}`, token, { ...params, level: params.level || 'campaign' });
}

// ── Image Upload for Ad Creative ──

export async function uploadAdImage(accountId: string, token: string, imageUrl: string) {
  const imgRes = await fetch(imageUrl);
  if (!imgRes.ok) return { ok: false, error: `Failed to download image: ${imgRes.status}` } as FbResult;

  const blob = await imgRes.blob();
  const form = new FormData();
  form.append('access_token', token);
  form.append('filename', new File([blob], 'ad-image.jpg', { type: 'image/jpeg' }));

  const res = await fetch(`${FB_API}/act_${accountId}/adimages`, { method: 'POST', body: form });
  const json = await res.json();
  if (json.error) return { ok: false, error: json.error.message } as FbResult;

  const images = json.images || {};
  const firstKey = Object.keys(images)[0];
  return { ok: true, data: { hash: images[firstKey]?.hash } } as FbResult<{ hash: string }>;
}

// ── Interest Search (for targeting) ──

export async function searchInterests(token: string, query: string) {
  return fbGet('/search', token, { type: 'adinterest', q: query });
}
