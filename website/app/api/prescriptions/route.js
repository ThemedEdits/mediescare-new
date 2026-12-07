import { NextResponse } from 'next/server';
import { createOrder } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({
      error: 'Please log in or create an account before uploading a prescription.',
      code: 'AUTH_REQUIRED',
    }, { status: 401 });
  }

  let payload = {};
  const contentType = request.headers.get('content-type') || '';

  if (contentType.includes('multipart/form-data')) {
    try {
      const form = await request.formData();
      const file = form.get('prescription');
      let rxImageData = null;
      let rxFilename = null;
      if (file && typeof file.arrayBuffer === 'function' && file.size > 0) {
        if (file.size > 2_000_000) {
          return NextResponse.json({ error: 'Prescription file must be smaller than 2 MB.', field: 'rxImageData' }, { status: 400 });
        }
        const buf = Buffer.from(await file.arrayBuffer());
        const mime = file.type || 'image/jpeg';
        rxImageData = `data:${mime};base64,${buf.toString('base64')}`;
        rxFilename = file.name || 'prescription';
      }
      payload = {
        customerName: form.get('customerName'),
        customerPhone: form.get('customerPhone'),
        whatsappPhone: form.get('whatsappPhone'),
        deliveryAddress: form.get('deliveryAddress'),
        deliveryCity: form.get('deliveryCity'),
        deliverySlot: form.get('deliverySlot'),
        pharmacistNotes: form.get('pharmacistNotes'),
        paymentMethod: form.get('paymentMethod') || 'cod',
        rxImageData,
        rxFilename,
        lines: [],
      };
    } catch (_) {
      return NextResponse.json({ error: 'Could not read uploaded prescription form data.' }, { status: 400 });
    }
  } else {
    try {
      payload = await request.json();
    } catch (_) {
      return NextResponse.json({ error: 'Invalid request JSON body.' }, { status: 400 });
    }
  }

  if (!payload?.rxImageData) {
    return NextResponse.json({ error: 'Please attach a clear photo or PDF of your doctor prescription.', field: 'rxImageData' }, { status: 400 });
  }

  const result = await createOrder({
    ...payload,
    userId: user.id,
    customerName: payload.customerName || user.fullName,
    customerPhone: payload.customerPhone || user.phone,
    whatsappPhone: payload.whatsappPhone || user.whatsappPhone || user.phone,
    deliveryAddress: payload.deliveryAddress || user.deliveryAddress,
    deliveryCity: payload.deliveryCity || user.city || '',
    deliveryArea: payload.deliveryArea || user.area || '',
    lines: Array.isArray(payload.lines) ? payload.lines : [],
  });
  if (result.error) {
    return NextResponse.json({ error: result.error, field: result.field }, { status: 400 });
  }
  return NextResponse.json({ ok: true, ...result }, { status: 201 });
}
