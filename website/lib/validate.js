const MAX_RX_DATA_LEN = 2_800_000;
const PAYMENT_METHODS = new Set(['cod', 'online', 'easypaisa', 'jazzcash', 'card', 'bank']);
const DELIVERY_SLOTS = new Set([
  'Express (Within 90 mins)',
  'Same Day Afternoon (1 PM - 5 PM)',
  'Evening Slot (5 PM - 9 PM)',
  'Next Morning (9 AM - 1 PM)',
]);

export function cleanText(value, max = 300) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export function sanitizePhone(value) {
  const raw = cleanText(value, 40);
  const plus = raw.startsWith('+');
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;
  return plus ? `+${digits}` : digits;
}

export function normalizePhoneKey(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return digits;
}

export function formatWhatsappNumber(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('03') && digits.length === 11) digits = `92${digits.slice(1)}`;
  else if (digits.startsWith('0') && digits.length >= 10) digits = `92${digits.slice(1)}`;
  return digits;
}

export function sanitizeRxUpload(dataUrl, filename) {
  if (!dataUrl) return { data: null, mime: null, filename: null };
  const str = String(dataUrl).trim();
  const match = /^data:(image\/(?:png|jpeg|jpg|webp)|application\/pdf);base64,([A-Za-z0-9+/=\s]+)$/.exec(str);
  if (!match || str.length > MAX_RX_DATA_LEN) {
    return { error: 'Unsupported or oversized file. Please upload a PNG, JPG, WebP image or PDF under 2 MB.' };
  }
  const mime = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const safeName = (cleanText(filename || 'prescription', 120) || 'prescription').replace(/[^A-Za-z0-9._-]/g, '_');
  return {
    data: `data:${mime};base64,${match[2].replace(/\s+/g, '')}`,
    mime,
    filename: safeName,
  };
}

export function validatePaymentMethod(value) {
  const clean = cleanText(value, 30).toLowerCase();
  return PAYMENT_METHODS.has(clean) ? clean : 'cod';
}

export function validateDeliverySlot(value) {
  const clean = cleanText(value, 60);
  if (!clean) return 'Express (Within 90 mins)';
  if (DELIVERY_SLOTS.has(clean)) return clean;
  return clean;
}

export function formatRs(paisa, symbol = 'Rs') {
  const amount = Math.round(Number(paisa || 0)) / 100;
  return `${symbol} ${amount.toLocaleString('en-PK', { minimumFractionDigits: amount % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
}

export function getProductSlug(product) {
  if (!product) return '';
  if (product.slug) return String(product.slug).trim().toLowerCase();
  const base = String(product.label || product.brandName || product.id || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || String(product.id || '');
}
