import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/http';

export async function GET() {
  const { response } = await requireSession();
  if (response) return response;

  const docs = await prisma.knowledgeDocument.findMany({ orderBy: { category: 'asc' } });
  return NextResponse.json({ ok: true, documents: docs });
}

export async function POST(req: Request) {
  const { response } = await requireSession();
  if (response) return response;

  const body = await req.json();
  const { title, content, doc_type, source_url, category } = body;

  if (!title || !content) return NextResponse.json({ ok: false, error: 'title and content required' }, { status: 400 });

  const doc = await prisma.knowledgeDocument.create({
    data: {
      title,
      content,
      docType: doc_type || 'text',
      sourceUrl: source_url,
      category: category || 'general',
    },
  });

  return NextResponse.json({ ok: true, document: doc });
}

export async function DELETE(req: Request) {
  const { response } = await requireSession();
  if (response) return response;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ ok: false, error: 'id required' }, { status: 400 });

  await prisma.knowledgeDocument.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
