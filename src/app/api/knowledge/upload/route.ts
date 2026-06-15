import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/http';

export async function POST(req: Request) {
  const { response } = await requireSession();
  if (response) return response;

  const formData = await req.formData();
  const file = formData.get('file') as File | null;
  const title = formData.get('title') as string || '';
  const category = formData.get('category') as string || 'general';

  if (!file) return NextResponse.json({ ok: false, error: 'file required' }, { status: 400 });

  const text = await file.text();

  const doc = await prisma.knowledgeDocument.create({
    data: {
      title: title || file.name,
      content: text.slice(0, 50000),
      docType: 'file',
      filePath: file.name,
      category,
    },
  });

  return NextResponse.json({ ok: true, document: doc });
}
