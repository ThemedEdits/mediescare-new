import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { createReminder, listRemindersByUser } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Please log in first.', code: 'AUTH_REQUIRED' }, { status: 401 });
  const reminders = await listRemindersByUser(user.id);
  return NextResponse.json({ reminders });
}

export async function POST(request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Please log in first.', code: 'AUTH_REQUIRED' }, { status: 401 });
  let body;
  try { body = await request.json(); } catch (_) { return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 }); }
  const res = await createReminder(user.id, body || {});
  if (res.error) return NextResponse.json({ error: res.error, field: res.field }, { status: 400 });
  return NextResponse.json({ ok: true, ...res }, { status: 201 });
}
