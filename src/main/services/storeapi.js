'use strict';
// Storefront public/read-only catalog queries, strict input/file sanitization, token verification, and HTTP handlers.
const crypto = require('crypto');
const { newId, nowIso } = require('../core/ids');
const { fail, invalid } = require('../core/errors');
const pricing = require('../core/pricing');
const docnum = require('../core/docnum');
const audit = require('../core/audit');
const stock = require('../core/stock');
const settings = require('./settings');
const { label } = require('./products');

const MAX_RX_DATA_LEN = 2800000;
const PAYMENT_METHODS = new Set(['cod', 'online', 'easypaisa', 'jazzcash', 'card', 'bank']);

function sha256(text) {
  return crypto.createHash('sha256').update(String(text || '')).digest('hex');
}

function safeHashEqual(rawToken, storedHex) {
  if (!rawToken || !storedHex || storedHex.length !== 64) return false;
  const a = Buffer.from(sha256(rawToken), 'hex');
  const b = Buffer.from(storedHex, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function safeSecretEqual(a, b) {
  if (!a || !b) return false;
  const ha = Buffer.from(sha256(a), 'hex');
  const hb = Buffer.from(sha256(b), 'hex');
  return crypto.timingSafeEqual(ha, hb);
}

function defaultBranchId(db, app) {
  if (app && app.device && app.device.branch_id) return app.device.branch_id;
  const ho = db.prepare('SELECT id FROM branches WHERE active = 1 ORDER BY is_head_office DESC, created_at LIMIT 1').get();
  return ho ? ho.id : null;
}

function cleanText(val, max = 300) {
  if (val === null || val === undefined) return null;
  const s = String(val)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return s ? s.slice(0, max) : null;
}

function sanitizePhone(val) {
  const raw = cleanText(val, 40) || '';
  const plus = raw.startsWith('+');
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;
  return plus ? `+${digits}` : digits;
}

function sanitizeRxUpload(dataUrl, filename) {
  if (!dataUrl) return { data: null, mime: null, filename: null };
  const str = String(dataUrl).trim();
  const match = /^data:(image\/(?:png|jpeg|jpg|webp)|application\/pdf);base64,([A-Za-z0-9+/=\s]+)$/.exec(str);
  if (!match || str.length > MAX_RX_DATA_LEN) invalid('rxImageData', 'error.invalid', { field: 'Prescription file' });
  const mime = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const base64Clean = match[2].replace(/\s+/g, '');
  const safeName = cleanText(filename || 'prescription', 120)?.replace(/[^A-Za-z0-9._-]/g, '_') || 'prescription';
  return { data: `data:${mime};base64,${base64Clean}`, mime, filename: safeName };
}

function generateReadToken(app, actor) {
  const raw = 'mc_ro_' + crypto.randomBytes(24).toString('hex');
  const hash = sha256(raw);
  const prefix = `${raw.slice(0, 14)}...${raw.slice(-4)}`;
  app.localSet('store_read_token_hash', hash);
  app.localSet('store_read_token_prefix', prefix);
  if (actor && app.db) {
    app.db.transaction(() => {
      audit.write(app.db, actor, {
        module: 'settings',
        action: 'create',
        recordType: 'store_token',
        recordId: 'readonly',
        summary: `Generated new read-only store API token (${prefix})`,
      });
    })();
  }
  return { token: raw, prefix };
}

function extractBearer(req) {
  const auth = String(req.headers.authorization || '').trim();
  if (auth.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim();
  return String(req.headers['x-store-token'] || '').trim() || null;
}

function verifyApiToken(app, req) {
  const token = extractBearer(req);
  if (!token) return null;
  const branchId = defaultBranchId(app.db, app);
  const bridgeToken = branchId ? settings.get(app.db, 'store.bridgeToken', branchId) : '';
  if (bridgeToken && safeSecretEqual(token, bridgeToken)) return 'bridge';
  const readHash = app.localGet('store_read_token_hash');
  if (readHash && safeHashEqual(token, readHash)) return 'readonly';
  return null;
}

function shapeCatalogRow(db, branchId, r, unitsByProduct) {
  const mrp = r.mrp_override ?? r.mrp;
  const availableQty = Math.max(0, Number(r.on_hand || 0) - Number(r.reserved_qty || 0));
  const packSize = Math.max(1, Number(r.pack_size || 1));
  const units = (unitsByProduct.get(r.id) || []).map((u) => ({
    id: u.id,
    name: u.name,
    factor: u.factor,
    price: pricing.unitPrice(u, mrp, packSize),
    fixedPrice: u.fixed_price,
  }));
  const reorder = r.b_reorder ?? r.reorder_level ?? packSize * 3;
  return {
    id: r.id,
    sku: r.sku,
    brandName: r.brand_name,
    genericName: r.generic_name || null,
    strength: r.strength || null,
    label: label(r),
    category: r.category_name || 'General Healthcare',
    form: r.form_name || 'Tablet',
    manufacturer: r.manufacturer_name || 'Mediescare Partner',
    drugClass: r.drug_class_name || null,
    storage: r.storage_name || null,
    baseUnit: r.base_unit,
    packUnit: r.pack_unit,
    packSize,
    rxRequired: r.rx_required === 1,
    controlled: r.controlled === 1,
    coldChain: r.cold_chain === 1,
    drapRegNo: r.drap_reg_no || null,
    discountPercent: (r.default_discount_bp || 0) / 100,
    mrp,
    perUnitPrice: pricing.unitPrice({ factor: 1, fixed_price: null }, mrp, packSize),
    units,
    availableQty,
    availableText: availableQty > 0 ? stock.qtyText(availableQty, r) : 'Out of Stock',
    packsAvailable: Math.floor(availableQty / packSize),
    looseAvailable: availableQty % packSize,
    batchCount: Number(r.batch_count || 0),
    nearestExpiry: r.nearest_expiry || null,
    inStock: availableQty > 0,
    stockStatus: availableQty <= 0 ? 'out_of_stock' : availableQty <= reorder ? 'low_stock' : 'in_stock',
    featured: r.online_featured === 1,
    description: r.online_description || r.notes || null,
    usageInstructions: r.online_usage || null,
    precautions: r.online_precautions || null,
    image: r.image || null,
    updatedAt: r.updated_at,
  };
}

function buildCatalogPayload(db, branchId, opts = {}) {
  const bId = branchId || defaultBranchId(db);
  if (!bId) return { products: [], categories: [], total: 0, updatedAt: nowIso() };

  const allUnits = db.prepare('SELECT * FROM product_units WHERE active = 1 AND sellable = 1 ORDER BY factor, sort').all();
  const unitsByProduct = new Map();
  for (const u of allUnits) {
    if (!unitsByProduct.has(u.product_id)) unitsByProduct.set(u.product_id, []);
    unitsByProduct.get(u.product_id).push(u);
  }

  const today = stock.today();
  const rows = db.prepare(`SELECT p.id, p.sku, p.brand_name, p.generic_name, p.strength, p.base_unit, p.pack_unit, p.pack_size,
      p.rx_required, p.controlled, p.cold_chain, p.drap_reg_no, p.default_discount_bp, p.mrp, p.reorder_level,
      p.image, p.notes, p.online_enabled, p.online_featured, p.online_description, p.online_usage, p.online_precautions, p.updated_at,
      fl.name AS form_name, cl.name AS category_name, ml.name AS manufacturer_name, dl.name AS drug_class_name, sl.name AS storage_name,
      pb.mrp_override, pb.reorder_level AS b_reorder,
      COALESCE((SELECT SUM(sb.qty) FROM stock_balances sb WHERE sb.branch_id = @branch AND sb.product_id = p.id), 0) AS on_hand,
      COALESCE((SELECT SUM(sr.qty) FROM stock_reservations sr WHERE sr.branch_id = @branch AND sr.product_id = p.id AND sr.status = 'active'), 0) AS reserved_qty,
      COALESCE((SELECT COUNT(*) FROM stock_balances sb JOIN batches b ON b.id = sb.batch_id
        LEFT JOIN batch_status bs ON bs.branch_id = sb.branch_id AND bs.batch_id = sb.batch_id
        WHERE sb.branch_id = @branch AND sb.product_id = p.id AND sb.qty > 0 AND COALESCE(bs.quarantined, 0) = 0 AND b.expiry_date >= @today), 0) AS batch_count,
      (SELECT MIN(b.expiry_date) FROM stock_balances sb JOIN batches b ON b.id = sb.batch_id
        LEFT JOIN batch_status bs ON bs.branch_id = sb.branch_id AND bs.batch_id = sb.batch_id
        WHERE sb.branch_id = @branch AND sb.product_id = p.id AND sb.qty > 0 AND COALESCE(bs.quarantined, 0) = 0 AND b.expiry_date >= @today) AS nearest_expiry
    FROM products p
    LEFT JOIN lookups fl ON fl.id = p.form_id
    LEFT JOIN lookups cl ON cl.id = p.category_id
    LEFT JOIN lookups ml ON ml.id = p.manufacturer_id
    LEFT JOIN lookups dl ON dl.id = p.drug_class_id
    LEFT JOIN lookups sl ON sl.id = p.storage_id
    LEFT JOIN product_branch pb ON pb.product_id = p.id AND pb.branch_id = @branch
    WHERE p.active = 1 AND p.online_enabled = 1
    ORDER BY p.online_featured DESC, p.brand_name COLLATE NOCASE`).all({ branch: bId, today });

  let items = rows.map((r) => shapeCatalogRow(db, bId, r, unitsByProduct));
  if (opts.q) {
    const q = String(opts.q).trim().toLowerCase();
    items = items.filter((p) =>
      p.brandName.toLowerCase().includes(q) ||
      (p.genericName && p.genericName.toLowerCase().includes(q)) ||
      p.sku.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q)
    );
  }
  if (opts.category) {
    const c = String(opts.category).trim().toLowerCase();
    items = items.filter((p) => p.category.toLowerCase() === c);
  }
  if (opts.form) {
    const f = String(opts.form).trim().toLowerCase();
    items = items.filter((p) => p.form.toLowerCase() === f);
  }
  if (opts.manufacturer) {
    const m = String(opts.manufacturer).trim().toLowerCase();
    items = items.filter((p) => p.manufacturer.toLowerCase() === m);
  }
  if (opts.rx === 'true' || opts.rx === '1') items = items.filter((p) => p.rxRequired);
  if (opts.rx === 'false' || opts.rx === '0') items = items.filter((p) => !p.rxRequired);
  if (opts.inStock === 'true' || opts.inStock === '1') items = items.filter((p) => p.inStock);
  if (opts.featured === 'true' || opts.featured === '1') items = items.filter((p) => p.featured);

  const total = items.length;
  const limit = opts.limit ? Math.min(Math.max(Number(opts.limit) || 100, 1), 1000) : total || 500;
  const offset = Math.max(Number(opts.offset) || 0, 0);
  const sliced = items.slice(offset, offset + limit);

  const categories = [...new Set(items.map((p) => p.category))].sort();
  const forms = [...new Set(items.map((p) => p.form))].sort();
  const manufacturers = [...new Set(items.map((p) => p.manufacturer))].sort();
  const org = db.prepare('SELECT name FROM org LIMIT 1').get();
  const branch = db.prepare('SELECT name, phone, address FROM branches WHERE id = ?').get(bId);
  const vals = settings.readAll(db, bId).values;

  return {
    pharmacy: {
      name: org ? org.name : 'Mediescare Pharmacy',
      branchName: branch ? branch.name : 'Main Branch',
      phone: branch ? branch.phone : null,
      address: branch ? branch.address : null,
      whatsappNumber: vals['store.whatsappNumber'] || (branch ? branch.phone : '') || '',
      deliveryFee: (vals['store.deliveryFeeRs'] || 0) * 100,
      freeDeliveryAbove: (vals['store.freeDeliveryAboveRs'] || 0) * 100,
      currencySymbol: vals['currency.symbol'] || 'Rs',
    },
    categories,
    forms,
    manufacturers,
    products: sliced,
    total,
    updatedAt: nowIso(),
  };
}

function buildProductDetail(db, branchId, id) {
  const catalog = buildCatalogPayload(db, branchId, {});
  const product = catalog.products.find((p) => p.id === id || p.sku.toLowerCase() === String(id || '').toLowerCase());
  if (!product) return null;
  const substitutes = product.genericName
    ? catalog.products.filter((p) => p.id !== product.id && p.genericName && p.genericName.toLowerCase() === product.genericName.toLowerCase()).slice(0, 6)
    : [];
  return { product, substitutes };
}

function nextOnlineOrderNo(db, app, branchId) {
  if (app && app.device) return docnum.next(db, 'ONL', app.device.branch_code, app.device.device_no);
  const br = db.prepare('SELECT code FROM branches WHERE id = ?').get(branchId);
  return docnum.next(db, 'ONL', br ? br.code : 'HO', 1);
}

function nextInquiryNo(db, app, branchId) {
  if (app && app.device) return docnum.next(db, 'INQ', app.device.branch_code, app.device.device_no);
  const br = db.prepare('SELECT code FROM branches WHERE id = ?').get(branchId);
  return docnum.next(db, 'INQ', br ? br.code : 'HO', 1);
}

function ingestExternalOrder(db, app, actor, branchId, payload) {
  const bId = branchId || defaultBranchId(db, app);
  if (!bId) fail('VALIDATION', 'error.invalid', { field: 'Branch' });
  const extId = cleanText(payload.externalId || payload.id, 80);
  if (extId) {
    const existing = db.prepare('SELECT id, order_no, status FROM online_orders WHERE external_id = ?').get(extId);
    if (existing) return { id: existing.id, orderNo: existing.order_no, status: existing.status, duplicate: true };
  }

  const customerName = cleanText(payload.customerName, 120);
  if (!customerName) invalid('customerName', 'error.required', { field: 'Customer name' });
  const customerPhone = sanitizePhone(payload.customerPhone);
  if (!customerPhone) invalid('customerPhone', 'error.invalid', { field: 'Phone number' });
  const whatsappPhone = payload.whatsappPhone ? sanitizePhone(payload.whatsappPhone) || customerPhone : customerPhone;
  const deliveryAddress = cleanText(payload.deliveryAddress, 400);
  if (!deliveryAddress || deliveryAddress.length < 3) invalid('deliveryAddress', 'error.required', { field: 'Delivery address' });

  const rx = sanitizeRxUpload(payload.rxImageData, payload.rxFilename);
  const rawLines = Array.isArray(payload.lines) ? payload.lines : [];
  if (!rawLines.length && !rx.data) invalid('lines', 'onlineOrders.emptyItems');

  const resolvedLines = [];
  for (const [idx, raw] of rawLines.entries()) {
    const prodId = cleanText(raw.productId || raw.id || '', 80);
    const prodSku = cleanText(raw.sku || raw.productId || '', 80);
    if (!prodId && !prodSku) invalid(`lines.${idx}.productId`, 'error.invalid', { field: 'Medicine' });
    const p = db.prepare(`SELECT p.*, pb.mrp_override FROM products p
      LEFT JOIN product_branch pb ON pb.product_id = p.id AND pb.branch_id = ?
      WHERE (p.id = ? OR p.sku = ? COLLATE NOCASE) AND p.active = 1 LIMIT 1`).get(bId, prodId, prodSku);
    if (!p) invalid(`lines.${idx}.productId`, 'error.notFound', { thing: 'medicine' });
    let unit = raw.unitId
      ? db.prepare('SELECT * FROM product_units WHERE id = ? AND product_id = ? AND active = 1').get(String(raw.unitId), p.id)
      : null;
    if (!unit) unit = db.prepare('SELECT * FROM product_units WHERE product_id = ? AND active = 1 ORDER BY factor DESC LIMIT 1').get(p.id);
    if (!unit) invalid(`lines.${idx}.unitId`, 'error.invalid', { field: 'Unit' });
    const qtyUnits = Math.max(1, Math.min(1000, Math.floor(Number(raw.qtyUnits || raw.qty || 1))));
    const mrp = p.mrp_override ?? p.mrp;
    const unitPrice = pricing.unitPrice(unit, mrp, p.pack_size);
    const gross = unitPrice * qtyUnits;
    const discountAmount = Math.round((gross * (p.default_discount_bp || 0)) / 10000);
    const netAmount = gross - discountAmount;
    resolvedLines.push({
      lineNo: resolvedLines.length + 1,
      productId: p.id,
      unitId: unit.id,
      productName: label(p),
      unitName: unit.name,
      unitFactor: unit.factor,
      qtyUnits,
      qtyBase: qtyUnits * unit.factor,
      unitPrice,
      discountAmount,
      netAmount,
      rxRequired: p.rx_required === 1 ? 1 : 0,
    });
  }

  const subtotal = resolvedLines.reduce((s, l) => s + l.netAmount, 0);
  const discountAmount = resolvedLines.reduce((s, l) => s + l.discountAmount, 0);
  const rxRequired = (rx.data || resolvedLines.some((l) => l.rxRequired === 1)) ? 1 : 0;

  const feeSetting = (settings.get(db, 'store.deliveryFeeRs', bId) || 0) * 100;
  const freeAbove = (settings.get(db, 'store.freeDeliveryAboveRs', bId) || 0) * 100;
  let deliveryFee = 0;
  if (resolvedLines.length > 0) {
    deliveryFee = (freeAbove > 0 && subtotal >= freeAbove) ? 0 : feeSetting;
  }
  const total = subtotal + deliveryFee;

  const method = PAYMENT_METHODS.has(payload.paymentMethod) ? payload.paymentMethod : 'cod';
  const paymentRef = cleanText(payload.paymentRef, 80);
  const paymentStatus = method === 'cod' ? 'unpaid' : (paymentRef ? 'pending_verification' : 'unpaid');
  const status = (rxRequired === 1 || rx.data || resolvedLines.length === 0) ? 'under_review' : 'new';
  const source = ['website', 'whatsapp', 'phone'].includes(payload.source) ? payload.source : 'website';

  const now = nowIso();
  const id = newId();
  let orderNo;
  db.transaction(() => {
    orderNo = nextOnlineOrderNo(db, app, bId);
    const cust = db.prepare('SELECT id FROM customers WHERE phone = ? AND active = 1 LIMIT 1').get(customerPhone);
    const placedAt = payload.placedAt && !Number.isNaN(Date.parse(payload.placedAt)) ? new Date(payload.placedAt).toISOString() : now;
    db.prepare(`INSERT INTO online_orders (id, branch_id, order_no, external_id, source, status, customer_id, customer_name, customer_phone,
        whatsapp_phone, delivery_address, delivery_city, delivery_area, delivery_slot, delivery_notes, pharmacist_notes,
        payment_method, payment_status, payment_ref, rx_required, rx_image_data, rx_mime, rx_filename,
        subtotal, discount_amount, delivery_fee, total, placed_at, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(
        id, bId, orderNo, extId || null, source, status, cust ? cust.id : null, customerName, customerPhone,
        whatsappPhone, deliveryAddress, cleanText(payload.deliveryCity, 60), cleanText(payload.deliveryArea, 80),
        cleanText(payload.deliverySlot, 60), cleanText(payload.deliveryNotes, 300), cleanText(payload.pharmacistNotes, 400),
        method, paymentStatus, paymentRef, rxRequired, rx.data, rx.mime, rx.filename,
        subtotal, discountAmount, deliveryFee, total, placedAt, now, now
      );
    const insLine = db.prepare(`INSERT INTO online_order_lines (id, branch_id, order_id, line_no, product_id, unit_id, product_name,
        unit_name, unit_factor, qty_units, qty_base, unit_price, discount_amount, net_amount, rx_required, active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`);
    for (const l of resolvedLines) {
      insLine.run(newId(), bId, id, l.lineNo, l.productId, l.unitId, l.productName, l.unitName, l.unitFactor,
        l.qtyUnits, l.qtyBase, l.unitPrice, l.discountAmount, l.netAmount, l.rxRequired, now, now);
    }
    audit.write(db, actor || { userId: null, username: 'store-api', branchId: bId, deviceId: app && app.device ? app.device.id : null }, {
      module: 'online_orders',
      action: 'create',
      recordType: 'online_order',
      recordId: id,
      summary: `Online order ${orderNo} received (${customerName}, ${resolvedLines.length} item(s)${rx.data ? ', Rx attached' : ''})`,
    });
  })();

  return { id, orderNo, status, duplicate: false };
}

function ingestExternalInquiry(db, app, actor, branchId, payload) {
  const bId = branchId || defaultBranchId(db, app);
  if (!bId) fail('VALIDATION', 'error.invalid', { field: 'Branch' });
  const extId = cleanText(payload.externalId || payload.id, 80);
  if (extId) {
    const existing = db.prepare('SELECT id, inquiry_no, status FROM customer_inquiries WHERE external_id = ?').get(extId);
    if (existing) return { id: existing.id, inquiryNo: existing.inquiry_no, status: existing.status, duplicate: true };
  }

  let firstName = cleanText(payload.firstName, 80);
  let lastName = cleanText(payload.lastName, 80);
  const fullFallback = cleanText(payload.customerName, 160);
  if (!firstName && fullFallback) {
    const parts = fullFallback.split(' ');
    firstName = parts[0] || 'Customer';
    lastName = lastName || parts.slice(1).join(' ') || '-';
  }
  if (!firstName) invalid('firstName', 'error.required', { field: 'First name' });
  if (!lastName) lastName = '-';
  const customerName = fullFallback || `${firstName}${lastName && lastName !== '-' ? ` ${lastName}` : ''}`;

  const email = cleanText(payload.email, 160);
  const phone = sanitizePhone(payload.phone || payload.customerPhone);
  if (!phone) invalid('phone', 'error.invalid', { field: 'Phone number' });
  const message = cleanText(payload.message, 2000);
  if (!message) invalid('message', 'error.required', { field: 'Message' });

  const source = ['website', 'whatsapp', 'phone', 'walkin'].includes(payload.source) ? payload.source : 'website';
  const status = ['new', 'in_progress', 'resolved', 'archived'].includes(payload.status) ? payload.status : 'new';
  const now = nowIso();
  const submittedAt = payload.createdAt && !Number.isNaN(Date.parse(payload.createdAt))
    ? new Date(payload.createdAt).toISOString()
    : now;

  const id = newId();
  let inquiryNo;
  db.transaction(() => {
    inquiryNo = nextInquiryNo(db, app, bId);
    const cust = db.prepare('SELECT id FROM customers WHERE phone = ? AND active = 1 LIMIT 1').get(phone);
    db.prepare(`INSERT INTO customer_inquiries (
        id, branch_id, inquiry_no, external_id, source, status,
        first_name, last_name, customer_name, email, phone, message,
        staff_notes, response_text, replied_via, customer_id, submitted_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(
        id, bId, inquiryNo, extId || null, source, status,
        firstName, lastName, customerName, email ? email.toLowerCase() : null, phone, message,
        cleanText(payload.staffNotes, 1500), cleanText(payload.responseText || payload.staffNotes, 1500),
        payload.repliedVia || null, cust ? cust.id : null, submittedAt, now, now
      );
    audit.write(db, actor || { userId: null, username: 'store-api', branchId: bId, deviceId: app && app.device ? app.device.id : null }, {
      module: 'customer_inquiries',
      action: 'create',
      recordType: 'customer_inquiry',
      recordId: id,
      summary: `Customer inquiry ${inquiryNo} received (${customerName})`,
    });
  })();

  return { id, inquiryNo, status, duplicate: false };
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'content-type': 'application/json',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
  });
  res.end(body);
}

async function handleHttpRequest(app, req, res, url, readBody) {
  const path = url.pathname;
  if (!path.startsWith('/api/store')) return false;

  const tokenRole = verifyApiToken(app, req);
  if (!tokenRole) {
    sendJson(res, 401, { code: 'UNAUTHORISED', error: 'Missing or invalid storefront API token.' });
    return true;
  }

  // Strictly block any mutation with read-only API token.
  if (req.method !== 'GET' && tokenRole === 'readonly') {
    sendJson(res, 403, { code: 'READ_ONLY_TOKEN', error: 'Read-only API token cannot modify Mediescare data.' });
    return true;
  }

  const branchId = defaultBranchId(app.db, app);

  if (req.method === 'GET' && path === '/api/store/health') {
    const org = app.db.prepare('SELECT name FROM org LIMIT 1').get();
    const branch = branchId ? app.db.prepare('SELECT name FROM branches WHERE id = ?').get(branchId) : null;
    sendJson(res, 200, {
      ok: true,
      mode: tokenRole,
      pharmacyName: org ? org.name : 'Mediescare Pharmacy',
      branchName: branch ? branch.name : 'Main Branch',
      serverTime: nowIso(),
    });
    return true;
  }

  if (req.method === 'GET' && path === '/api/store/categories') {
    const payload = buildCatalogPayload(app.db, branchId, {});
    sendJson(res, 200, {
      categories: payload.categories,
      forms: payload.forms,
      manufacturers: payload.manufacturers,
      updatedAt: payload.updatedAt,
    });
    return true;
  }

  if (req.method === 'GET' && path === '/api/store/catalog') {
    const sp = url.searchParams;
    const payload = buildCatalogPayload(app.db, branchId, {
      q: sp.get('q'),
      category: sp.get('category'),
      form: sp.get('form'),
      manufacturer: sp.get('manufacturer'),
      rx: sp.get('rx'),
      inStock: sp.get('inStock'),
      featured: sp.get('featured'),
      limit: sp.get('limit'),
      offset: sp.get('offset'),
    });
    sendJson(res, 200, payload);
    return true;
  }

  if (req.method === 'GET' && path.startsWith('/api/store/catalog/')) {
    const id = decodeURIComponent(path.slice('/api/store/catalog/'.length));
    const detail = buildProductDetail(app.db, branchId, id);
    if (!detail) {
      sendJson(res, 404, { code: 'NOT_FOUND', error: 'Product not found.' });
      return true;
    }
    sendJson(res, 200, detail);
    return true;
  }

  if (req.method === 'POST' && path === '/api/store/orders') {
    try {
      const body = await readBody();
      const created = ingestExternalOrder(app.db, app, { userId: null, username: 'website-bridge', branchId, deviceId: app.device ? app.device.id : null }, branchId, body || {});
      sendJson(res, created.duplicate ? 200 : 201, { ok: true, ...created });
    } catch (err) {
      sendJson(res, 400, { code: err.code || 'VALIDATION', error: err.message });
    }
    return true;
  }

  if (req.method === 'POST' && path === '/api/store/inquiries') {
    try {
      const body = await readBody();
      const created = ingestExternalInquiry(app.db, app, { userId: null, username: 'website-bridge', branchId, deviceId: app.device ? app.device.id : null }, branchId, body || {});
      sendJson(res, created.duplicate ? 200 : 201, { ok: true, ...created });
    } catch (err) {
      sendJson(res, 400, { code: err.code || 'VALIDATION', error: err.message });
    }
    return true;
  }

  sendJson(res, 404, { code: 'NOT_FOUND', error: 'Unknown store endpoint.' });
  return true;
}

module.exports = {
  sha256,
  cleanText,
  sanitizePhone,
  sanitizeRxUpload,
  generateReadToken,
  verifyApiToken,
  buildCatalogPayload,
  buildProductDetail,
  ingestExternalOrder,
  ingestExternalInquiry,
  handleHttpRequest,
  defaultBranchId,
};
