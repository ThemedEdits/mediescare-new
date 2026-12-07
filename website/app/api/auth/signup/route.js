import { NextResponse } from 'next/server';
import { createUser } from '@/lib/db';
import { hashPassword, applySessionCookie } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch (_) {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const password = String(body?.password || '');
  if (password.length < 6) {
    return NextResponse.json({ error: 'Password must be at least 6 characters long.', field: 'password' }, { status: 400 });
  }

  const phone = String(body?.phone || '').trim();
  if (phone.replace(/\D/g, '').length < 10) {
    return NextResponse.json({ error: 'Please provide a valid mobile phone number.', field: 'phone' }, { status: 400 });
  }

  const deliveryAddress = String(body?.deliveryAddress || '').trim();
  if (deliveryAddress.length < 5) {
    return NextResponse.json({ error: 'Please provide your delivery street/house address.', field: 'deliveryAddress' }, { status: 400 });
  }

  let passwordHash;
  try {
    passwordHash = hashPassword(password);
  } catch (err) {
    return NextResponse.json({ error: err.message, field: 'password' }, { status: 400 });
  }

  const created = await createUser({
    email: body?.email,
    passwordHash,
    fullName: body?.fullName,
    phone,
    whatsappPhone: body?.whatsappPhone || phone,
    deliveryAddress,
    city: body?.city || '',
    area: body?.area || '',
    authProvider: 'email',
  });

  if (created.error) {
    return NextResponse.json({ error: created.error, field: created.field }, { status: 400 });
  }

  const res = NextResponse.json({ ok: true, user: created.user }, { status: 201 });
  return applySessionCookie(res, created.user.id, Boolean(body?.rememberMe));
}
