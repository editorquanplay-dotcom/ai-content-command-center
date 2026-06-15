
import { NextResponse } from 'next/server';
import { rescheduleContentPost } from '@/lib/content-sheet-sync';
import { normalizeDateIso, normalizeTime24 } from '@/lib/content-studio-time';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.post_id || !body.schedule_date) return NextResponse.json({ ok: false, error: 'Missing post_id or schedule_date' }, { status: 400 });
    const result = await rescheduleContentPost(String(body.post_id), normalizeDateIso(body.schedule_date), normalizeTime24(body.time_post));
    return NextResponse.json({ ...result, message: 'Updated successfully.' });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : 'Cannot reschedule content post' }, { status: 500 });
  }
}
