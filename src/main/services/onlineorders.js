'use strict';
// Online store orders workflow inside POS: queue filtering, prescription verification, FEFO batch reservation,
// delivery dispatch, POS sale + stock completion with thermal delivery receipt printing, and cancellation.
const { newId, nowIso } = require('../core/ids');
const { fail, invalid } = require('../core/errors');
const v = require('../core/validate');
const audit = require('../core/audit');
const stock = require('../core/stock');
const money = require('../core/money');
const pricing = require('../core/pricing');
const { nextNo, paging, like } = require('../core/docs');
const settings = require('./settings');
const customers = require('./customers');
const { shiftForSale } = require('./shifts');
const { label } = require('./products');
const { seesAllBranches } = require('./guards');
const storeapi = require('./storeapi');
const storeBridge = require('../sync/store-bridge');

const STATUSES = ['new', 'under_review', 'packed', 'dispatched', 'delivered', 'cancelled'];
const POS_PAYMENT_MAP = {
  cod: 'cash',
  online: 'bank',
  easypaisa: 'easypaisa',
  jazzcash: 'jazzcash',
  card: 'card',
  bank: 'bank',
};

function sellableBatches(db, branchId, productId) {
  const today = stock.today();
  return db.prepare(`SELECT b.*,
      (s.qty - COALESCE((SELECT SUM(sr.qty) FROM stock_reservations sr
        WHERE sr.branch_id = s.branch_id AND sr.batch_id = s.batch_id AND sr.status = 'active'), 0)) AS on_hand,
      COALESCE(bs.quarantined, 0) AS quarantined
    FROM stock_balances s
      JOIN batches b ON b.id = s.batch_id LEFT JOIN batch_status bs ON bs.branch_id = s.branch_id AND bs.batch_id = s.batch_id
    WHERE s.branch_id = ? AND s.product_id = ? AND s.qty > 0 ORDER BY b.expiry_date, b.received_at, b.id`).all(branchId, productId)
    .filter((b) => !b.quarantined && b.expiry_date >= today && b.on_hand > 0);
}

function loadOrder(ctx, id) {
  const o = ctx.db.prepare(`SELECT o.*, b.name AS branch_name, s.doc_no AS sale_doc_no,
      u_rx.full_name AS rx_verified_by_name, u_pk.full_name AS packed_by_name, u_dp.full_name AS dispatched_by_name
    FROM online_orders o
    JOIN branches b ON b.id = o.branch_id
    LEFT JOIN sales s ON s.id = o.sale_id
    LEFT JOIN users u_rx ON u_rx.id = o.rx_verified_by
    LEFT JOIN users u_pk ON u_pk.id = o.packed_by
    LEFT JOIN users u_dp ON u_dp.id = o.dispatched_by
    WHERE o.id = ?`).get(id || '');
  if (!o) fail('NOT_FOUND', 'error.notFound', { thing: 'online order' });
  if (o.branch_id !== ctx.branchId && !seesAllBranches(ctx)) fail('FORBIDDEN', 'error.wrongBranch');
  return o;
}

function countsByStatus(db, branchId, allBranches = false) {
  const where = allBranches ? '' : 'WHERE branch_id = ?';
  const rows = db.prepare(`SELECT status, COUNT(*) AS n FROM online_orders ${where} GROUP BY status`).all(...(allBranches ? [] : [branchId]));
  const map = { new: 0, under_review: 0, packed: 0, dispatched: 0, delivered: 0, cancelled: 0 };
  for (const r of rows) if (r.status in map) map[r.status] = r.n;
  map.pendingBadge = map.new + map.under_review;
  return map;
}

function shapeSummaryRow(r, itemCount) {
  return {
    id: r.id,
    orderNo: r.order_no,
    externalId: r.external_id,
    source: r.source,
    status: r.status,
    branchId: r.branch_id,
    branchName: r.branch_name,
    customerId: r.customer_id,
    customerName: r.customer_name,
    customerPhone: r.customer_phone,
    whatsappPhone: r.whatsapp_phone,
    deliveryAddress: r.delivery_address,
    deliveryCity: r.delivery_city,
    deliveryArea: r.delivery_area,
    deliverySlot: r.delivery_slot,
    paymentMethod: r.payment_method,
    paymentStatus: r.payment_status,
    paymentRef: r.payment_ref,
    rxRequired: r.rx_required === 1,
    hasRxImage: !!r.rx_image_data,
    rxFilename: r.rx_filename,
    rxVerifiedAt: r.rx_verified_at,
    subtotal: r.subtotal,
    discountAmount: r.discount_amount,
    deliveryFee: r.delivery_fee,
    total: r.total,
    riderName: r.rider_name,
    riderPhone: r.rider_phone,
    trackingRef: r.tracking_ref,
    saleId: r.sale_id,
    saleDocNo: r.sale_doc_no || null,
    itemCount: itemCount || 0,
    placedAt: r.placed_at,
    packedAt: r.packed_at,
    dispatchedAt: r.dispatched_at,
    deliveredAt: r.delivered_at,
    cancelledAt: r.cancelled_at,
    cancelReason: r.cancel_reason,
    updatedAt: r.updated_at,
  };
}

function detail(ctx, id) {
  const o = loadOrder(ctx, id);
  const db = ctx.db;
  const lines = db.prepare(`SELECT l.*, p.brand_name, p.generic_name, p.strength, p.pack_size, p.pack_unit, p.base_unit, p.controlled,
      COALESCE((SELECT SUM(sb.qty) FROM stock_balances sb WHERE sb.branch_id = l.branch_id AND sb.product_id = l.product_id), 0) AS on_hand,
      COALESCE((SELECT SUM(sr.qty) FROM stock_reservations sr WHERE sr.branch_id = l.branch_id AND sr.product_id = l.product_id AND sr.status = 'active'), 0) AS total_reserved
    FROM online_order_lines l
    JOIN products p ON p.id = l.product_id
    WHERE l.order_id = ? AND l.active = 1
    ORDER BY l.line_no`).all(o.id);

  const reservations = db.prepare(`SELECT r.*, b.batch_no, b.expiry_date, b.cost
    FROM stock_reservations r
    JOIN batches b ON b.id = r.batch_id
    WHERE r.order_id = ?
    ORDER BY b.expiry_date, b.received_at`).all(o.id);

  const shaped = shapeSummaryRow(o, lines.length);
  return {
    ...shaped,
    autoPrint: settings.get(db, 'receipt.autoPrint', o.branch_id),
    deliveryNotes: o.delivery_notes,
    pharmacistNotes: o.pharmacist_notes,
    rxImageData: o.rx_image_data || null,
    rxMime: o.rx_mime || null,
    rxVerifiedByName: o.rx_verified_by_name || null,
    packedByName: o.packed_by_name || null,
    dispatchedByName: o.dispatched_by_name || null,
    lines: lines.map((l) => {
      const ownRes = reservations.filter((r) => r.order_line_id === l.id && r.status === 'active');
      const availOther = Math.max(0, l.on_hand - l.total_reserved);
      return {
        id: l.id,
        lineNo: l.line_no,
        productId: l.product_id,
        unitId: l.unit_id,
        productName: l.product_name,
        genericName: l.generic_name,
        unitName: l.unit_name,
        unitFactor: l.unit_factor,
        packSize: l.pack_size,
        packUnit: l.pack_unit,
        baseUnit: l.base_unit,
        qtyUnits: l.qty_units,
        qtyBase: l.qty_base,
        unitPrice: l.unit_price,
        discountAmount: l.discount_amount,
        netAmount: l.net_amount,
        rxRequired: l.rx_required === 1,
        controlled: l.controlled === 1,
        availableUnreserved: availOther,
        reservations: ownRes.map((r) => ({ id: r.id, batchId: r.batch_id, batchNo: r.batch_no, expiryDate: r.expiry_date, qty: r.qty })),
      };
    }),
    reservations: reservations.map((r) => ({
      id: r.id, orderLineId: r.order_line_id, productId: r.product_id, batchId: r.batch_id,
      batchNo: r.batch_no, expiryDate: r.expiry_date, qty: r.qty, status: r.status,
    })),
  };
}

function list(ctx, params = {}) {
  const where = [];
  const args = {};
  if (params.branchId === 'all' && seesAllBranches(ctx)) {
    /* all branches */
  } else if (params.branchId && seesAllBranches(ctx)) {
    where.push('o.branch_id = @branch');
    args.branch = params.branchId;
  } else {
    where.push('o.branch_id = @branch');
    args.branch = ctx.branchId;
  }
  if (params.status && params.status !== 'all') {
    if (!STATUSES.includes(params.status)) invalid('status', 'error.invalid', { field: 'Status' });
    where.push('o.status = @status');
    args.status = params.status;
  }
  if (params.search) {
    where.push(`(o.order_no LIKE @q ESCAPE '\\' OR o.customer_name LIKE @q ESCAPE '\\' OR o.customer_phone LIKE @q ESCAPE '\\' OR o.tracking_ref LIKE @q ESCAPE '\\')`);
    args.q = like(params.search);
  }
  const sql = `FROM online_orders o JOIN branches b ON b.id = o.branch_id LEFT JOIN sales s ON s.id = o.sale_id ${where.length ? 'WHERE ' + where.join(' AND ') : ''}`;
  const pg = paging(params);
  const total = ctx.db.prepare(`SELECT COUNT(*) AS n ${sql}`).get(args).n;
  const rows = ctx.db.prepare(`SELECT o.*, b.name AS branch_name, s.doc_no AS sale_doc_no,
      (SELECT COUNT(*) FROM online_order_lines l WHERE l.order_id = o.id AND l.active = 1) AS item_count
    ${sql} ORDER BY o.placed_at DESC, o.created_at DESC LIMIT @limit OFFSET @offset`).all({ ...args, limit: pg.limit, offset: pg.offset });

  return {
    rows: rows.map((r) => shapeSummaryRow(r, r.item_count)),
    counts: countsByStatus(ctx.db, ctx.branchId, params.branchId === 'all' && seesAllBranches(ctx)),
    total,
    page: pg.page,
    pageSize: pg.pageSize,
  };
}

function updateItems(ctx, params) {
  const o = loadOrder(ctx, v.id(params, 'id', 'Order'));
  if (o.status !== 'new' && o.status !== 'under_review') {
    fail('WRONG_STATUS', 'onlineOrders.badState', { status: o.status });
  }
  const db = ctx.db;
  const rawLines = Array.isArray(params.lines) ? params.lines : null;
  const pharmacistNotes = params.pharmacistNotes !== undefined ? v.text(params, 'pharmacistNotes', 'Pharmacist notes', { max: 400 }) : o.pharmacist_notes;
  const deliveryNotes = params.deliveryNotes !== undefined ? v.text(params, 'deliveryNotes', 'Delivery notes', { max: 300 }) : o.delivery_notes;
  const deliveryFee = params.deliveryFeeRs !== undefined
    ? v.money({ f: params.deliveryFeeRs }, 'f', 'Delivery fee', { fallback: 0 })
    : o.delivery_fee;

  const now = nowIso();
  db.transaction(() => {
    let subtotal = o.subtotal;
    let discountAmount = o.discount_amount;
    let rxRequired = o.rx_required;

    if (rawLines !== null) {
      db.prepare('UPDATE online_order_lines SET active = 0, updated_at = ? WHERE order_id = ? AND active = 1').run(now, o.id);
      const parsed = [];
      for (const [idx, l] of rawLines.entries()) {
        const pid = v.id(l, 'productId', 'Medicine');
        const p = db.prepare(`SELECT p.*, pb.mrp_override FROM products p LEFT JOIN product_branch pb ON pb.product_id = p.id AND pb.branch_id = ? WHERE p.id = ? AND p.active = 1`).get(o.branch_id, pid);
        if (!p) invalid(`lines.${idx}.productId`, 'error.notFound', { thing: 'medicine' });
        let unit = l.unitId ? db.prepare('SELECT * FROM product_units WHERE id = ? AND product_id = ? AND active = 1').get(l.unitId, p.id) : null;
        if (!unit) unit = db.prepare('SELECT * FROM product_units WHERE product_id = ? AND active = 1 ORDER BY factor DESC LIMIT 1').get(p.id);
        if (!unit) invalid(`lines.${idx}.unitId`, 'error.invalid', { field: 'Unit' });
        const qtyUnits = v.int(l, 'qtyUnits', 'Quantity', { required: true, min: 1, max: 1000 });
        const mrp = p.mrp_override ?? p.mrp;
        const unitPrice = pricing.unitPrice(unit, mrp, p.pack_size);
        const gross = unitPrice * qtyUnits;
        const discBp = l.discountBp !== undefined ? v.int(l, 'discountBp', 'Discount', { fallback: 0, min: 0, max: 10000 }) : (p.default_discount_bp || 0);
        const discAmt = Math.round((gross * discBp) / 10000);
        const netAmt = gross - discAmt;
        parsed.push({
          lineNo: parsed.length + 1,
          productId: p.id,
          unitId: unit.id,
          productName: label(p),
          unitName: unit.name,
          unitFactor: unit.factor,
          qtyUnits,
          qtyBase: qtyUnits * unit.factor,
          unitPrice,
          discountAmount: discAmt,
          netAmount: netAmt,
          rxRequired: p.rx_required ? 1 : 0,
        });
      }
      const ins = db.prepare(`INSERT INTO online_order_lines (id, branch_id, order_id, line_no, product_id, unit_id, product_name,
          unit_name, unit_factor, qty_units, qty_base, unit_price, discount_amount, net_amount, rx_required, active, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`);
      for (const l of parsed) {
        ins.run(newId(), o.branch_id, o.id, l.lineNo, l.productId, l.unitId, l.productName, l.unitName, l.unitFactor,
          l.qtyUnits, l.qtyBase, l.unitPrice, l.discountAmount, l.netAmount, l.rxRequired, now, now);
      }
      subtotal = parsed.reduce((s, l) => s + l.netAmount, 0);
      discountAmount = parsed.reduce((s, l) => s + l.discountAmount, 0);
      rxRequired = (o.rx_image_data || parsed.some((l) => l.rxRequired === 1)) ? 1 : 0;
    }

    let effectiveFee = deliveryFee;
    if (params.deliveryFeeRs === undefined && o.subtotal === 0 && subtotal > 0 && o.delivery_fee === 0) {
      const feeSetting = (settings.get(db, 'store.deliveryFeeRs', o.branch_id) || 0) * 100;
      const freeAbove = (settings.get(db, 'store.freeDeliveryAboveRs', o.branch_id) || 0) * 100;
      effectiveFee = (freeAbove > 0 && subtotal >= freeAbove) ? 0 : feeSetting;
    }

    const total = subtotal + effectiveFee;
    const verifyRx = v.bool(params, 'verifyRx');
    db.prepare(`UPDATE online_orders SET pharmacist_notes = ?, delivery_notes = ?, subtotal = ?, discount_amount = ?, delivery_fee = ?, total = ?,
        rx_required = ?, rx_verified_by = COALESCE(?, rx_verified_by), rx_verified_at = COALESCE(?, rx_verified_at), updated_at = ?
      WHERE id = ?`).run(
      pharmacistNotes, deliveryNotes, subtotal, discountAmount, effectiveFee, total, rxRequired,
      verifyRx ? ctx.userId : null, verifyRx ? now : null, now, o.id
    );
    audit.write(db, ctx.actor, {
      module: 'online_orders',
      action: 'update',
      recordType: 'online_order',
      recordId: o.id,
      summary: `Online order ${o.order_no} updated by ${ctx.user.username}`,
    });
  })();
  triggerBridgeAsync(ctx.app);
  return detail(ctx, o.id);
}

function acceptAndPack(ctx, params) {
  const o = loadOrder(ctx, v.id(params, 'id', 'Order'));
  if (o.status !== 'new' && o.status !== 'under_review') {
    fail('WRONG_STATUS', 'onlineOrders.badState', { status: o.status });
  }
  const db = ctx.db;
  const lines = db.prepare(`SELECT l.*, p.pack_size, p.pack_unit, p.base_unit FROM online_order_lines l
    JOIN products p ON p.id = l.product_id WHERE l.order_id = ? AND l.active = 1 ORDER BY l.line_no`).all(o.id);
  if (!lines.length) fail('VALIDATION', o.rx_image_data ? 'onlineOrders.rxNeedsItems' : 'onlineOrders.emptyItems');

  const pharmacistNotes = params.pharmacistNotes !== undefined ? v.text(params, 'pharmacistNotes', 'Pharmacist notes', { max: 400 }) : o.pharmacist_notes;
  const now = nowIso();

  db.transaction(() => {
    // Release any stale active reservations on this order first (defensive).
    db.prepare("UPDATE stock_reservations SET status = 'released', updated_at = ? WHERE order_id = ? AND status = 'active'").run(now, o.id);

    const insRes = db.prepare(`INSERT INTO stock_reservations (id, branch_id, order_id, order_line_id, product_id, batch_id, qty, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`);
    const extraUsed = new Map();
    for (const l of lines) {
      const batches = sellableBatches(db, o.branch_id, l.product_id).map((b) => ({ ...b, free: b.on_hand - (extraUsed.get(b.id) || 0) })).filter((b) => b.free > 0);
      const totalAvail = batches.reduce((s, b) => s + b.free, 0);
      if (totalAvail < l.qty_base) {
        fail('NOT_ENOUGH_STOCK', 'onlineOrders.shortStock', {
          product: l.product_name,
          need: stock.qtyText(l.qty_base, l),
          available: stock.qtyText(totalAvail, l),
        });
      }
      let need = l.qty_base;
      for (const b of batches) {
        if (need <= 0) break;
        const take = Math.min(need, b.free);
        insRes.run(newId(), o.branch_id, o.id, l.id, l.product_id, b.id, take, now, now);
        extraUsed.set(b.id, (extraUsed.get(b.id) || 0) + take);
        need -= take;
      }
    }

    db.prepare(`UPDATE online_orders SET status = 'packed', pharmacist_notes = ?, packed_by = ?, packed_at = ?,
        rx_verified_by = COALESCE(rx_verified_by, ?), rx_verified_at = COALESCE(rx_verified_at, ?), updated_at = ?
      WHERE id = ?`).run(
      pharmacistNotes, ctx.userId, now,
      o.rx_required || o.rx_image_data ? ctx.userId : null,
      o.rx_required || o.rx_image_data ? now : null,
      now, o.id
    );
    audit.write(db, ctx.actor, {
      module: 'online_orders',
      action: 'approve',
      recordType: 'online_order',
      recordId: o.id,
      summary: `Online order ${o.order_no} verified & packed (FEFO batches reserved)`,
    });
  })();
  triggerBridgeAsync(ctx.app);
  return detail(ctx, o.id);
}

function dispatch(ctx, params) {
  const o = loadOrder(ctx, v.id(params, 'id', 'Order'));
  if (o.status !== 'packed') fail('WRONG_STATUS', 'onlineOrders.badState', { status: o.status });
  const riderName = v.text(params, 'riderName', 'Rider name', { max: 80 }) || 'Branch Courier';
  const riderPhone = params.riderPhone ? storeapi.sanitizePhone(params.riderPhone) || v.text(params, 'riderPhone', 'Rider phone', { max: 32 }) : null;
  const trackingRef = v.text(params, 'trackingRef', 'Tracking reference', { max: 80 }) || `TRK-${o.order_no.replace(/[^A-Za-z0-9]/g, '')}`;
  const now = nowIso();
  ctx.db.transaction(() => {
    ctx.db.prepare(`UPDATE online_orders SET status = 'dispatched', rider_name = ?, rider_phone = ?, tracking_ref = ?,
        dispatched_by = ?, dispatched_at = ?, updated_at = ? WHERE id = ?`)
      .run(riderName, riderPhone, trackingRef, ctx.userId, now, now, o.id);
    audit.write(ctx.db, ctx.actor, {
      module: 'online_orders',
      action: 'update',
      recordType: 'online_order',
      recordId: o.id,
      summary: `Online order ${o.order_no} dispatched via ${riderName} (${trackingRef})`,
    });
  })();
  triggerBridgeAsync(ctx.app);
  return detail(ctx, o.id);
}

async function complete(ctx, params) {
  const o = loadOrder(ctx, v.id(params, 'id', 'Order'));
  if (o.status !== 'packed' && o.status !== 'dispatched') {
    fail('WRONG_STATUS', 'onlineOrders.badState', { status: o.status });
  }
  const db = ctx.db;
  const shift = shiftForSale(ctx);
  const lines = db.prepare(`SELECT l.*, p.brand_name, p.strength, p.tax_rate_bp, p.rx_required AS prod_rx, p.controlled, p.pack_size, p.pack_unit, p.base_unit
    FROM online_order_lines l JOIN products p ON p.id = l.product_id WHERE l.order_id = ? AND l.active = 1 ORDER BY l.line_no`).all(o.id);
  if (!lines.length) fail('VALIDATION', 'onlineOrders.emptyItems');

  const activeRes = db.prepare(`SELECT r.*, b.cost, b.batch_no, b.expiry_date
    FROM stock_reservations r JOIN batches b ON b.id = r.batch_id
    WHERE r.order_id = ? AND r.status = 'active' ORDER BY b.expiry_date, b.received_at`).all(o.id);
  if (!activeRes.length) fail('WRONG_STATUS', 'onlineOrders.badState', { status: o.status });

  // Verify stock_balances still cover every reserved batch.
  const perBatch = new Map();
  for (const r of activeRes) perBatch.set(r.batch_id, (perBatch.get(r.batch_id) || 0) + r.qty);
  for (const [batchId, qty] of perBatch) {
    const have = stock.balance(db, o.branch_id, batchId);
    if (have < qty) fail('NOT_ENOUGH_STOCK', 'onlineOrders.shortStock', { product: 'Reserved batch', need: qty, available: Math.max(have, 0) });
  }

  // Expand order lines across their FEFO reserved batches so sale_lines matches stock_ledger 1:1.
  const saleLines = [];
  for (const l of lines) {
    const lineRes = activeRes.filter((r) => r.order_line_id === l.id);
    if (!lineRes.length) fail('WRONG_STATUS', 'onlineOrders.badState', { status: o.status });
    const lineGross = l.unit_price * l.qty_units;
    let grossRem = lineGross;
    let discRem = l.discount_amount;
    let netRem = l.net_amount;
    lineRes.forEach((r, idx) => {
      const last = idx === lineRes.length - 1;
      const pieceGross = last ? grossRem : Math.round((lineGross * r.qty) / l.qty_base);
      const pieceDisc = last ? discRem : Math.round((l.discount_amount * r.qty) / l.qty_base);
      const pieceNet = last ? netRem : Math.round((l.net_amount * r.qty) / l.qty_base);
      grossRem -= pieceGross;
      discRem -= pieceDisc;
      netRem -= pieceNet;
      const tax = money.inclusiveTax(pieceNet, l.tax_rate_bp || 0);
      const cost = stock.valueOf(r.cost, r.qty, l.pack_size);
      saleLines.push({
        line: l,
        batchId: r.batch_id,
        qty: r.qty,
        gross: pieceGross,
        discount: pieceDisc,
        net: pieceNet,
        tax,
        cost,
      });
    });
  }

  const grossTotal = money.sum(saleLines.map((x) => x.gross));
  const discTotal = money.sum(saleLines.map((x) => x.discount));
  const netTotal = money.sum(saleLines.map((x) => x.net));
  const taxTotal = money.sum(saleLines.map((x) => x.tax));
  const costTotal = money.sum(saleLines.map((x) => x.cost));

  const reqMethod = params.paymentMethod && POS_PAYMENT_MAP[params.paymentMethod] ? params.paymentMethod : o.payment_method;
  const posMethod = POS_PAYMENT_MAP[reqMethod] || 'cash';
  const payRef = cleanPaymentRef(params.paymentRef || o.payment_ref || o.order_no);

  const saleId = newId();
  const now = nowIso();
  const today = stock.today();
  let docNo;

  db.transaction(() => {
    docNo = nextNo(ctx, 'INV');
    const needsRx = o.rx_required || o.rx_image_data || lines.some((l) => l.prod_rx || l.controlled);
    const rxId = needsRx ? newId() : null;

    db.prepare(`INSERT INTO sales (id, branch_id, doc_no, device_id, shift_id, customer_id, cashier_id, status, sold_at, sale_date, gross, line_discount, bill_discount,
        bill_discount_type, bill_discount_value, tax, total, paid, tendered, change_given, credit_amount, cost, approved_by, approval_reason, prescription_id, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'completed', ?, ?, ?, ?, 0, NULL, NULL, ?, ?, ?, ?, 0, 0, ?, NULL, NULL, ?, ?, ?, ?)`)
      .run(
        saleId, o.branch_id, docNo, ctx.app.device.id, shift ? shift.id : null, o.customer_id, ctx.userId,
        now, today, grossTotal, discTotal, taxTotal, netTotal, netTotal, netTotal, costTotal, rxId,
        `Online Order ${o.order_no}`, now, now
      );

    if (rxId) {
      const rxPhoto = o.rx_image_data && /^data:image\/(png|jpeg|webp);base64,/.test(o.rx_image_data) && o.rx_image_data.length <= 1500000
        ? o.rx_image_data : null;
      db.prepare(`INSERT INTO prescriptions (id, branch_id, sale_id, patient_name, patient_cnic, patient_phone, patient_address,
          doctor_name, doctor_pmdc, doctor_clinic, rx_number, rx_date, photo, notes, user_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, NULL, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?, ?, ?)`)
        .run(
          rxId, o.branch_id, saleId, o.customer_name, o.customer_phone, o.delivery_address,
          v.text(params, 'doctorName', 'Doctor name', { max: 120 }) || 'Online Verified Prescription',
          o.order_no, today, rxPhoto, o.pharmacist_notes || o.delivery_notes || 'Online pharmacy order', ctx.userId, now, now
        );
    }

    const insLine = db.prepare(`INSERT INTO sale_lines (id, sale_id, branch_id, line_no, product_id, batch_id, unit_id, unit_name, unit_factor, qty, unit_price, list_price,
        gross, discount_bp, discount, bill_discount, tax_bp, tax, net, cost, instructions, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, NULL, ?, ?)`);
    for (const [i, sl] of saleLines.entries()) {
      const l = sl.line;
      const discBp = sl.gross > 0 ? Math.round((sl.discount * 10000) / sl.gross) : 0;
      insLine.run(
        newId(), saleId, o.branch_id, i + 1, l.product_id, sl.batchId, l.unit_id, l.unit_name, l.unit_factor,
        sl.qty, l.unit_price, l.unit_price, sl.gross, discBp, sl.discount, l.tax_rate_bp || 0, sl.tax, sl.net, sl.cost, now, now
      );
      stock.post(db, ctx.actor, {
        branchId: o.branch_id,
        batchId: sl.batchId,
        qty: -sl.qty,
        movement: 'SALE',
        refType: 'sale',
        refId: saleId,
        refNo: docNo,
        at: now,
      });
    }

    db.prepare(`INSERT INTO sale_payments (id, branch_id, sale_id, shift_id, kind, method, amount, reference, user_id, at, updated_at)
      VALUES (?, ?, ?, ?, 'sale', ?, ?, ?, ?, ?, ?)`)
      .run(newId(), o.branch_id, saleId, shift ? shift.id : null, posMethod, netTotal, payRef, ctx.userId, now, now);

    if (o.customer_id) {
      customers.ledgerEntry(db, ctx, { customerId: o.customer_id, branchId: o.branch_id, date: today, type: 'sale', refType: 'sale', refId: saleId, refNo: docNo, debit: netTotal, description: `Online Order ${o.order_no}` });
      customers.ledgerEntry(db, ctx, { customerId: o.customer_id, branchId: o.branch_id, date: today, type: 'sale_payment', refType: 'sale', refId: saleId, refNo: docNo, credit: netTotal, description: `Paid (${posMethod})` });
    }

    db.prepare("UPDATE stock_reservations SET status = 'consumed', updated_at = ? WHERE order_id = ? AND status = 'active'").run(now, o.id);
    db.prepare(`UPDATE online_orders SET status = 'delivered', payment_method = ?, payment_status = 'paid', payment_ref = ?,
        sale_id = ?, delivered_at = ?, updated_at = ? WHERE id = ?`)
      .run(reqMethod, payRef, saleId, now, now, o.id);

    audit.write(db, ctx.actor, {
      module: 'online_orders',
      action: 'approve',
      recordType: 'online_order',
      recordId: o.id,
      summary: `Online order ${o.order_no} completed as bill ${docNo} (${posMethod})`,
      new: { saleId, docNo, netTotal, deliveryFee: o.delivery_fee, paymentMethod: reqMethod },
    });
  })();

  let printed = null;
  if (params.print !== false) {
    const salesSvc = require('./sales');
    printed = await salesSvc.printReceipt(ctx, { id: saleId });
  }
  if (ctx.app && ctx.app.sync) ctx.app.sync.trigger('cloud');
  triggerBridgeAsync(ctx.app);
  return { order: detail(ctx, o.id), saleId, docNo, printed };
}

function cleanPaymentRef(val) {
  return val ? String(val).trim().slice(0, 80) : null;
}

function cancel(ctx, params) {
  const o = loadOrder(ctx, v.id(params, 'id', 'Order'));
  if (o.status === 'delivered' || o.status === 'cancelled') {
    fail('WRONG_STATUS', 'onlineOrders.badState', { status: o.status });
  }
  const reason = v.text(params, 'reason', 'Cancellation reason', { max: 300 });
  if (!reason) invalid('reason', 'onlineOrders.needsReason');
  const now = nowIso();
  ctx.db.transaction(() => {
    ctx.db.prepare("UPDATE stock_reservations SET status = 'released', updated_at = ? WHERE order_id = ? AND status = 'active'").run(now, o.id);
    ctx.db.prepare(`UPDATE online_orders SET status = 'cancelled', cancelled_by = ?, cancelled_at = ?, cancel_reason = ?, updated_at = ? WHERE id = ?`)
      .run(ctx.userId, now, reason, now, o.id);
    audit.write(ctx.db, ctx.actor, {
      module: 'online_orders',
      action: 'delete',
      recordType: 'online_order',
      recordId: o.id,
      summary: `Online order ${o.order_no} cancelled: ${reason}`,
      reason,
    });
  })();
  triggerBridgeAsync(ctx.app);
  return detail(ctx, o.id);
}

function createOrder(ctx, params) {
  const res = storeapi.ingestExternalOrder(ctx.db, ctx.app, ctx.actor, ctx.branchId, { ...params, source: params.source || 'whatsapp' });
  triggerBridgeAsync(ctx.app);
  return detail(ctx, res.id);
}

function bridgeConfig(ctx) {
  const vals = settings.readAll(ctx.db, ctx.branchId).values;
  let lastSummary = null;
  try {
    const raw = ctx.app.localGet('store_last_sync_summary');
    if (raw) lastSummary = JSON.parse(raw);
  } catch (_) {}
  const syncStatus = ctx.app.sync ? ctx.app.sync.status() : null;
  return {
    enabled: vals['store.enabled'],
    websiteUrl: vals['store.websiteUrl'] || '',
    bridgeConfigured: !!vals['store.bridgeToken'],
    autoSync: vals['store.autoSync'],
    deliveryFeeRs: vals['store.deliveryFeeRs'],
    freeDeliveryAboveRs: vals['store.freeDeliveryAboveRs'],
    whatsappNumber: vals['store.whatsappNumber'] || '',
    readTokenPrefix: ctx.app.localGet('store_read_token_prefix') || null,
    hasReadToken: !!ctx.app.localGet('store_read_token_hash'),
    apiPort: syncStatus && syncStatus.lan ? syncStatus.lan.port : null,
    lastSyncAt: ctx.app.localGet('store_last_sync_at') || null,
    lastSyncError: ctx.app.localGet('store_last_sync_error') || null,
    lastSyncSummary: lastSummary,
  };
}

function triggerBridgeAsync(app) {
  if (app && app.sync && typeof app.sync.trigger === 'function') app.sync.trigger('store');
}

function register(define) {
  define('onlineOrders.summary', { perm: 'online_orders.view' }, (ctx) => countsByStatus(ctx.db, ctx.branchId, false));
  define('onlineOrders.list', { perm: 'online_orders.view' }, list);
  define('onlineOrders.get', { perm: 'online_orders.view' }, (ctx, params) => detail(ctx, v.id(params, 'id', 'Order')));
  define('onlineOrders.create', { perm: 'online_orders.edit' }, createOrder);
  define('onlineOrders.updateItems', { perm: 'online_orders.edit' }, updateItems);
  define('onlineOrders.acceptAndPack', { perm: 'online_orders.edit' }, acceptAndPack);
  define('onlineOrders.dispatch', { perm: 'online_orders.approve' }, dispatch);
  define('onlineOrders.complete', { perm: 'online_orders.approve' }, complete);
  define('onlineOrders.cancel', { perm: 'online_orders.approve' }, cancel);

  define('onlineOrders.bridgeConfig', { perm: 'online_orders.view' }, bridgeConfig);
  define('onlineOrders.saveBridge', { perm: 'online_orders.approve' }, (ctx, params) => {
    const scope = 'global';
    const next = {};
    if (params.websiteUrl !== undefined) {
      const u = String(params.websiteUrl || '').trim();
      if (u && !storeBridge.normalizeBaseUrl(u)) invalid('websiteUrl', 'error.invalid', { field: 'Website URL' });
      next['store.websiteUrl'] = u.replace(/\/+$/, '');
    }
    if (params.bridgeToken !== undefined && String(params.bridgeToken).trim()) next['store.bridgeToken'] = String(params.bridgeToken).trim();
    if (params.autoSync !== undefined) next['store.autoSync'] = !!params.autoSync;
    const branchChanges = {};
    if (params.deliveryFeeRs !== undefined) branchChanges['store.deliveryFeeRs'] = v.int(params, 'deliveryFeeRs', 'Delivery fee (Rs)', { fallback: 0, min: 0, max: 10000 });
    if (params.freeDeliveryAboveRs !== undefined) branchChanges['store.freeDeliveryAboveRs'] = v.int(params, 'freeDeliveryAboveRs', 'Free delivery threshold (Rs)', { fallback: 0, min: 0, max: 1000000 });
    if (params.whatsappNumber !== undefined) branchChanges['store.whatsappNumber'] = String(params.whatsappNumber || '').trim().slice(0, 30);

    const now = nowIso();
    const write = (sc, k, val) => {
      const existing = ctx.db.prepare('SELECT id FROM settings WHERE scope = ? AND key = ?').get(sc, k);
      const bId = sc === 'global' ? null : sc;
      if (existing) ctx.db.prepare('UPDATE settings SET value = ?, updated_by = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(val), ctx.userId, now, existing.id);
      else ctx.db.prepare('INSERT INTO settings (id, scope, key, value, branch_id, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(newId(), sc, k, JSON.stringify(val), bId, ctx.userId, now);
    };
    ctx.db.transaction(() => {
      for (const [k, val] of Object.entries(next)) write(scope, k, val);
      for (const [k, val] of Object.entries(branchChanges)) write(ctx.branchId, k, val);
      audit.write(ctx.db, ctx.actor, { module: 'settings', action: 'update', recordType: 'store_bridge', recordId: ctx.branchId, summary: 'Updated online store sync bridge settings' });
    })();
    if (ctx.app && ctx.app.sync && typeof ctx.app.sync.configureStoreAutoSync === 'function') {
      ctx.app.sync.configureStoreAutoSync();
    }
    return bridgeConfig(ctx);
  });
  define('onlineOrders.generateReadToken', { perm: 'online_orders.approve' }, (ctx) => storeapi.generateReadToken(ctx.app, ctx.actor));
  define('onlineOrders.syncNow', { perm: 'online_orders.edit' }, async (ctx) => {
    const cfg = bridgeConfig(ctx);
    if (!cfg.websiteUrl) fail('VALIDATION', 'onlineOrders.syncMissingUrl');
    const res = await storeBridge.runBridgeSync(ctx.app, { branchId: ctx.branchId, actor: ctx.actor });
    if (!res.ok) fail('SYNC_FAILED', 'onlineOrders.syncFailed', { reason: res.reason || 'Unknown error' });
    return res;
  });
}

module.exports = { register, list, detail, countsByStatus };
