import { formatRs, formatWhatsappNumber } from './validate.js';

export function buildWhatsappOrderUrl({ pharmacyPhone, order }) {
  const num = formatWhatsappNumber(pharmacyPhone || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '923333975565');
  if (!num) return null;
  const currency = 'Rs';
  const itemsText = (order.lines || []).length
    ? order.lines.map((l) => `- ${l.productName} (${l.qtyUnits} x ${l.unitName}): ${formatRs(l.netAmount, currency)}`).join('\n')
    : '- Pharmacist Prescription Review Requested (Attachment uploaded on Mediescare Store)';

  const lines = [
    '*MEDIESCARE PHARMACY | NEW ORDER CONFIRMATION*',
    `Tracking ID: ${order.orderNo}`,
    `Customer: ${order.customerName}`,
    `Phone: ${order.whatsappPhone || order.customerPhone}`,
    `Address: ${order.deliveryAddress}`,
    order.deliverySlot ? `Delivery Slot: ${order.deliverySlot}` : null,
    `Payment Method: ${String(order.paymentMethod || 'cod').toUpperCase()}${order.paymentRef ? ` (Ref: ${order.paymentRef})` : ''}`,
    order.rxImageData ? 'Prescription Attachment: Uploaded for pharmacist verification' : null,
    '',
    '*Items:*',
    itemsText,
    '',
    `Subtotal: ${formatRs(order.subtotal, currency)}`,
    `Delivery Fee: ${order.deliveryFee > 0 ? formatRs(order.deliveryFee, currency) : 'Free'}`,
    `*Total Payable: ${formatRs(order.total, currency)}*`,
  ].filter(Boolean);

  return `https://wa.me/${num}?text=${encodeURIComponent(lines.join('\n'))}`;
}
