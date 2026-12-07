import { NextResponse } from 'next/server';
import { trackOrders } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const q = new URL(request.url).searchParams.get('q') || '';
  if (q.trim().length < 3) {
    return NextResponse.json({ error: 'Enter your full order tracking ID (e.g. MC-...) or phone number.' }, { status: 400 });
  }
  const orders = await trackOrders(q);
  return NextResponse.json({ ok: true, orders }, { headers: { 'Cache-Control': 'no-store' } });
}
