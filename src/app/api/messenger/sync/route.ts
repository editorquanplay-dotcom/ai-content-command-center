import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/http';
import { getConversations, getMessages } from '@/lib/facebook-messenger';
import { getChannelSettingsFromSheet } from '@/lib/channel-settings';

async function syncPage(pageId: string, pageToken: string, pageName: string, limit: number) {
  const convResult = await getConversations(pageId, pageToken, limit);
  if (!convResult.ok) return { synced: 0, error: convResult.error };

  const conversations = convResult.data?.data || [];
  let synced = 0;

  for (const conv of conversations) {
    const participant = conv.participants?.data?.find((p: { id: string }) => p.id !== pageId);
    if (!participant) continue;

    const existing = await prisma.messengerConversation.findFirst({
      where: { pageId, participantId: participant.id },
    });

    const msgResult = await getMessages(conv.id, pageToken, 10);
    const latestMsg = msgResult.data?.data?.[0];
    const unread = conv.message_count || 0;

    if (existing) {
      await prisma.messengerConversation.update({
        where: { id: existing.id },
        data: {
          participantName: participant.name || existing.participantName,
          pageName: pageName || existing.pageName,
          lastMessage: latestMsg?.message || existing.lastMessage,
          lastMessageAt: latestMsg ? new Date(latestMsg.created_time) : existing.lastMessageAt,
          unreadCount: unread,
        },
      });

      // Sync new messages
      if (msgResult.ok && msgResult.data?.data) {
        const existingMsgIds = new Set(
          (await prisma.messengerMessage.findMany({
            where: { conversationId: existing.id },
            select: { createdAt: true, senderId: true },
            orderBy: { createdAt: 'desc' },
            take: 20,
          })).map((m) => `${m.senderId}_${m.createdAt.getTime()}`)
        );

        for (const msg of msgResult.data.data.reverse()) {
          const key = `${msg.from.id}_${new Date(msg.created_time).getTime()}`;
          if (existingMsgIds.has(key)) continue;
          await prisma.messengerMessage.create({
            data: {
              conversationId: existing.id,
              senderId: msg.from.id,
              senderName: msg.from.name,
              content: msg.message || '',
              isFromPage: msg.from.id === pageId,
              createdAt: new Date(msg.created_time),
            },
          });
        }
      }
    } else {
      const created = await prisma.messengerConversation.create({
        data: {
          pageId,
          pageName,
          participantId: participant.id,
          participantName: participant.name || 'Unknown',
          lastMessage: latestMsg?.message,
          lastMessageAt: latestMsg ? new Date(latestMsg.created_time) : new Date(),
          unreadCount: unread,
        },
      });

      if (msgResult.ok && msgResult.data?.data) {
        for (const msg of msgResult.data.data.reverse()) {
          await prisma.messengerMessage.create({
            data: {
              conversationId: created.id,
              senderId: msg.from.id,
              senderName: msg.from.name,
              content: msg.message || '',
              isFromPage: msg.from.id === pageId,
              createdAt: new Date(msg.created_time),
            },
          });
        }
      }
    }
    synced++;
  }

  return { synced, total: conversations.length };
}

export async function POST(req: Request) {
  const { response } = await requireSession();
  if (response) return response;

  const body = await req.json();
  const { page_id, page_token, sync_all, limit } = body;

  // Sync all pages from channel settings
  if (sync_all) {
    try {
      const settings = await getChannelSettingsFromSheet();
      const fbPages = settings.items.filter(
        (ch) => (ch.platform === 'facebook_page' || ch.platform === 'fanpage') && ch.hasToken && ch.hasId
      );

      const results: { page: string; synced: number; error?: string }[] = [];
      for (const page of fbPages) {
        const token = page.raw?.token || page.raw?.access_token || '';
        if (!token || !page.pageId) continue;
        const result = await syncPage(page.pageId, token, page.name, limit || 10);
        results.push({ page: page.name, ...result });
      }

      return NextResponse.json({ ok: true, results, pages: results.length });
    } catch (e) {
      return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
    }
  }

  // Sync single page
  if (!page_id || !page_token) {
    return NextResponse.json({ ok: false, error: 'page_id and page_token required, or use sync_all:true' }, { status: 400 });
  }

  const result = await syncPage(page_id, page_token, '', limit || 25);
  if (result.error) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  return NextResponse.json({ ok: true, ...result });
}
