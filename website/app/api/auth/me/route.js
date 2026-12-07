import { NextResponse } from 'next/server';
import { getSessionUser, isGoogleOAuthConfigured } from '@/lib/auth';
import { updateUserProfile } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  return NextResponse.json({
    user: user || null,
    googleEnabled: isGoogleOAuthConfigured(),
  });
}

export async function PATCH(request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Please log in to update your profile.' }, { status: 401 });
  }
  let body;
  try {
    body = await request.json();
  } catch (_) {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }
  const updated = await updateUserProfile(user.id, body || {});
  if (updated.error) {
    return NextResponse.json({ error: updated.error }, { status: 400 });
  }
  return NextResponse.json({ ok: true, user: updated.user });
}
