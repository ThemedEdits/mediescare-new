import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getRequestOrigin, isGoogleOAuthConfigured } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const nextPath = searchParams.get('next') || '/';
  const rememberMe = searchParams.get('remember') === '1';

  if (!isGoogleOAuthConfigured()) {
    const target = `/login?error=${encodeURIComponent('Google Sign-In is not configured yet on this deployment.')}&next=${encodeURIComponent(nextPath)}`;
    return NextResponse.redirect(new URL(target, getRequestOrigin(request)));
  }

  const origin = getRequestOrigin(request);
  const redirectUri = `${origin}/api/auth/google/callback`;
  const stateNonce = crypto.randomBytes(16).toString('hex');
  const statePayload = Buffer.from(JSON.stringify({
    n: stateNonce,
    next: nextPath.startsWith('/') ? nextPath : '/',
    rem: rememberMe,
  })).toString('base64url');

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', process.env.GOOGLE_CLIENT_ID.trim());
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('prompt', 'select_account');
  authUrl.searchParams.set('state', statePayload);

  const res = NextResponse.redirect(authUrl.toString());
  res.cookies.set({
    name: 'mc_oauth_state',
    value: stateNonce,
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 600,
    secure: process.env.NODE_ENV === 'production',
  });
  return res;
}
