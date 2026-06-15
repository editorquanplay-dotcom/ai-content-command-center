const FB_API = 'https://graph.facebook.com/v21.0';

type MsgResult<T = unknown> = { ok: boolean; data?: T; error?: string };

async function fbGet<T = any>(path: string, token: string, params: Record<string, string> = {}): Promise<MsgResult<T>> {
  const qs = new URLSearchParams({ access_token: token, ...params }).toString();
  const res = await fetch(`${FB_API}${path}?${qs}`);
  const json = await res.json();
  if (json.error) return { ok: false, error: json.error.message };
  return { ok: true, data: json };
}

export type Conversation = {
  id: string;
  participants: { data: { id: string; name: string; email?: string }[] };
  updated_time: string;
  message_count?: number;
};

export type Message = {
  id: string;
  message: string;
  from: { id: string; name: string };
  created_time: string;
  attachments?: { data: { mime_type: string; name: string; size: number }[] };
};

export async function getConversations(pageId: string, token: string, limit = 25) {
  return fbGet<{ data: Conversation[]; paging?: { next?: string } }>(
    `/${pageId}/conversations`,
    token,
    { fields: 'participants,updated_time,message_count', limit: String(limit) },
  );
}

export async function getMessages(conversationId: string, token: string, limit = 20) {
  return fbGet<{ data: Message[] }>(
    `/${conversationId}/messages`,
    token,
    { fields: 'message,from,created_time,attachments', limit: String(limit) },
  );
}

export async function sendMessage(pageId: string, recipientId: string, message: string, token: string) {
  const res = await fetch(`${FB_API}/${pageId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      access_token: token,
      recipient: { id: recipientId },
      message: { text: message },
      messaging_type: 'RESPONSE',
    }),
  });
  const json = await res.json();
  if (json.error) return { ok: false, error: json.error.message } as MsgResult;
  return { ok: true, data: json } as MsgResult;
}

export async function getPageSubscribedApps(pageId: string, token: string) {
  return fbGet(`/${pageId}/subscribed_apps`, token);
}

export async function subscribePageToMessaging(pageId: string, token: string) {
  const res = await fetch(`${FB_API}/${pageId}/subscribed_apps`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      access_token: token,
      subscribed_fields: ['messages', 'messaging_postbacks', 'message_reads'],
    }),
  });
  const json = await res.json();
  if (json.error) return { ok: false, error: json.error.message } as MsgResult;
  return { ok: true, data: json } as MsgResult;
}

export function parseWebhookMessage(body: any): {
  pageId: string;
  senderId: string;
  senderName?: string;
  message: string;
  timestamp: number;
  attachments?: unknown[];
} | null {
  const entry = body?.entry?.[0];
  if (!entry) return null;
  const messaging = entry.messaging?.[0];
  if (!messaging?.message) return null;

  return {
    pageId: entry.id,
    senderId: messaging.sender.id,
    message: messaging.message.text || '',
    timestamp: messaging.timestamp,
    attachments: messaging.message.attachments,
  };
}
