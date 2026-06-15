
import { NextResponse } from 'next/server';
import { fetchContentCalendarFromSheet } from '@/lib/content-sheet-sync';

export async function GET() {
  try {
    const result = await fetchContentCalendarFromSheet();
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ ok: false, items: [], error: error instanceof Error ? error.message : 'Cannot load content calendar' }, { status: 500 });
  }
}
