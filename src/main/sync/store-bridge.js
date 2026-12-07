'use strict';
// Bidirectional HTTPS sync bridge between Mediescare desktop POS and the online e-commerce website.
// Push: online-enabled catalog, live unreserved stock, prices, delivery config, and local order statuses.
// Pull: newly placed website orders & uploaded prescriptions ingested directly into the POS Online Orders queue.
const { nowIso } = require('../core/ids');
const log = require('../core/log');
const settings = require('../services/settings');
const storeapi = require('../services/storeapi');

const TIMEOUT_MS = 25000;
const MAX_CHUNK_BYTES = 1800000;

function chunkCatalog(products) {
  if (!products.length) return [[]];
  const chunks = [];
  let cur = [];
  let bytes = 0;
  for (const p of products) {
    const sz = Buffer.byteLength(JSON.stringify(p), 'utf8');
    // If an individual product image is huge, keep payload safely under serverless limit.
    const item = sz > 500000 ? { ...p, image: null } : p;
    const itemBytes = sz > 500000 ? Buffer.byteLength(JSON.stringify(item), 'utf8') : sz;
    if (cur.length > 0 && (cur.length >= 250 || bytes + itemBytes > MAX_CHUNK_BYTES)) {
      chunks.push(cur);
      cur = [];
      bytes = 0;
    }
    cur.push(item);
    bytes += itemBytes;
  }
  if (cur.length) chunks.push(cur);
  return chunks;
}

function normalizeBaseUrl(raw) {
  const s = String(raw || '').trim().replace(/\/+$/, '');
  if (!s) return null;
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    return u.toString().replace(/\/+$/, '');
  } catch (_) {
    return null;
  }
}

function buildOrderStatusUpdates(db, branchId) {
  const rows = db.prepare(`SELECT id, external_id, order_no, status, payment_status, subtotal, discount_amount, delivery_fee, total,
      rider_name, rider_phone, tracking_ref, pharmacist_notes, cancel_reason, rx_verified_at, packed_at, dispatched_at, delivered_at, cancelled_at, updated_at
    FROM online_orders WHERE branch_id = ? ORDER BY updated_at DESC LIMIT 200`).all(branchId);
  const lineStmt = db.prepare(`SELECT product_id, unit_id, product_name, unit_name, qty_units, unit_price, net_amount
    FROM online_order_lines WHERE order_id = ? AND active = 1 ORDER BY line_no`);
  return rows.map((r) => ({
    posOrderId: r.id,
    externalId: r.external_id,
    orderNo: r.order_no,
    status: r.status,
    paymentStatus: r.payment_status,
    subtotal: r.subtotal,
    discountAmount: r.discount_amount,
    deliveryFee: r.delivery_fee,
    total: r.total,
    riderName: r.rider_name,
    riderPhone: r.rider_phone,
    trackingRef: r.tracking_ref,
    pharmacistNotes: r.pharmacist_notes,
    cancelReason: r.cancel_reason,
    rxVerifiedAt: r.rx_verified_at,
    packedAt: r.packed_at,
    dispatchedAt: r.dispatched_at,
    deliveredAt: r.delivered_at,
    cancelledAt: r.cancelled_at,
    updatedAt: r.updated_at,
    lines: lineStmt.all(r.id),
  }));
}

function buildInquiryStatusUpdates(db, branchId) {
  const rows = db.prepare(`SELECT id, external_id, inquiry_no, status, staff_notes, response_text, replied_via, replied_at, resolved_at, updated_at
    FROM customer_inquiries WHERE branch_id = ? ORDER BY updated_at DESC LIMIT 200`).all(branchId);
  return rows.map((r) => ({
    posInquiryId: r.id,
    externalId: r.external_id,
    inquiryNo: r.inquiry_no,
    status: r.status,
    staffNotes: r.response_text || r.staff_notes || null,
    repliedVia: r.replied_via || null,
    repliedAt: r.replied_at || null,
    resolvedAt: r.resolved_at || null,
    updatedAt: r.updated_at,
  }));
}

async function runBridgeSync(app, opts = {}) {
  const db = app.db;
  const branchId = opts.branchId || storeapi.defaultBranchId(db, app);
  if (!branchId) return { ok: false, reason: 'No branch configured' };

  const vals = settings.readAll(db, branchId).values;
  const baseUrl = normalizeBaseUrl(opts.websiteUrl || vals['store.websiteUrl']);
  const token = String(opts.bridgeToken || vals['store.bridgeToken'] || '').trim();
  if (!baseUrl) return { ok: false, missingConfig: true, reason: 'Website URL is not configured' };

  const fetchFn = opts.fetchImpl || (app.sync && app.sync.fetchImpl) || global.fetch;
  if (!fetchFn) return { ok: false, reason: 'HTTP client not available' };

  const catalog = storeapi.buildCatalogPayload(db, branchId, { limit: 100000 });
  const orderUpdates = buildOrderStatusUpdates(db, branchId);
  const inquiryUpdates = buildInquiryStatusUpdates(db, branchId);
  const since = app.localGet('store_orders_pulled_at') || null;
  const productChunks = chunkCatalog(catalog.products);

  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), TIMEOUT_MS);
  try {
    const headers = { 'content-type': 'application/json' };
    if (token) headers.authorization = `Bearer ${token}`;
    let json = {};
    for (let i = 0; i < productChunks.length; i++) {
      const first = i === 0;
      const bodyPayload = first
        ? {
          replaceCatalog: true,
          pharmacy: catalog.pharmacy,
          products: productChunks[i],
          orderUpdates,
          inquiryUpdates,
          pullOrdersSince: since,
          pushedAt: nowIso(),
        }
        : {
          replaceCatalog: false,
          appendCatalog: true,
          products: productChunks[i],
          pushedAt: nowIso(),
        };
      const res = await fetchFn(`${baseUrl}/api/bridge/sync`, {
        method: 'POST',
        headers,
        body: JSON.stringify(bodyPayload),
        signal: ac.signal,
      });
      const text = await res.text();
      let parsed = {};
      try { parsed = text ? JSON.parse(text) : {}; } catch (_) {}
      if (!res.ok) {
        const reason = parsed.error || `HTTP ${res.status}`;
        app.localSet('store_last_sync_error', reason);
        return { ok: false, reason };
      }
      if (first) json = parsed;
    }

    const inbound = Array.isArray(json.newOrders) ? json.newOrders : [];
    let imported = 0;
    let duplicates = 0;
    const ackIds = [];
    const actor = opts.actor || { userId: null, username: 'store-bridge', branchId, deviceId: app.device ? app.device.id : null };
    for (const extOrder of inbound) {
      try {
        const result = storeapi.ingestExternalOrder(db, app, actor, branchId, extOrder);
        if (result.duplicate) duplicates++;
        else imported++;
        ackIds.push({ externalId: extOrder.externalId || extOrder.id, posOrderNo: result.orderNo, status: result.status });
      } catch (err) {
        log.warn('Skipped malformed website order during sync', err && err.message);
      }
    }

    const inboundInquiries = Array.isArray(json.newInquiries) ? json.newInquiries : [];
    let importedInquiries = 0;
    let duplicateInquiries = 0;
    const inquiryAckIds = [];
    for (const extInq of inboundInquiries) {
      try {
        const result = storeapi.ingestExternalInquiry(db, app, actor, branchId, extInq);
        if (result.duplicate) duplicateInquiries++;
        else importedInquiries++;
        inquiryAckIds.push({ externalId: extInq.externalId || extInq.id, posInquiryNo: result.inquiryNo, status: result.status });
      } catch (err) {
        log.warn('Skipped malformed website inquiry during sync', err && err.message);
      }
    }

    // Acknowledge POS-assigned order & inquiry numbers/statuses back so Turso marks them synced even after retries.
    if (ackIds.length > 0 || inquiryAckIds.length > 0) {
      await fetchFn(`${baseUrl}/api/bridge/sync`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...(ackIds.length > 0 ? { orderAcknowledgements: ackIds } : {}),
          ...(inquiryAckIds.length > 0 ? { inquiryAcknowledgements: inquiryAckIds } : {}),
          pushedAt: nowIso(),
        }),
      }).catch(() => null);
    }

    const at = nowIso();
    app.localSet('store_last_sync_at', at);
    app.localSet('store_last_sync_error', '');
    app.localSet('store_orders_pulled_at', json.serverTime || at);
    app.localSet('store_last_sync_summary', JSON.stringify({
      catalogCount: catalog.products.length,
      imported,
      duplicates,
      orderUpdates: orderUpdates.length,
      importedInquiries,
      duplicateInquiries,
      inquiryUpdates: inquiryUpdates.length,
    }));

    return {
      ok: true,
      at,
      catalogCount: catalog.products.length,
      imported,
      duplicates,
      orderUpdates: orderUpdates.length,
      importedInquiries,
      duplicateInquiries,
      inquiryUpdates: inquiryUpdates.length,
    };
  } catch (err) {
    const reason = err && err.name === 'AbortError' ? 'Connection timed out' : (err && err.message) || 'Network error';
    app.localSet('store_last_sync_error', reason);
    return { ok: false, reason };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { runBridgeSync, normalizeBaseUrl };
