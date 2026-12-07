import { NextResponse } from 'next/server';
import { applySessionCookie, getRequestOrigin, isGoogleOAuthConfigured } from '@/lib/auth';
import { upsertGoogleUser } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const origin = getRequestOrigin(request);
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const stateRaw = searchParams.get('state');
  const oauthError = searchParams.get('error');

  let state = { next: '/', rem: true };
  try {
    if (stateRaw) state = JSON.parse(Buffer.from(stateRaw, 'base64url').toString('utf8'));
  } catch (_) {}

  const safeNext = typeof state?.next === 'string' && state.next.startsWith('/') ? state.next : '/';
  const expectedNonce = request.cookies.get('mc_oauth_state')?.value;

  if (oauthError || !code || !state?.n || !expectedNonce || state.n !== expectedNonce || !isGoogleOAuthConfigured()) {
    const errRes = NextResponse.redirect(`${origin}/login?error=${encodeURIComponent('Google authentication could not be completed.')}&next=${encodeURIComponent(safeNext)}`);
    errRes.cookies.delete('mc_oauth_state');
    return errRes;
  }

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID.trim(),
        client_secret: process.env.GOOGLE_CLIENT_SECRET.trim(),
        redirect_uri: `${origin}/api/auth/google/callback`,
        grant_type: 'authorization_code',
      }),
    });
    const tokenJson = await tokenRes.json();
    if (!tokenRes.ok || !tokenJson.access_token) {
      throw new Error('Google token exchange failed');
    }

    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { authorization: `Bearer ${tokenJson.access_token}` },
    });
    const profile = await userRes.json();
    if (!userRes.ok || !profile?.email || !profile?.sub) {
      throw new Error('Google profile fetch failed');
    }

    const saved = await upsertGoogleUser({
      email: profile.email,
      googleId: profile.sub,
      fullName: profile.name || profile.given_name || profile.email.split('@')[0],
      avatarUrl: profile.picture || '',
    });
    if (saved.error) throw new Error(saved.error);

    const res = NextResponse.redirect(`${origin}${safeNext}`);
    res.cookies.delete('mc_oauth_state');
    return applySessionCookie(res, saved.user.id, Boolean(state.rem));
  } catch (_) {
    const errRes = NextResponse.redirect(`${origin}/login?error=${encodeURIComponent('Google sign-in failed. Please try email login or try again.')}&next=${encodeURIComponent(safeNext)}`);
    errRes.cookies.delete('mc_oauth_state');
    return errRes;
  }
}
