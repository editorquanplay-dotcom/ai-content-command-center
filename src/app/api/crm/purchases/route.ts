import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/http';

export async function POST(req: Request) {
  const { response } = await requireSession();
  if (response) return response;

  const body = await req.json();
  const { customer_id, product_name, amount, quantity, notes } = body;

  if (!customer_id || !product_name || !amount) {
    return NextResponse.json({ ok: false, error: 'customer_id, product_name, amount required' }, { status: 400 });
  }

  const purchase = await prisma.customerPurchase.create({
    data: {
      customerId: customer_id,
      productName: product_name,
      amount: parseFloat(amount),
      quantity: quantity || 1,
      notes,
    },
  });

  await prisma.customer.update({
    where: { id: customer_id },
    data: {
      totalSpent: { increment: parseFloat(amount) * (quantity || 1) },
      orderCount: { increment: 1 },
      stage: 'PURCHASED',
      sheetSynced: false,
    },
  });

  return NextResponse.json({ ok: true, purchase });
}
