import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { DEFAULT_PHARMACY } from './seed.js';
import { DUMMY_PRODUCTS, isTempDummyCatalogEnabled } from './dummyCatalog.js';
import {
  cleanText,
  sanitizePhone,
  normalizePhoneKey,
  sanitizeRxUpload,
  validatePaymentMethod,
  validateDeliverySlot,
  getProductSlug,
} from './validate.js';
import { buildWhatsappOrderUrl } from './whatsapp.js';

const STORE_FILE = process.env.VERCEL
  ? '/tmp/mediescare-store.json'
  : path.join(process.cwd(), 'data', 'store.json');

let memoryStore = null;
let tursoInitialized = false;

function getTursoConfig() {
  const url = String(process.env.TURSO_DATABASE_URL || process.env.TURSO_URL || '').trim();
  const token = String(process.env.TURSO_AUTH_TOKEN || process.env.TURSO_TOKEN || '').trim();
  return { url, token };
}

function hasTurso() {
  const { url, token } = getTursoConfig();
  return Boolean(url && token);
}

function tursoHttpUrl() {
  return getTursoConfig().url.replace(/^libsql:\/\//, 'https://').replace(/\/+$/, '');
}

async function tursoPipeline(requests) {
  const { token } = getTursoConfig();
  const res = await fetch(`${tursoHttpUrl()}/v2/pipeline`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ requests }),
    cache: 'no-store',
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Turso HTTP ${res.status}: ${text}`);
  const parsed = JSON.parse(text);
  for (const r of parsed.results || []) {
    if (r.type === 'error') throw new Error(r.error?.message || 'Turso SQL error');
  }
  return parsed.results || [];
}

function tursoArg(val) {
  if (val === null || val === undefined) return { type: 'null' };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { type: 'integer', value: String(val) } : { type: 'float', value: val };
  }
  if (typeof val === 'boolean') return { type: 'integer', value: val ? '1' : '0' };
  return { type: 'text', value: String(val) };
}

function tursoRows(result) {
  const ok = result?.response?.result;
  if (!ok || !ok.cols || !ok.rows) return [];
  const cols = ok.cols.map((c) => c.name);
  return ok.rows.map((row) => {
    const obj = {};
    cols.forEach((c, idx) => {
      const cell = row[idx];
      if (!cell || cell.type === 'null') obj[c] = null;
      else if (cell.type === 'integer') obj[c] = Number(cell.value);
      else if (cell.type === 'float') obj[c] = Number(cell.value);
      else obj[c] = cell.value;
    });
    return obj;
  });
}

async function ensureTursoSchema() {
  if (tursoInitialized) return;
  await tursoPipeline([
    {
      type: 'execute',
      stmt: {
        sql: `CREATE TABLE IF NOT EXISTS store_meta (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`,
      },
    },
    {
      type: 'execute',
      stmt: {
        sql: `CREATE TABLE IF NOT EXISTS catalog_products (
          id TEXT PRIMARY KEY,
          sku TEXT NOT NULL,
          brand_name TEXT NOT NULL,
          generic_name TEXT,
          category TEXT NOT NULL,
          form TEXT NOT NULL,
          manufacturer TEXT NOT NULL,
          rx_required INTEGER NOT NULL DEFAULT 0,
          in_stock INTEGER NOT NULL DEFAULT 0,
          featured INTEGER NOT NULL DEFAULT 0,
          mrp INTEGER NOT NULL DEFAULT 0,
          payload TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`,
      },
    },
    {
      type: 'execute',
      stmt: {
        sql: `CREATE TABLE IF NOT EXISTS online_orders (
          id TEXT PRIMARY KEY,
          order_no TEXT NOT NULL,
          customer_phone TEXT NOT NULL,
          phone_key TEXT NOT NULL,
          status TEXT NOT NULL,
          payload TEXT NOT NULL,
          placed_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`,
      },
    },
    {
      type: 'execute',
      stmt: {
        sql: `CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL UNIQUE COLLATE NOCASE,
          password_hash TEXT,
          google_id TEXT UNIQUE,
          full_name TEXT NOT NULL,
          phone TEXT,
          whatsapp_phone TEXT,
          delivery_address TEXT,
          city TEXT,
          area TEXT,
          avatar_url TEXT,
          auth_provider TEXT NOT NULL DEFAULT 'email',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`,
      },
    },
    {
      type: 'execute',
      stmt: {
        sql: `CREATE TABLE IF NOT EXISTS medicine_reminders (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          medicine_name TEXT NOT NULL,
          dosage TEXT,
          frequency TEXT NOT NULL,
          schedule_time TEXT NOT NULL,
          next_refill_date TEXT,
          notes TEXT,
          active INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`,
      },
    },
    {
      type: 'execute',
      stmt: {
        sql: `CREATE TABLE IF NOT EXISTS medicine_subscriptions (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          product_id TEXT NOT NULL,
          unit_id TEXT NOT NULL,
          product_name TEXT NOT NULL,
          unit_name TEXT NOT NULL,
          qty_units INTEGER NOT NULL,
          unit_price INTEGER NOT NULL,
          interval_days INTEGER NOT NULL,
          next_delivery_date TEXT NOT NULL,
          delivery_address TEXT NOT NULL,
          delivery_slot TEXT NOT NULL,
          payment_method TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'active',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`,
      },
    },
    {
      type: 'execute',
      stmt: {
        sql: `CREATE TABLE IF NOT EXISTS contact_messages (
          id TEXT PRIMARY KEY,
          user_id TEXT,
          first_name TEXT NOT NULL,
          last_name TEXT NOT NULL,
          email TEXT NOT NULL,
          phone TEXT NOT NULL,
          message TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'new',
          staff_notes TEXT,
          replied_via TEXT,
          replied_at TEXT,
          pos_inquiry_no TEXT,
          pos_synced_at TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT
        )`,
      },
    },
    { type: 'close' },
  ]);
  for (const sql of [
    'ALTER TABLE users ADD COLUMN avatar_url TEXT',
    'ALTER TABLE contact_messages ADD COLUMN user_id TEXT',
    "ALTER TABLE contact_messages ADD COLUMN status TEXT NOT NULL DEFAULT 'new'",
    'ALTER TABLE contact_messages ADD COLUMN staff_notes TEXT',
    'ALTER TABLE contact_messages ADD COLUMN replied_via TEXT',
    'ALTER TABLE contact_messages ADD COLUMN replied_at TEXT',
    'ALTER TABLE contact_messages ADD COLUMN pos_inquiry_no TEXT',
    'ALTER TABLE contact_messages ADD COLUMN pos_synced_at TEXT',
    'ALTER TABLE contact_messages ADD COLUMN updated_at TEXT',
  ]) {
    await tursoPipeline([{ type: 'execute', stmt: { sql } }, { type: 'close' }]).catch(() => {});
  }
  tursoInitialized = true;
}

function defaultState() {
  return {
    pharmacy: { ...DEFAULT_PHARMACY },
    products: [],
    orders: [],
    users: [],
    reminders: [],
    subscriptions: [],
    contacts: [],
    lastBridgeSyncAt: null,
  };
}

function readFileStore() {
  if (memoryStore) return memoryStore;
  try {
    if (fs.existsSync(STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
      if (parsed && Array.isArray(parsed.products)) {
        memoryStore = {
          pharmacy: { ...DEFAULT_PHARMACY, ...(parsed.pharmacy || {}) },
          products: parsed.products,
          orders: Array.isArray(parsed.orders) ? parsed.orders : [],
          users: Array.isArray(parsed.users) ? parsed.users : [],
          reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
          subscriptions: Array.isArray(parsed.subscriptions) ? parsed.subscriptions : [],
          contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
          lastBridgeSyncAt: parsed.lastBridgeSyncAt || null,
        };
        return memoryStore;
      }
    }
  } catch (_) {}
  memoryStore = defaultState();
  return memoryStore;
}

function writeFileStore(state) {
  memoryStore = state;
  try {
    fs.mkdirSync(path.dirname(STORE_FILE), { recursive: true });
    fs.writeFileSync(STORE_FILE, JSON.stringify(state, null, 2), 'utf8');
  } catch (_) {}
}

function mergeTempDummyProducts(store) {
  if (!isTempDummyCatalogEnabled()) return store;
  const existing = Array.isArray(store.products) ? store.products : [];
  const seenIds = new Set(existing.map((p) => String(p.id || '').toLowerCase()));
  const seenLabels = new Set(existing.map((p) => String(p.label || '').trim().toLowerCase()));
  const extras = DUMMY_PRODUCTS.filter(
    (d) => !seenIds.has(d.id.toLowerCase()) && !seenLabels.has(d.label.toLowerCase())
  );
  return {
    ...store,
    products: [...existing, ...extras],
  };
}

async function readStore() {
  if (hasTurso()) {
    await ensureTursoSchema();
    const res = await tursoPipeline([
      { type: 'execute', stmt: { sql: 'SELECT key, value FROM store_meta' } },
      { type: 'execute', stmt: { sql: 'SELECT payload FROM catalog_products' } },
      { type: 'execute', stmt: { sql: 'SELECT payload FROM online_orders ORDER BY placed_at DESC' } },
      { type: 'close' },
    ]);
    const metaMap = Object.fromEntries(tursoRows(res[0]).map((r) => [r.key, JSON.parse(r.value)]));
    const products = tursoRows(res[1]).map((r) => JSON.parse(r.payload));
    const orders = tursoRows(res[2]).map((r) => JSON.parse(r.payload));
    return mergeTempDummyProducts({
      pharmacy: { ...DEFAULT_PHARMACY, ...(metaMap.pharmacy || {}) },
      products,
      orders,
      lastBridgeSyncAt: metaMap.lastBridgeSyncAt || null,
    });
  }
  return mergeTempDummyProducts(readFileStore());
}

// Optional direct pull from live Mediescare Read-Only Storefront API if configured & reachable
async function tryRefreshFromReadOnlyApi(store) {
  const apiUrl = String(process.env.MEDIESCARE_API_URL || '').trim().replace(/\/+$/, '');
  const readToken = String(process.env.MEDIESCARE_READ_TOKEN || '').trim();
  if (!apiUrl || !readToken) return store;
  try {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), 3500);
    const res = await fetch(`${apiUrl}/api/store/catalog`, {
      headers: { authorization: `Bearer ${readToken}` },
      signal: ac.signal,
      cache: 'no-store',
    });
    clearTimeout(t);
    if (!res.ok) return store;
    const data = await res.json();
    if (Array.isArray(data.products)) {
      store = {
        ...store,
        pharmacy: data.pharmacy ? { ...store.pharmacy, ...data.pharmacy } : store.pharmacy,
        products: data.products,
        lastBridgeSyncAt: data.updatedAt || store.lastBridgeSyncAt,
      };
    }
  } catch (_) {}
  return store;
}

export async function getCatalog(filters = {}) {
  const store = await tryRefreshFromReadOnlyApi(await readStore());
  const q = cleanText(filters.q, 80).toLowerCase();
  const category = cleanText(filters.category, 80).toLowerCase();
  const form = cleanText(filters.form, 50).toLowerCase();
  const manufacturer = cleanText(filters.manufacturer, 80).toLowerCase();
  const rx = cleanText(filters.rx, 10).toLowerCase();
  const inStock = cleanText(filters.inStock, 10).toLowerCase();
  const featured = cleanText(filters.featured, 10).toLowerCase();
  const minRs = filters.minPriceRs !== undefined && filters.minPriceRs !== '' ? Number(filters.minPriceRs) : null;
  const maxRs = filters.maxPriceRs !== undefined && filters.maxPriceRs !== '' ? Number(filters.maxPriceRs) : null;

  let items = [...store.products];

  const categories = [...new Set(store.products.map((p) => p.category).filter(Boolean))].sort();
  const forms = [...new Set(store.products.map((p) => p.form).filter(Boolean))].sort();
  const manufacturers = [...new Set(store.products.map((p) => p.manufacturer).filter(Boolean))].sort();

  const stats = {
    totalProducts: store.products.length,
    inStockProducts: store.products.filter((p) => p.inStock && p.availableQty > 0).length,
    outOfStockProducts: store.products.filter((p) => !p.inStock || p.availableQty <= 0).length,
    rxProducts: store.products.filter((p) => p.rxRequired).length,
    coldChainProducts: store.products.filter((p) => p.coldChain).length,
    totalAvailableUnits: store.products.reduce((s, p) => s + Math.max(0, Number(p.availableQty || 0)), 0),
  };

  if (q) {
    items = items.filter((p) =>
      p.brandName.toLowerCase().includes(q) ||
      (p.genericName && p.genericName.toLowerCase().includes(q)) ||
      (p.category && p.category.toLowerCase().includes(q)) ||
      (p.manufacturer && p.manufacturer.toLowerCase().includes(q)) ||
      (p.form && p.form.toLowerCase().includes(q)) ||
      (p.sku && p.sku.toLowerCase().includes(q))
    );
  }
  if (category && category !== 'all') items = items.filter((p) => (p.category || '').toLowerCase() === category);
  if (form && form !== 'all') items = items.filter((p) => (p.form || '').toLowerCase() === form);
  if (manufacturer && manufacturer !== 'all') items = items.filter((p) => (p.manufacturer || '').toLowerCase() === manufacturer);
  if (rx === 'rx' || rx === 'true' || rx === '1') items = items.filter((p) => p.rxRequired);
  if (rx === 'otc' || rx === 'false' || rx === '0') items = items.filter((p) => !p.rxRequired);
  if (inStock === 'true' || inStock === '1') items = items.filter((p) => p.inStock && p.availableQty > 0);
  if (featured === 'true' || featured === '1') items = items.filter((p) => p.featured);
  if (minRs !== null && !Number.isNaN(minRs)) items = items.filter((p) => p.mrp >= Math.round(minRs * 100));
  if (maxRs !== null && !Number.isNaN(maxRs)) items = items.filter((p) => p.mrp <= Math.round(maxRs * 100));

  const sort = cleanText(filters.sort, 20);
  if (sort === 'price_asc') items.sort((a, b) => a.mrp - b.mrp);
  else if (sort === 'price_desc') items.sort((a, b) => b.mrp - a.mrp);
  else if (sort === 'name') items.sort((a, b) => a.brandName.localeCompare(b.brandName));
  else items.sort((a, b) => Number(b.inStock) - Number(a.inStock) || Number(b.featured) - Number(a.featured) || a.brandName.localeCompare(b.brandName));

  return {
    pharmacy: store.pharmacy,
    categories,
    forms,
    manufacturers,
    products: items,
    total: items.length,
    stats,
    synced: Boolean(store.lastBridgeSyncAt),
    lastBridgeSyncAt: store.lastBridgeSyncAt,
  };
}

export async function getProductWithSubstitutes(idOrSku) {
  const store = await tryRefreshFromReadOnlyApi(await readStore());
  const key = decodeURIComponent(String(idOrSku || '')).trim().toLowerCase();
  const product = store.products.find(
    (p) => p.id.toLowerCase() === key || p.sku.toLowerCase() === key || getProductSlug(p) === key
  );
  if (!product) return null;
  const substitutes = product.genericName
    ? store.products.filter(
      (p) => p.id !== product.id && p.genericName && p.genericName.toLowerCase() === product.genericName.toLowerCase()
    ).slice(0, 6)
    : [];
  return { pharmacy: store.pharmacy, product, substitutes };
}

export async function createOrder(payload = {}) {
  const store = await readStore();
  const customerName = cleanText(payload.customerName, 120);
  if (!customerName || customerName.length < 2) {
    return { error: 'Please enter your full name.', field: 'customerName' };
  }
  const customerPhone = sanitizePhone(payload.customerPhone);
  if (!customerPhone) {
    return { error: 'Please enter a valid contact phone number (7 to 15 digits).', field: 'customerPhone' };
  }
  const whatsappPhone = payload.whatsappPhone ? sanitizePhone(payload.whatsappPhone) || customerPhone : customerPhone;
  const deliveryAddress = cleanText(payload.deliveryAddress, 400);
  if (!deliveryAddress || deliveryAddress.length < 5) {
    return { error: 'Please provide your complete street/house delivery address.', field: 'deliveryAddress' };
  }

  const rx = sanitizeRxUpload(payload.rxImageData, payload.rxFilename);
  if (rx.error) return { error: rx.error, field: 'rxImageData' };

  const rawLines = Array.isArray(payload.lines) ? payload.lines : [];
  if (!rawLines.length && !rx.data) {
    return { error: 'Your cart is empty. Add medicines or upload a prescription to place an order.', field: 'lines' };
  }

  const resolvedLines = [];
  for (const item of rawLines) {
    const pid = cleanText(item.productId || item.id, 80);
    const product = store.products.find((p) => p.id === pid || p.sku === pid);
    if (!product) return { error: `Selected product (${pid}) is no longer in the active POS catalog.`, field: 'lines' };
    if (!product.inStock || product.availableQty <= 0) {
      return { error: `${product.label} is currently Out of Stock.`, field: 'lines' };
    }
    const qtyUnits = Math.max(1, Math.min(100, Math.floor(Number(item.qtyUnits || item.qty || 1))));
    const unit = (product.units || []).find((u) => u.id === item.unitId)
      || (product.units || [])[0]
      || { id: `${product.id}-default`, name: product.packUnit, factor: product.packSize || 1, price: product.mrp };
    if (qtyUnits * unit.factor > product.availableQty) {
      return { error: `Requested quantity for ${product.label} exceeds available POS inventory (${product.availableQty} ${product.baseUnit}(s)).`, field: 'lines' };
    }
    const gross = unit.price * qtyUnits;
    const discountAmount = Math.round((gross * (product.discountPercent || 0)) / 100);
    const netAmount = gross - discountAmount;
    resolvedLines.push({
      productId: product.id,
      sku: product.sku,
      unitId: unit.id,
      productName: product.label,
      unitName: unit.name,
      unitFactor: unit.factor,
      qtyUnits,
      unitPrice: unit.price,
      discountAmount,
      netAmount,
      rxRequired: Boolean(product.rxRequired),
    });
  }

  const rxRequired = Boolean(rx.data || resolvedLines.some((l) => l.rxRequired));
  if (rxRequired && !rx.data && !payload.allowRxFollowUp) {
    return { error: 'Your cart contains prescription-only (Rx) medicines. Please attach your doctor prescription photo or PDF.', field: 'rxImageData' };
  }

  const subtotal = resolvedLines.reduce((sum, l) => sum + l.netAmount, 0);
  const discountAmount = resolvedLines.reduce((sum, l) => sum + l.discountAmount, 0);
  const pharmacy = store.pharmacy || DEFAULT_PHARMACY;
  let deliveryFee = 0;
  if (resolvedLines.length > 0) {
    deliveryFee = (pharmacy.freeDeliveryAbove > 0 && subtotal >= pharmacy.freeDeliveryAbove)
      ? 0
      : (pharmacy.deliveryFee ?? 0);
  }
  const total = subtotal + deliveryFee;

  const now = new Date().toISOString();
  const id = `ord_${crypto.randomUUID()}`;
  const randomCode = crypto.randomBytes(3).toString('hex').toUpperCase();
  const orderNo = `MC-${new Date().getFullYear().toString().slice(-2)}${String(new Date().getMonth() + 1).padStart(2, '0')}-${randomCode}`;

  const order = {
    id,
    externalId: id,
    userId: cleanText(payload.userId, 80) || null,
    orderNo,
    posOrderNo: null,
    source: 'website',
    status: rxRequired ? 'under_review' : 'new',
    customerName,
    customerPhone,
    whatsappPhone,
    phoneKey: normalizePhoneKey(customerPhone),
    deliveryAddress,
    deliveryCity: cleanText(payload.deliveryCity, 60) || '',
    deliveryArea: cleanText(payload.deliveryArea, 80),
    deliverySlot: validateDeliverySlot(payload.deliverySlot),
    deliveryNotes: cleanText(payload.deliveryNotes, 300),
    pharmacistNotes: cleanText(payload.pharmacistNotes, 400),
    paymentMethod: validatePaymentMethod(payload.paymentMethod),
    paymentRef: cleanText(payload.paymentRef, 80),
    paymentStatus: 'unpaid',
    rxRequired,
    rxImageData: rx.data,
    rxMime: rx.mime,
    rxFilename: rx.filename,
    subtotal,
    discountAmount,
    deliveryFee,
    total,
    lines: resolvedLines,
    riderName: null,
    riderPhone: null,
    trackingRef: null,
    cancelReason: null,
    placedAt: now,
    packedAt: null,
    dispatchedAt: null,
    deliveredAt: null,
    cancelledAt: null,
    updatedAt: now,
    posSyncedAt: null,
  };

  if (hasTurso()) {
    await ensureTursoSchema();
    await tursoPipeline([
      {
        type: 'execute',
        stmt: {
          sql: 'INSERT INTO online_orders (id, order_no, customer_phone, phone_key, status, payload, placed_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          args: [
            tursoArg(order.id), tursoArg(order.orderNo), tursoArg(order.customerPhone), tursoArg(order.phoneKey),
            tursoArg(order.status), tursoArg(JSON.stringify(order)), tursoArg(order.placedAt), tursoArg(order.updatedAt),
          ],
        },
      },
      { type: 'close' },
    ]);
  } else {
    const fileStore = readFileStore();
    fileStore.orders.unshift(order);
    writeFileStore(fileStore);
  }

  // Optional direct push to MEDIESCARE_API_URL if reachable
  const apiUrl = String(process.env.MEDIESCARE_API_URL || '').trim().replace(/\/+$/, '');
  const bridgeSecret = String(process.env.STORE_BRIDGE_TOKEN || '').trim();
  if (apiUrl && bridgeSecret) {
    fetch(`${apiUrl}/api/store/orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${bridgeSecret}` },
      body: JSON.stringify(order),
    }).catch(() => {});
  }

  const whatsappUrl = buildWhatsappOrderUrl({ pharmacyPhone: '923333975565', order });
  return {
    order: sanitizePublicOrder(order),
    whatsappUrl,
  };
}

export function sanitizePublicOrder(o) {
  return {
    id: o.id,
    orderNo: o.posOrderNo || o.orderNo,
    websiteOrderNo: o.orderNo,
    status: o.status,
    customerName: o.customerName,
    customerPhone: o.customerPhone,
    deliveryAddress: o.deliveryAddress,
    deliverySlot: o.deliverySlot,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    rxRequired: Boolean(o.rxRequired),
    hasRxAttachment: Boolean(o.rxImageData),
    rxFilename: o.rxFilename,
    pharmacistNotes: o.pharmacistNotes || null,
    subtotal: o.subtotal,
    discountAmount: o.discountAmount,
    deliveryFee: o.deliveryFee,
    total: o.total,
    lines: (o.lines || []).map((l) => ({
      productId: l.productId,
      productName: l.productName,
      unitName: l.unitName,
      qtyUnits: l.qtyUnits,
      unitPrice: l.unitPrice,
      netAmount: l.netAmount,
    })),
    riderName: o.riderName || null,
    riderPhone: o.riderPhone || null,
    trackingRef: o.trackingRef || null,
    cancelReason: o.cancelReason || null,
    placedAt: o.placedAt,
    rxVerifiedAt: o.rxVerifiedAt || null,
    packedAt: o.packedAt || null,
    dispatchedAt: o.dispatchedAt || null,
    deliveredAt: o.deliveredAt || null,
    cancelledAt: o.cancelledAt || null,
    updatedAt: o.updatedAt,
  };
}

export async function trackOrders(query) {
  const q = cleanText(query, 80);
  if (!q || q.length < 3) return [];
  const store = await readStore();
  const qUpper = q.toUpperCase();
  const phoneKey = normalizePhoneKey(q);

  const matches = store.orders.filter((o) =>
    o.orderNo.toUpperCase() === qUpper ||
    (o.posOrderNo && o.posOrderNo.toUpperCase() === qUpper) ||
    (o.trackingRef && o.trackingRef.toUpperCase() === qUpper) ||
    (phoneKey.length >= 7 && o.phoneKey === phoneKey)
  );
  return matches.map(sanitizePublicOrder);
}

export function verifyBridgeSecret(headerValue) {
  const configured = String(process.env.STORE_BRIDGE_TOKEN || '').trim();
  if (!configured) return false;
  const raw = String(headerValue || '').trim();
  const provided = raw.toLowerCase().startsWith('bearer ') ? raw.slice(7).trim() : raw;
  if (!provided) return false;
  const a = crypto.createHash('sha256').update(configured).digest();
  const b = crypto.createHash('sha256').update(provided).digest();
  return crypto.timingSafeEqual(a, b);
}

function mapContactRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id || row.userId || null,
    firstName: row.first_name || row.firstName || '',
    lastName: row.last_name || row.lastName || '',
    email: row.email || '',
    phone: row.phone || '',
    message: row.message || '',
    status: row.status || 'new',
    staffNotes: row.staff_notes ?? row.staffNotes ?? null,
    repliedVia: row.replied_via ?? row.repliedVia ?? null,
    repliedAt: row.replied_at ?? row.repliedAt ?? null,
    posInquiryNo: row.pos_inquiry_no ?? row.posInquiryNo ?? null,
    posSyncedAt: row.pos_synced_at ?? row.posSyncedAt ?? null,
    createdAt: row.created_at || row.createdAt || null,
    updatedAt: row.updated_at || row.updatedAt || row.created_at || row.createdAt || null,
  };
}

export function sanitizePublicInquiry(c) {
  if (!c) return null;
  return {
    id: c.id,
    inquiryNo: c.posInquiryNo || c.id,
    firstName: c.firstName,
    lastName: c.lastName,
    email: c.email,
    phone: c.phone,
    message: c.message,
    status: c.status || 'new',
    staffNotes: c.staffNotes || null,
    repliedVia: c.repliedVia || null,
    repliedAt: c.repliedAt || null,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt || c.createdAt,
  };
}

export async function applyBridgeSync(body = {}) {
  const store = await readStore();
  const now = new Date().toISOString();

  if (hasTurso()) {
    await ensureTursoSchema();
    const contactRes = await tursoPipeline([
      { type: 'execute', stmt: { sql: 'SELECT * FROM contact_messages ORDER BY created_at DESC' } },
      { type: 'close' },
    ]);
    store.contacts = tursoRows(contactRes[0]).map(mapContactRow);
  } else {
    store.contacts = Array.isArray(store.contacts) ? store.contacts : [];
  }

  if (body.pharmacy) {
    store.pharmacy = { ...store.pharmacy, ...body.pharmacy };
  }

  const shouldReplaceCatalog = body.replaceCatalog === true || (Array.isArray(body.products) && body.appendCatalog !== true);
  if (shouldReplaceCatalog && Array.isArray(body.products)) {
    store.products = [...body.products];
  } else if (body.appendCatalog === true && Array.isArray(body.products)) {
    const map = new Map(store.products.map((p) => [p.id, p]));
    for (const p of body.products) map.set(p.id, p);
    store.products = [...map.values()];
  }

  const touchedOrderIds = new Set();
  const acks = Array.isArray(body.orderAcknowledgements) ? body.orderAcknowledgements : [];
  for (const ack of acks) {
    const o = store.orders.find((x) => x.id === ack.externalId || x.orderNo === ack.posOrderNo);
    if (o) {
      o.posOrderNo = ack.posOrderNo || o.posOrderNo;
      o.posSyncedAt = now;
      if (ack.status) o.status = ack.status;
      o.updatedAt = now;
      touchedOrderIds.add(o.id);
    }
  }

  const updates = Array.isArray(body.orderUpdates) ? body.orderUpdates : [];
  for (const u of updates) {
    const o = store.orders.find((x) => x.id === u.externalId || x.posOrderNo === u.orderNo || x.orderNo === u.orderNo);
    if (!o) continue;
    o.posOrderNo = u.orderNo || o.posOrderNo;
    o.status = u.status || o.status;
    o.paymentStatus = u.paymentStatus || o.paymentStatus;
    o.subtotal = typeof u.subtotal === 'number' ? u.subtotal : o.subtotal;
    o.discountAmount = typeof u.discountAmount === 'number' ? u.discountAmount : o.discountAmount;
    o.deliveryFee = typeof u.deliveryFee === 'number' ? u.deliveryFee : o.deliveryFee;
    o.total = typeof u.total === 'number' ? u.total : o.total;
    o.riderName = u.riderName ?? o.riderName;
    o.riderPhone = u.riderPhone ?? o.riderPhone;
    o.trackingRef = u.trackingRef ?? o.trackingRef;
    o.pharmacistNotes = u.pharmacistNotes ?? o.pharmacistNotes;
    o.cancelReason = u.cancelReason ?? o.cancelReason;
    o.rxVerifiedAt = u.rxVerifiedAt ?? o.rxVerifiedAt;
    o.packedAt = u.packedAt ?? o.packedAt;
    o.dispatchedAt = u.dispatchedAt ?? o.dispatchedAt;
    o.deliveredAt = u.deliveredAt ?? o.deliveredAt;
    o.cancelledAt = u.cancelledAt ?? o.cancelledAt;
    o.updatedAt = u.updatedAt || now;
    o.posSyncedAt = now;
    if (Array.isArray(u.lines) && u.lines.length > 0) {
      o.lines = u.lines.map((l) => ({
        productId: l.product_id || l.productId,
        unitId: l.unit_id || l.unitId,
        productName: l.product_name || l.productName,
        unitName: l.unit_name || l.unitName,
        qtyUnits: l.qty_units ?? l.qtyUnits,
        unitPrice: l.unit_price ?? l.unitPrice,
        netAmount: l.net_amount ?? l.netAmount,
      }));
    }
    touchedOrderIds.add(o.id);
  }

  const touchedContactIds = new Set();
  const inqAcks = Array.isArray(body.inquiryAcknowledgements) ? body.inquiryAcknowledgements : [];
  for (const ack of inqAcks) {
    const c = store.contacts.find((x) => x.id === ack.externalId || (ack.posInquiryNo && x.posInquiryNo === ack.posInquiryNo));
    if (c) {
      c.posInquiryNo = ack.posInquiryNo || c.posInquiryNo;
      c.posSyncedAt = now;
      if (ack.status) c.status = ack.status;
      c.updatedAt = now;
      touchedContactIds.add(c.id);
    }
  }

  const inqUpdates = Array.isArray(body.inquiryUpdates) ? body.inquiryUpdates : [];
  for (const u of inqUpdates) {
    const c = store.contacts.find((x) => x.id === u.externalId || (u.inquiryNo && x.posInquiryNo === u.inquiryNo));
    if (!c) continue;
    c.posInquiryNo = u.inquiryNo || c.posInquiryNo;
    c.status = u.status || c.status;
    c.staffNotes = u.staffNotes ?? c.staffNotes;
    c.repliedVia = u.repliedVia ?? c.repliedVia;
    c.repliedAt = u.repliedAt ?? c.repliedAt;
    c.updatedAt = u.updatedAt || now;
    c.posSyncedAt = now;
    touchedContactIds.add(c.id);
  }

  store.lastBridgeSyncAt = now;

  // Return ALL orders and inquiries not yet acknowledged by POS, oldest-first so POS imports in chronological order.
  const isAckOrChunk = Boolean(body.orderAcknowledgements || body.inquiryAcknowledgements || body.appendCatalog);
  const newOrders = isAckOrChunk
    ? []
    : store.orders.filter((o) => !o.posSyncedAt).slice().reverse();
  const newInquiries = isAckOrChunk
    ? []
    : store.contacts.filter((c) => !c.posSyncedAt).slice().reverse();

  if (hasTurso()) {
    await ensureTursoSchema();
    const stmts = [
      {
        type: 'execute',
        stmt: { sql: 'INSERT OR REPLACE INTO store_meta (key, value, updated_at) VALUES (?, ?, ?)', args: [tursoArg('pharmacy'), tursoArg(JSON.stringify(store.pharmacy)), tursoArg(now)] },
      },
      {
        type: 'execute',
        stmt: { sql: 'INSERT OR REPLACE INTO store_meta (key, value, updated_at) VALUES (?, ?, ?)', args: [tursoArg('lastBridgeSyncAt'), tursoArg(JSON.stringify(now)), tursoArg(now)] },
      },
    ];
    if (shouldReplaceCatalog) {
      stmts.push({ type: 'execute', stmt: { sql: 'DELETE FROM catalog_products' } });
    }
    if (Array.isArray(body.products) && body.products.length > 0) {
      for (const p of body.products) {
        stmts.push({
          type: 'execute',
          stmt: {
            sql: `INSERT OR REPLACE INTO catalog_products (id, sku, brand_name, generic_name, category, form, manufacturer, rx_required, in_stock, featured, mrp, payload, updated_at)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            args: [
              tursoArg(p.id), tursoArg(p.sku), tursoArg(p.brandName), tursoArg(p.genericName),
              tursoArg(p.category), tursoArg(p.form), tursoArg(p.manufacturer),
              tursoArg(p.rxRequired ? 1 : 0), tursoArg(p.inStock ? 1 : 0), tursoArg(p.featured ? 1 : 0),
              tursoArg(p.mrp), tursoArg(JSON.stringify(p)), tursoArg(now),
            ],
          },
        });
      }
    }
    for (const o of store.orders) {
      if (!touchedOrderIds.has(o.id)) continue;
      stmts.push({
        type: 'execute',
        stmt: {
          sql: `INSERT OR REPLACE INTO online_orders (id, order_no, customer_phone, phone_key, status, payload, placed_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            tursoArg(o.id), tursoArg(o.orderNo), tursoArg(o.customerPhone), tursoArg(o.phoneKey),
            tursoArg(o.status), tursoArg(JSON.stringify(o)), tursoArg(o.placedAt), tursoArg(o.updatedAt),
          ],
        },
      });
    }
    for (const c of store.contacts) {
      if (!touchedContactIds.has(c.id)) continue;
      stmts.push({
        type: 'execute',
        stmt: {
          sql: `UPDATE contact_messages
                SET status = ?, staff_notes = ?, replied_via = ?, replied_at = ?, pos_inquiry_no = ?, pos_synced_at = ?, updated_at = ?
                WHERE id = ?`,
          args: [
            tursoArg(c.status), tursoArg(c.staffNotes), tursoArg(c.repliedVia), tursoArg(c.repliedAt),
            tursoArg(c.posInquiryNo), tursoArg(c.posSyncedAt), tursoArg(c.updatedAt), tursoArg(c.id),
          ],
        },
      });
    }
    stmts.push({ type: 'close' });
    await tursoPipeline(stmts);
  } else {
    writeFileStore(store);
  }

  return {
    ok: true,
    serverTime: now,
    catalogCount: store.products.length,
    newOrders,
    newInquiries,
  };
}

function mapUserRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash || row.passwordHash || null,
    googleId: row.google_id || row.googleId || null,
    fullName: row.full_name || row.fullName || '',
    phone: row.phone || '',
    whatsappPhone: row.whatsapp_phone || row.whatsappPhone || '',
    deliveryAddress: row.delivery_address || row.deliveryAddress || '',
    city: row.city || '',
    area: row.area || '',
    avatarUrl: row.avatar_url || row.avatarUrl || '',
    authProvider: row.auth_provider || row.authProvider || 'email',
    createdAt: row.created_at || row.createdAt || null,
    updatedAt: row.updated_at || row.updatedAt || null,
  };
}

export function sanitizePublicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName || '',
    phone: user.phone || '',
    whatsappPhone: user.whatsappPhone || '',
    deliveryAddress: user.deliveryAddress || '',
    city: user.city || '',
    area: user.area || '',
    avatarUrl: user.avatarUrl || '',
    authProvider: user.authProvider || 'email',
    createdAt: user.createdAt || null,
  };
}

export async function findUserByEmail(email) {
  const cleanEmail = cleanText(email, 160).toLowerCase();
  if (!cleanEmail) return null;
  if (hasTurso()) {
    await ensureTursoSchema();
    const res = await tursoPipeline([
      { type: 'execute', stmt: { sql: 'SELECT * FROM users WHERE lower(email) = lower(?) LIMIT 1', args: [tursoArg(cleanEmail)] } },
      { type: 'close' },
    ]);
    return mapUserRow(tursoRows(res[0])[0]);
  }
  const store = readFileStore();
  return (store.users || []).find((u) => u.email.toLowerCase() === cleanEmail) || null;
}

export async function findUserByGoogleId(googleId) {
  const cleanId = cleanText(googleId, 160);
  if (!cleanId) return null;
  if (hasTurso()) {
    await ensureTursoSchema();
    const res = await tursoPipeline([
      { type: 'execute', stmt: { sql: 'SELECT * FROM users WHERE google_id = ? LIMIT 1', args: [tursoArg(cleanId)] } },
      { type: 'close' },
    ]);
    return mapUserRow(tursoRows(res[0])[0]);
  }
  const store = readFileStore();
  return (store.users || []).find((u) => u.googleId === cleanId) || null;
}

export async function findUserById(id) {
  const cleanId = cleanText(id, 100);
  if (!cleanId) return null;
  if (hasTurso()) {
    await ensureTursoSchema();
    const res = await tursoPipeline([
      { type: 'execute', stmt: { sql: 'SELECT * FROM users WHERE id = ? LIMIT 1', args: [tursoArg(cleanId)] } },
      { type: 'close' },
    ]);
    return mapUserRow(tursoRows(res[0])[0]);
  }
  const store = readFileStore();
  return (store.users || []).find((u) => u.id === cleanId) || null;
}

export async function createUser({
  email,
  passwordHash = null,
  googleId = null,
  fullName,
  phone = '',
  whatsappPhone = '',
  deliveryAddress = '',
  city = '',
  area = '',
  authProvider = 'email',
}) {
  const cleanEmail = cleanText(email, 160).toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { error: 'Please enter a valid email address.', field: 'email' };
  }
  const cleanName = cleanText(fullName, 120);
  if (!cleanName || cleanName.length < 2) {
    return { error: 'Please enter your full name.', field: 'fullName' };
  }
  const existing = await findUserByEmail(cleanEmail);
  if (existing) {
    return { error: 'An account with this email already exists. Please log in instead.', field: 'email' };
  }

  const now = new Date().toISOString();
  const user = {
    id: `usr_${crypto.randomUUID()}`,
    email: cleanEmail,
    passwordHash,
    googleId: googleId ? cleanText(googleId, 160) : null,
    fullName: cleanName,
    phone: sanitizePhone(phone) || '',
    whatsappPhone: sanitizePhone(whatsappPhone || phone) || '',
    deliveryAddress: cleanText(deliveryAddress, 400),
    city: cleanText(city, 60),
    area: cleanText(area, 80),
    authProvider,
    createdAt: now,
    updatedAt: now,
  };

  if (hasTurso()) {
    await ensureTursoSchema();
    await tursoPipeline([
      {
        type: 'execute',
        stmt: {
          sql: `INSERT INTO users (id, email, password_hash, google_id, full_name, phone, whatsapp_phone, delivery_address, city, area, auth_provider, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            tursoArg(user.id), tursoArg(user.email), tursoArg(user.passwordHash), tursoArg(user.googleId),
            tursoArg(user.fullName), tursoArg(user.phone), tursoArg(user.whatsappPhone),
            tursoArg(user.deliveryAddress), tursoArg(user.city), tursoArg(user.area),
            tursoArg(user.authProvider), tursoArg(user.createdAt), tursoArg(user.updatedAt),
          ],
        },
      },
      { type: 'close' },
    ]);
  } else {
    const store = readFileStore();
    store.users = store.users || [];
    store.users.push(user);
    writeFileStore(store);
  }
  return { user: sanitizePublicUser(user) };
}

export async function upsertGoogleUser({ email, googleId, fullName, avatarUrl = '' }) {
  const cleanEmail = cleanText(email, 160).toLowerCase();
  const cleanGid = cleanText(googleId, 160);
  const cleanAvatar = cleanText(avatarUrl, 500);
  if (!cleanEmail || !cleanGid) return { error: 'Incomplete Google account profile.' };
  let existing = (await findUserByGoogleId(cleanGid)) || (await findUserByEmail(cleanEmail));
  if (existing) {
    const now = new Date().toISOString();
    const updated = {
      ...existing,
      googleId: existing.googleId || cleanGid,
      fullName: existing.fullName || cleanText(fullName, 120) || cleanEmail.split('@')[0],
      avatarUrl: cleanAvatar || existing.avatarUrl || '',
      updatedAt: now,
    };
    if (hasTurso()) {
      await ensureTursoSchema();
      await tursoPipeline([
        {
          type: 'execute',
          stmt: {
            sql: 'UPDATE users SET google_id = ?, full_name = ?, avatar_url = ?, updated_at = ? WHERE id = ?',
            args: [tursoArg(updated.googleId), tursoArg(updated.fullName), tursoArg(updated.avatarUrl), tursoArg(now), tursoArg(updated.id)],
          },
        },
        { type: 'close' },
      ]);
    } else {
      const store = readFileStore();
      const idx = (store.users || []).findIndex((u) => u.id === updated.id);
      if (idx >= 0) store.users[idx] = updated;
      writeFileStore(store);
    }
    return { user: sanitizePublicUser(updated) };
  }
  const created = await createUser({
    email: cleanEmail,
    googleId: cleanGid,
    fullName: cleanText(fullName, 120) || cleanEmail.split('@')[0],
    authProvider: 'google',
  });
  if (created.user && cleanAvatar) {
    if (hasTurso()) {
      await tursoPipeline([
        { type: 'execute', stmt: { sql: 'UPDATE users SET avatar_url = ? WHERE id = ?', args: [tursoArg(cleanAvatar), tursoArg(created.user.id)] } },
        { type: 'close' },
      ]);
    } else {
      const store = readFileStore();
      const u = (store.users || []).find((x) => x.id === created.user.id);
      if (u) u.avatarUrl = cleanAvatar;
      writeFileStore(store);
    }
    created.user.avatarUrl = cleanAvatar;
  }
  return created;
}

export async function getOrdersByUser(user) {
  if (!user) return [];
  const store = await readStore();
  const phoneKey = user.phone ? normalizePhoneKey(user.phone) : '';
  return (store.orders || [])
    .filter((o) => (o.userId && o.userId === user.id) || (phoneKey && o.phoneKey === phoneKey))
    .map(sanitizePublicOrder);
}

export async function updateUserProfile(userId, patch = {}) {
  const existing = await findUserById(userId);
  if (!existing) return { error: 'Account not found.' };
  const now = new Date().toISOString();
  const updated = {
    ...existing,
    fullName: cleanText(patch.fullName, 120) || existing.fullName,
    phone: patch.phone !== undefined ? (sanitizePhone(patch.phone) || '') : existing.phone,
    whatsappPhone: patch.whatsappPhone !== undefined ? (sanitizePhone(patch.whatsappPhone) || '') : existing.whatsappPhone,
    deliveryAddress: patch.deliveryAddress !== undefined ? cleanText(patch.deliveryAddress, 400) : existing.deliveryAddress,
    city: patch.city !== undefined ? cleanText(patch.city, 60) : existing.city,
    area: patch.area !== undefined ? cleanText(patch.area, 80) : existing.area,
    updatedAt: now,
  };
  if (hasTurso()) {
    await ensureTursoSchema();
    await tursoPipeline([
      {
        type: 'execute',
        stmt: {
          sql: `UPDATE users SET full_name = ?, phone = ?, whatsapp_phone = ?, delivery_address = ?, city = ?, area = ?, updated_at = ? WHERE id = ?`,
          args: [
            tursoArg(updated.fullName), tursoArg(updated.phone), tursoArg(updated.whatsappPhone),
            tursoArg(updated.deliveryAddress), tursoArg(updated.city), tursoArg(updated.area),
            tursoArg(now), tursoArg(updated.id),
          ],
        },
      },
      { type: 'close' },
    ]);
  } else {
    const store = readFileStore();
    const idx = (store.users || []).findIndex((u) => u.id === updated.id);
    if (idx >= 0) store.users[idx] = updated;
    writeFileStore(store);
  }
  return { user: sanitizePublicUser(updated) };
}

function mapReminderRow(r) {
  if (!r) return null;
  return {
    id: r.id,
    userId: r.user_id || r.userId,
    medicineName: r.medicine_name || r.medicineName || '',
    dosage: r.dosage || '',
    frequency: r.frequency || 'Daily',
    scheduleTime: r.schedule_time || r.scheduleTime || '09:00',
    nextRefillDate: r.next_refill_date || r.nextRefillDate || '',
    notes: r.notes || '',
    active: r.active === true || r.active === 1,
    createdAt: r.created_at || r.createdAt,
    updatedAt: r.updated_at || r.updatedAt,
  };
}

export async function listRemindersByUser(userId) {
  if (!userId) return [];
  if (hasTurso()) {
    await ensureTursoSchema();
    const res = await tursoPipeline([
      {
        type: 'execute',
        stmt: {
          sql: 'SELECT * FROM medicine_reminders WHERE user_id = ? ORDER BY created_at DESC',
          args: [tursoArg(userId)],
        },
      },
      { type: 'close' },
    ]);
    return tursoRows(res[0]).map(mapReminderRow);
  }
  const store = readFileStore();
  return (store.reminders || [])
    .filter((x) => x.userId === userId)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export async function createReminder(userId, payload = {}) {
  const medicineName = cleanText(payload.medicineName, 140);
  if (!medicineName || medicineName.length < 2) {
    return { error: 'Please enter the medicine name.', field: 'medicineName' };
  }
  const dosage = cleanText(payload.dosage, 80);
  const frequency = cleanText(payload.frequency, 40) || 'Daily';
  const scheduleTime = cleanText(payload.scheduleTime, 20) || '09:00';
  const nextRefillDate = cleanText(payload.nextRefillDate, 20);
  const notes = cleanText(payload.notes, 240);
  const now = new Date().toISOString();

  const item = {
    id: `rem_${crypto.randomUUID()}`,
    userId,
    medicineName,
    dosage,
    frequency,
    scheduleTime,
    nextRefillDate,
    notes,
    active: true,
    createdAt: now,
    updatedAt: now,
  };

  if (hasTurso()) {
    await ensureTursoSchema();
    await tursoPipeline([
      {
        type: 'execute',
        stmt: {
          sql: `INSERT INTO medicine_reminders (id, user_id, medicine_name, dosage, frequency, schedule_time, next_refill_date, notes, active, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
          args: [
            tursoArg(item.id), tursoArg(userId), tursoArg(medicineName), tursoArg(dosage),
            tursoArg(frequency), tursoArg(scheduleTime), tursoArg(nextRefillDate), tursoArg(notes),
            tursoArg(now), tursoArg(now),
          ],
        },
      },
      { type: 'close' },
    ]);
  } else {
    const store = readFileStore();
    store.reminders = store.reminders || [];
    store.reminders.unshift(item);
    writeFileStore(store);
  }
  return { reminder: item };
}

export async function updateReminder(userId, id, patch = {}) {
  const cleanId = cleanText(id, 100);
  const now = new Date().toISOString();
  const active = patch.active === undefined ? true : Boolean(patch.active);
  if (hasTurso()) {
    await ensureTursoSchema();
    await tursoPipeline([
      {
        type: 'execute',
        stmt: {
          sql: 'UPDATE medicine_reminders SET active = ?, updated_at = ? WHERE id = ? AND user_id = ?',
          args: [tursoArg(active ? 1 : 0), tursoArg(now), tursoArg(cleanId), tursoArg(userId)],
        },
      },
      { type: 'close' },
    ]);
    const list = await listRemindersByUser(userId);
    return { reminder: list.find((x) => x.id === cleanId) || null };
  }
  const store = readFileStore();
  const item = (store.reminders || []).find((x) => x.id === cleanId && x.userId === userId);
  if (!item) return { error: 'Reminder not found.' };
  item.active = active;
  item.updatedAt = now;
  writeFileStore(store);
  return { reminder: item };
}

export async function deleteReminder(userId, id) {
  const cleanId = cleanText(id, 100);
  if (hasTurso()) {
    await ensureTursoSchema();
    await tursoPipeline([
      { type: 'execute', stmt: { sql: 'DELETE FROM medicine_reminders WHERE id = ? AND user_id = ?', args: [tursoArg(cleanId), tursoArg(userId)] } },
      { type: 'close' },
    ]);
    return { ok: true };
  }
  const store = readFileStore();
  store.reminders = (store.reminders || []).filter((x) => !(x.id === cleanId && x.userId === userId));
  writeFileStore(store);
  return { ok: true };
}

function addDaysIso(dateStr, days) {
  const d = dateStr ? new Date(dateStr) : new Date();
  if (Number.isNaN(d.getTime())) return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
  d.setDate(d.getDate() + Number(days || 30));
  return d.toISOString().slice(0, 10);
}

function mapSubscriptionRow(s) {
  if (!s) return null;
  return {
    id: s.id,
    userId: s.user_id || s.userId,
    productId: s.product_id || s.productId,
    unitId: s.unit_id || s.unitId,
    productName: s.product_name || s.productName,
    unitName: s.unit_name || s.unitName,
    qtyUnits: Number(s.qty_units ?? s.qtyUnits ?? 1),
    unitPrice: Number(s.unit_price ?? s.unitPrice ?? 0),
    intervalDays: Number(s.interval_days ?? s.intervalDays ?? 30),
    nextDeliveryDate: s.next_delivery_date || s.nextDeliveryDate || '',
    deliveryAddress: s.delivery_address || s.deliveryAddress || '',
    deliverySlot: s.delivery_slot || s.deliverySlot || 'Express (Within 90 mins)',
    paymentMethod: s.payment_method || s.paymentMethod || 'cod',
    status: s.status || 'active',
    createdAt: s.created_at || s.createdAt,
    updatedAt: s.updated_at || s.updatedAt,
  };
}

export async function listSubscriptionsByUser(userId) {
  if (!userId) return [];
  if (hasTurso()) {
    await ensureTursoSchema();
    const res = await tursoPipeline([
      {
        type: 'execute',
        stmt: {
          sql: 'SELECT * FROM medicine_subscriptions WHERE user_id = ? ORDER BY created_at DESC',
          args: [tursoArg(userId)],
        },
      },
      { type: 'close' },
    ]);
    return tursoRows(res[0]).map(mapSubscriptionRow);
  }
  const store = readFileStore();
  return (store.subscriptions || [])
    .filter((x) => x.userId === userId)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export async function createSubscription(user, payload = {}) {
  const store = await readStore();
  const productId = cleanText(payload.productId, 100);
  const product = store.products.find((p) => p.id === productId || p.sku === productId);
  if (!product) {
    return { error: 'Please select an active medicine from our catalog.', field: 'productId' };
  }
  const unit = (product.units || []).find((u) => u.id === payload.unitId)
    || (product.units || [])[0]
    || { id: `${product.id}-default`, name: product.packUnit || 'Pack', price: product.mrp };
  const qtyUnits = Math.max(1, Math.min(50, Math.floor(Number(payload.qtyUnits) || 1)));
  const intervalDays = [15, 30, 45, 60].includes(Number(payload.intervalDays)) ? Number(payload.intervalDays) : 30;
  const deliveryAddress = cleanText(payload.deliveryAddress || user.deliveryAddress, 400);
  if (!deliveryAddress || deliveryAddress.length < 5) {
    return { error: 'Please provide a complete delivery address for recurring deliveries.', field: 'deliveryAddress' };
  }
  const nextDeliveryDate = cleanText(payload.nextDeliveryDate, 20) || addDaysIso('', intervalDays);
  const deliverySlot = validateDeliverySlot(payload.deliverySlot);
  const paymentMethod = validatePaymentMethod(payload.paymentMethod || 'cod');
  const now = new Date().toISOString();

  const item = {
    id: `sub_${crypto.randomUUID()}`,
    userId: user.id,
    productId: product.id,
    unitId: unit.id,
    productName: product.label,
    unitName: unit.name,
    qtyUnits,
    unitPrice: unit.price,
    intervalDays,
    nextDeliveryDate,
    deliveryAddress,
    deliverySlot,
    paymentMethod,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  };

  if (hasTurso()) {
    await ensureTursoSchema();
    await tursoPipeline([
      {
        type: 'execute',
        stmt: {
          sql: `INSERT INTO medicine_subscriptions (id, user_id, product_id, unit_id, product_name, unit_name, qty_units, unit_price, interval_days, next_delivery_date, delivery_address, delivery_slot, payment_method, status, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
          args: [
            tursoArg(item.id), tursoArg(user.id), tursoArg(item.productId), tursoArg(item.unitId),
            tursoArg(item.productName), tursoArg(item.unitName), tursoArg(qtyUnits), tursoArg(unit.price),
            tursoArg(intervalDays), tursoArg(nextDeliveryDate), tursoArg(deliveryAddress),
            tursoArg(deliverySlot), tursoArg(paymentMethod), tursoArg(now), tursoArg(now),
          ],
        },
      },
      { type: 'close' },
    ]);
  } else {
    store.subscriptions = store.subscriptions || [];
    store.subscriptions.unshift(item);
    writeFileStore(store);
  }
  return { subscription: item };
}

export async function updateSubscription(userId, id, patch = {}) {
  const cleanId = cleanText(id, 100);
  const now = new Date().toISOString();
  const nextStatus = ['active', 'paused', 'cancelled'].includes(patch.status) ? patch.status : null;
  const nextDate = patch.nextDeliveryDate ? cleanText(patch.nextDeliveryDate, 20) : null;

  if (hasTurso()) {
    await ensureTursoSchema();
    const list = await listSubscriptionsByUser(userId);
    const cur = list.find((x) => x.id === cleanId);
    if (!cur) return { error: 'Subscription not found.' };
    await tursoPipeline([
      {
        type: 'execute',
        stmt: {
          sql: 'UPDATE medicine_subscriptions SET status = ?, next_delivery_date = ?, updated_at = ? WHERE id = ? AND user_id = ?',
          args: [
            tursoArg(nextStatus || cur.status),
            tursoArg(nextDate || cur.nextDeliveryDate),
            tursoArg(now),
            tursoArg(cleanId),
            tursoArg(userId),
          ],
        },
      },
      { type: 'close' },
    ]);
    const refreshed = await listSubscriptionsByUser(userId);
    return { subscription: refreshed.find((x) => x.id === cleanId) || null };
  }
  const store = readFileStore();
  const cur = (store.subscriptions || []).find((x) => x.id === cleanId && x.userId === userId);
  if (!cur) return { error: 'Subscription not found.' };
  if (nextStatus) cur.status = nextStatus;
  if (nextDate) cur.nextDeliveryDate = nextDate;
  cur.updatedAt = now;
  writeFileStore(store);
  return { subscription: cur };
}

export async function deleteSubscription(userId, id) {
  const cleanId = cleanText(id, 100);
  if (hasTurso()) {
    await ensureTursoSchema();
    await tursoPipeline([
      { type: 'execute', stmt: { sql: 'DELETE FROM medicine_subscriptions WHERE id = ? AND user_id = ?', args: [tursoArg(cleanId), tursoArg(userId)] } },
      { type: 'close' },
    ]);
    return { ok: true };
  }
  const store = readFileStore();
  store.subscriptions = (store.subscriptions || []).filter((x) => !(x.id === cleanId && x.userId === userId));
  writeFileStore(store);
  return { ok: true };
}

export async function runSubscriptionOrderNow(user, id) {
  const subs = await listSubscriptionsByUser(user.id);
  const sub = subs.find((x) => x.id === id);
  if (!sub) return { error: 'Subscription not found.' };
  if (!user.phone) return { error: 'Please save your phone number under Profile before triggering a subscription delivery.' };
  const result = await createOrder({
    userId: user.id,
    customerName: user.fullName,
    customerPhone: user.phone,
    whatsappPhone: user.whatsappPhone || user.phone,
    deliveryAddress: sub.deliveryAddress || user.deliveryAddress,
    deliveryCity: user.city || '',
    deliveryArea: user.area || '',
    deliverySlot: sub.deliverySlot,
    paymentMethod: sub.paymentMethod,
    deliveryNotes: `Recurring ${sub.intervalDays}-day subscription order`,
    allowRxFollowUp: true,
    lines: [{ productId: sub.productId, unitId: sub.unitId, qtyUnits: sub.qtyUnits }],
  });
  if (result.error) return result;
  const nextDate = addDaysIso(new Date().toISOString().slice(0, 10), sub.intervalDays);
  const updated = await updateSubscription(user.id, sub.id, { nextDeliveryDate: nextDate, status: 'active' });
  return { ...result, subscription: updated.subscription };
}

export async function saveContactMessage(payload = {}) {
  const firstName = cleanText(payload.firstName, 60);
  const lastName = cleanText(payload.lastName, 60);
  const email = cleanText(payload.email, 160).toLowerCase();
  const phone = sanitizePhone(payload.phone);
  const message = cleanText(payload.message, 1500);
  const userId = cleanText(payload.userId, 120) || null;

  if (!firstName) return { error: 'Please enter your first name.', field: 'firstName' };
  if (!lastName) return { error: 'Please enter your last name.', field: 'lastName' };
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Please enter a valid email address.', field: 'email' };
  if (!phone) return { error: 'Please enter a valid phone number.', field: 'phone' };
  if (!message || message.length < 5) return { error: 'Please enter your message (at least 5 characters).', field: 'message' };

  const now = new Date().toISOString();
  const item = {
    id: `msg_${crypto.randomUUID()}`,
    userId,
    firstName,
    lastName,
    email,
    phone,
    message,
    status: 'new',
    staffNotes: null,
    repliedVia: null,
    repliedAt: null,
    posInquiryNo: null,
    posSyncedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  if (hasTurso()) {
    await ensureTursoSchema();
    await tursoPipeline([
      {
        type: 'execute',
        stmt: {
          sql: `INSERT INTO contact_messages (id, user_id, first_name, last_name, email, phone, message, status, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, 'new', ?, ?)`,
          args: [
            tursoArg(item.id), tursoArg(userId), tursoArg(firstName), tursoArg(lastName),
            tursoArg(email), tursoArg(phone), tursoArg(message), tursoArg(now), tursoArg(now),
          ],
        },
      },
      { type: 'close' },
    ]);
  } else {
    const store = readFileStore();
    store.contacts = store.contacts || [];
    store.contacts.unshift(item);
    writeFileStore(store);
  }

  // Optional direct push to MEDIESCARE_API_URL if reachable
  const apiUrl = String(process.env.MEDIESCARE_API_URL || '').trim().replace(/\/+$/, '');
  const bridgeSecret = String(process.env.STORE_BRIDGE_TOKEN || '').trim();
  if (apiUrl && bridgeSecret) {
    fetch(`${apiUrl}/api/store/inquiries`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${bridgeSecret}` },
      body: JSON.stringify(item),
    }).catch(() => {});
  }

  return { ok: true, id: item.id, inquiry: sanitizePublicInquiry(item) };
}

export async function listInquiriesByUser(user) {
  if (!user) return [];
  const email = cleanText(user.email, 160).toLowerCase();
  if (hasTurso()) {
    await ensureTursoSchema();
    const res = await tursoPipeline([
      {
        type: 'execute',
        stmt: {
          sql: 'SELECT * FROM contact_messages WHERE user_id = ? OR lower(email) = lower(?) ORDER BY created_at DESC LIMIT 30',
          args: [tursoArg(user.id), tursoArg(email)],
        },
      },
      { type: 'close' },
    ]);
    return tursoRows(res[0]).map(mapContactRow).map(sanitizePublicInquiry);
  }
  const store = readFileStore();
  return (store.contacts || [])
    .filter((c) => c.userId === user.id || (email && String(c.email || '').toLowerCase() === email))
    .map(sanitizePublicInquiry);
}
