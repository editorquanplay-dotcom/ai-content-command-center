import { NextResponse } from 'next/server';
import { parseWebhookMessage } from '@/lib/facebook-messenger';
import { handleIncomingMessage } from '@/lib/messenger-ai-bot';
import { syncCustomersToSheet } from '@/lib/crm-sheet-sync';
import { getPageTokenMap } from '@/lib/page-token-map';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  if (mode === 'subscribe' && token === process.env.MESSENGER_VERIFY_TOKEN) {
    return new Response(challenge, { status: 200 });
  }
  return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
}

export async function POST(req: Request) {
  const body = await req.json();

  // Handle multiple entries (Facebook batches)
  const entries = body?.entry || [];
  const results: { pageId: string; ok: boolean }[] = [];

  const tokenMap = await getPageTokenMap();

  for (const entry of entries) {
    const messagings = entry.messaging || [];
    for (const messaging of messagings) {
      if (!messaging?.message) continue;

      const pageId = entry.id;
      const senderId = messaging.sender?.id;
      if (!senderId || senderId === pageId) continue;

      const pageToken = tokenMap[pageId] || process.env.FB_PAGE_TOKEN || '';
      if (!pageToken) {
        results.push({ pageId, ok: false });
        continue;
      }

      const pageName = tokenMap[`${pageId}_name`] || pageId;

      try {
        await handleIncomingMessage({
          pageId,
          pageName,
          senderId,
          senderName: messaging.sender?.name,
          message: messaging.message.text || '',
          pageToken,
        });
        results.push({ pageId, ok: true });
      } catch (e) {
        console.error('[webhook] handleIncomingMessage error:', e);
        results.push({ pageId, ok: false });
      }
    }
  }

  syncCustomersToSheet().catch(() => {});

  return NextResponse.json({ ok: true, processed: results.length });
}
