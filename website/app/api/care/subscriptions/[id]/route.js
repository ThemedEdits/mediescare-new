import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { deleteSubscription, runSubscriptionOrderNow, updateSubscription } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function PATCH(request, { params }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized', code: 'AUTH_REQUIRED' }, { status: 401 });
  let body;
  try { body = await request.json(); } catch (_) { return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 }); }
  const res = await updateSubscription(user.id, params?.id, body || {});
  if (res.error) return NextResponse.json({ error: res.error }, { status: 404 });
  return NextResponse.json({ ok: true, ...res });
}

export async function POST(_request, { params }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized', code: 'AUTH_REQUIRED' }, { status: 401 });
  const res = await runSubscriptionOrderNow(user, params?.id);
  if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
  return NextResponse.json({ ok: true, ...res }, { status: 201 });
}

export async function DELETE(_request, { params }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized', code: 'AUTH_REQUIRED' }, { status: 401 });
  const res = await deleteSubscription(user.id, params?.id);
  return NextResponse.json(res);
}
