import crypto from 'crypto';
import { findUserById, sanitizePublicUser } from './db.js';

export const SESSION_COOKIE_NAME = 'mc_session';
export const REMEMBER_ME_SECONDS = 30 * 24 * 60 * 60;
const SESSION_ONLY_SECONDS = 24 * 60 * 60;

function getAuthSecret() {
  const explicit = String(process.env.AUTH_SECRET || '').trim();
  if (explicit) return explicit;
  const fallback = String(process.env.STORE_BRIDGE_TOKEN || '').trim();
  if (fallback) return crypto.createHash('sha256').update(`mc-auth:${fallback}`).digest('hex');
  return 'mediescare-local-dev-auth-secret-change-in-prod';
}

export function hashPassword(password) {
  const raw = String(password || '');
  if (raw.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(raw, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, storedHash) {
  if (!password || !storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derived = crypto.scryptSync(String(password), salt, 64);
    if (keyBuf.length !== derived.length) return false;
    return crypto.timingSafeEqual(keyBuf, derived);
  } catch (_) {
    return false;
  }
}

export function signSessionToken(userId, rememberMe = false) {
  const ttl = rememberMe ? REMEMBER_ME_SECONDS : SESSION_ONLY_SECONDS;
  const exp = Math.floor(Date.now() / 1000) + ttl;
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp, rem: Boolean(rememberMe) })).toString('base64url');
  const sig = crypto.createHmac('sha256', getAuthSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = crypto.createHmac('sha256', getAuthSecret()).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed?.uid || !parsed?.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch (_) {
    return null;
  }
}

export function applySessionCookie(response, userId, rememberMe = false) {
  const token = signSessionToken(userId, rememberMe);
  const opts = {
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: process.env.NODE_ENV === 'production',
  };
  if (rememberMe) {
    opts.maxAge = REMEMBER_ME_SECONDS;
  }
  response.cookies.set(opts);
  return response;
}

export function clearSessionCookie(response) {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return response;
}

export async function getSessionUser() {
  try {
    const { cookies } = await import('next/headers');
    const cookieStore = cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    const parsed = verifySessionToken(token);
    if (!parsed) return null;
    const user = await findUserById(parsed.uid);
    return sanitizePublicUser(user);
  } catch (_) {
    return null;
  }
}

export function isGoogleOAuthConfigured() {
  return Boolean(
    String(process.env.GOOGLE_CLIENT_ID || '').trim()
    && String(process.env.GOOGLE_CLIENT_SECRET || '').trim()
  );
}

export function getRequestOrigin(request) {
  const proto = request.headers.get('x-forwarded-proto') || 'https';
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}
