import { NextResponse } from 'next/server';
import { getCatalog } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const sp = new URL(request.url).searchParams;
  const data = await getCatalog({
    q: sp.get('q') || '',
    category: sp.get('category') || '',
    form: sp.get('form') || '',
    manufacturer: sp.get('manufacturer') || '',
    rx: sp.get('rx') || '',
    inStock: sp.get('inStock') || '',
    featured: sp.get('featured') || '',
    minPriceRs: sp.get('minPriceRs') || '',
    maxPriceRs: sp.get('maxPriceRs') || '',
    sort: sp.get('sort') || '',
  });
  return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
}
