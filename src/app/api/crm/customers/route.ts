import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/http';

export async function GET(req: Request) {
  const { response } = await requireSession();
  if (response) return response;

  const { searchParams } = new URL(req.url);
  const stage = searchParams.get('stage');
  const search = searchParams.get('search');

  const where: any = {};
  if (stage) where.stage = stage;
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { phone: { contains: search } },
      { email: { contains: search, mode: 'insensitive' } },
    ];
  }

  const customers = await prisma.customer.findMany({
    where,
    include: {
      purchases: { orderBy: { purchaseAt: 'desc' }, take: 3 },
      conversations: { select: { id: true, pageName: true, lastMessage: true, lastMessageAt: true }, take: 1 },
    },
    orderBy: { updatedAt: 'desc' },
    take: 100,
  });

  const stats = await prisma.customer.groupBy({
    by: ['stage'],
    _count: true,
  });

  return NextResponse.json({ ok: true, customers, stats });
}

export async function POST(req: Request) {
  const { response } = await requireSession();
  if (response) return response;

  const body = await req.json();
  const { name, phone, email, age, gender, address, city, stage, source, tags, notes } = body;

  if (!name) return NextResponse.json({ ok: false, error: 'name required' }, { status: 400 });

  const customer = await prisma.customer.create({
    data: {
      name,
      phone,
      email,
      age: age ? parseInt(age) : undefined,
      gender,
      address,
      city,
      stage: stage || 'POTENTIAL',
      source: source || 'manual',
      tags: tags || [],
      notes,
    },
  });

  return NextResponse.json({ ok: true, customer });
}

export async function PUT(req: Request) {
  const { response } = await requireSession();
  if (response) return response;

  const body = await req.json();
  const { id, ...data } = body;

  if (!id) return NextResponse.json({ ok: false, error: 'id required' }, { status: 400 });

  if (data.age) data.age = parseInt(data.age);
  data.sheetSynced = false;

  const customer = await prisma.customer.update({ where: { id }, data });
  return NextResponse.json({ ok: true, customer });
}
