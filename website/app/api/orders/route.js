import { NextResponse } from 'next/server';
import { createOrder } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch (_) {
    return NextResponse.json({ error: 'Invalid request JSON body.' }, { status: 400 });
  }

  const user = await getSessionUser();
  if (body?.rxImageData && !user) {
    return NextResponse.json({
      error: 'Please log in or create an account to upload a prescription.',
      code: 'AUTH_REQUIRED',
    }, { status: 401 });
  }

  const enriched = user
    ? {
        ...body,
        userId: user.id,
        customerName: body?.customerName || user.fullName,
        customerPhone: body?.customerPhone || user.phone,
        whatsappPhone: body?.whatsappPhone || user.whatsappPhone || user.phone,
        deliveryAddress: body?.deliveryAddress || user.deliveryAddress,
        deliveryCity: body?.deliveryCity || user.city || '',
        deliveryArea: body?.deliveryArea || user.area || '',
      }
    : (body || {});

  const result = await createOrder(enriched);
  if (result.error) {
    return NextResponse.json({ error: result.error, field: result.field }, { status: 400 });
  }
  return NextResponse.json({ ok: true, ...result }, { status: 201 });
}
