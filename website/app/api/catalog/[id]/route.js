import { NextResponse } from 'next/server';
import { getProductWithSubstitutes } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(_request, { params }) {
  const detail = await getProductWithSubstitutes(params?.id);
  if (!detail) {
    return NextResponse.json({ error: 'Medicine or product not found.' }, { status: 404 });
  }
  return NextResponse.json(detail, { headers: { 'Cache-Control': 'no-store' } });
}
