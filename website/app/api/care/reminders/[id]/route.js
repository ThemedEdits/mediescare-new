import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { deleteReminder, updateReminder } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function PATCH(request, { params }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized', code: 'AUTH_REQUIRED' }, { status: 401 });
  let body;
  try { body = await request.json(); } catch (_) { return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 }); }
  const res = await updateReminder(user.id, params?.id, body || {});
  if (res.error) return NextResponse.json({ error: res.error }, { status: 404 });
  return NextResponse.json({ ok: true, ...res });
}

export async function DELETE(_request, { params }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized', code: 'AUTH_REQUIRED' }, { status: 401 });
  const res = await deleteReminder(user.id, params?.id);
  return NextResponse.json(res);
}
