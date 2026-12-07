import { NextResponse } from 'next/server';
import { applyBridgeSync, verifyBridgeSecret } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  if (!String(process.env.STORE_BRIDGE_TOKEN || '').trim()) {
    return NextResponse.json({ error: 'STORE_BRIDGE_TOKEN is not configured on the storefront server.' }, { status: 503 });
  }
  const auth = request.headers.get('authorization') || request.headers.get('x-bridge-token') || '';
  if (!verifyBridgeSecret(auth)) {
    return NextResponse.json({ error: 'Unauthorized store bridge credentials.' }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return NextResponse.json({ error: 'Invalid bridge JSON payload.' }, { status: 400 });
  }

  const result = await applyBridgeSync(body || {});
  return NextResponse.json(result);
}
