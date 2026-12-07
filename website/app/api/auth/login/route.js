import { NextResponse } from 'next/server';
import { findUserByEmail, sanitizePublicUser } from '@/lib/db';
import { verifyPassword, applySessionCookie } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch (_) {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const email = String(body?.email || '').trim().toLowerCase();
  const password = String(body?.password || '');
  if (!email || !password) {
    return NextResponse.json({ error: 'Please enter both your email and password.' }, { status: 400 });
  }

  const user = await findUserByEmail(email);
  if (!user) {
    return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
  }

  if (!user.passwordHash) {
    return NextResponse.json({
      error: 'This email uses Google Sign-In. Please click "Continue with Google" below.',
    }, { status: 401 });
  }

  if (!verifyPassword(password, user.passwordHash)) {
    return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true, user: sanitizePublicUser(user) });
  return applySessionCookie(res, user.id, Boolean(body?.rememberMe));
}
