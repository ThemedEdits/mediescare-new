import { NextResponse } from 'next/server';
import { listInquiriesByUser, saveContactMessage } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  const inquiries = await listInquiriesByUser(user);
  return NextResponse.json({ inquiries });
}

export async function POST(request) {
  let body;
  try { body = await request.json(); } catch (_) { return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 }); }
  const user = await getSessionUser();
  const res = await saveContactMessage({ ...(body || {}), userId: user?.id || null });
  if (res.error) return NextResponse.json({ error: res.error, field: res.field }, { status: 400 });
  return NextResponse.json(res, { status: 201 });
}
