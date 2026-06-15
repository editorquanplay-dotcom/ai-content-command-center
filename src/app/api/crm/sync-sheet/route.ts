import { NextResponse } from 'next/server';
import { requireSession } from '@/lib/http';
import { syncCustomersToSheet } from '@/lib/crm-sheet-sync';

export async function POST() {
  const { response } = await requireSession();
  if (response) return response;

  const result = await syncCustomersToSheet();
  return NextResponse.json(result);
}
