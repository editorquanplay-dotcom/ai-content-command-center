import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/http';
import { sendMessage } from '@/lib/facebook-messenger';
import { getPageTokenMap } from '@/lib/page-token-map';

export async function GET(req: Request) {
  const { response } = await requireSession();
  if (response) return response;

  const { searchParams } = new URL(req.url);
  const conversationId = searchParams.get('conversation_id');
  if (!conversationId) return NextResponse.json({ ok: false, error: 'conversation_id required' }, { status: 400 });

  const messages = await prisma.messengerMessage.findMany({
    where: { conversationId },
    orderBy: { createdAt: 'asc' },
    take: 100,
  });

  await prisma.messengerConversation.update({
    where: { id: conversationId },
    data: { unreadCount: 0 },
  });

  return NextResponse.json({ ok: true, messages });
}

export async function POST(req: Request) {
  const { response } = await requireSession();
  if (response) return response;

  const body = await req.json();
  const { conversation_id, message, page_token } = body;

  if (!conversation_id || !message) {
    return NextResponse.json({ ok: false, error: 'conversation_id and message required' }, { status: 400 });
  }

  const conversation = await prisma.messengerConversation.findUnique({
    where: { id: conversation_id },
  });
  if (!conversation) return NextResponse.json({ ok: false, error: 'Conversation not found' }, { status: 404 });

  const tokenMap = await getPageTokenMap();
  const resolvedToken = page_token || tokenMap[conversation.pageId];

  if (!resolvedToken) {
    return NextResponse.json({ ok: false, error: `Không tìm thấy token cho page ${conversation.pageId}. Vui lòng kiểm tra cài đặt kênh.` }, { status: 400 });
  }

  const fbResult = await sendMessage(conversation.pageId, conversation.participantId, message, resolvedToken);
  if (!fbResult.ok) {
    return NextResponse.json({ ok: false, error: fbResult.error }, { status: 400 });
  }

  const saved = await prisma.messengerMessage.create({
    data: {
      conversationId: conversation_id,
      senderId: conversation.pageId,
      senderName: 'Page',
      content: message,
      isFromPage: true,
    },
  });

  await prisma.messengerConversation.update({
    where: { id: conversation_id },
    data: { lastMessage: message, lastMessageAt: new Date() },
  });

  return NextResponse.json({ ok: true, message: saved });
}
