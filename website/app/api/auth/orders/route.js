import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getOrdersByUser } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const orders = await getOrdersByUser(user);
  return NextResponse.json({ orders });
}
