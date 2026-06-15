import { NextResponse } from 'next/server';
import { requireSession } from '@/lib/http';
import { generateAiReply } from '@/lib/messenger-ai-bot';

export async function POST(req: Request) {
  const { response } = await requireSession();
  if (response) return response;

  const body = await req.json();
  const { conversation_id, message, participant_name } = body;

  if (!conversation_id || !message) {
    return NextResponse.json({ ok: false, error: 'conversation_id and message required' }, { status: 400 });
  }

  const result = await generateAiReply(conversation_id, message, participant_name);
  return NextResponse.json({ ok: true, ...result });
}
