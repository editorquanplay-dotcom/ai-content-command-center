import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/http';

export async function GET(req: Request) {
  const { response } = await requireSession();
  if (response) return response;

  const { searchParams } = new URL(req.url);
  const pageId = searchParams.get('page_id');
  const leadId = searchParams.get('lead_id');

  const where: Record<string, unknown> = {};
  if (pageId) where.pageId = pageId;
  if (leadId) where.leadId = leadId;

  const conversations = await prisma.messengerConversation.findMany({
    where,
    include: {
      customer: { select: { id: true, name: true, stage: true, phone: true } },
      messages: { take: 1, orderBy: { createdAt: 'desc' } },
    },
    orderBy: { lastMessageAt: 'desc' },
    take: 50,
  });

  return NextResponse.json({ ok: true, conversations });
}
