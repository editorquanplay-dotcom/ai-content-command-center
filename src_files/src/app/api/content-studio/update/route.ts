
import { NextResponse } from 'next/server';
import { syncContentPostToSheet } from '@/lib/content-sheet-sync';
import { normalizeContentPayload, validateContentPayload } from '@/lib/content-studio-schema';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const normalized = normalizeContentPayload({ ...body, source: body.source || 'calendar_edit' });
    if (!normalized.post_id) return NextResponse.json({ ok: false, error: 'Missing post_id' }, { status: 400 });
    const validation = validateContentPayload(normalized);
    if (!validation.ok) return NextResponse.json({ ok: false, error: 'Missing required fields', missing: validation.missing }, { status: 400 });
    const result = await syncContentPostToSheet(normalized);
    return NextResponse.json({ ...result, ok: true, message: 'Updated successfully.' });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : 'Cannot update content' }, { status: 500 });
  }
}
