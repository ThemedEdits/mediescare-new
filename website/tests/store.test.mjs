import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  cleanText,
  sanitizePhone,
  sanitizeRxUpload,
  formatWhatsappNumber,
} from '../lib/validate.js';
import { buildWhatsappOrderUrl } from '../lib/whatsapp.js';
import {
  getCatalog,
  getProductWithSubstitutes,
  createOrder,
  trackOrders,
  applyBridgeSync,
  createUser,
  findUserByEmail,
  upsertGoogleUser,
  updateUserProfile,
  listRemindersByUser,
  createReminder,
  updateReminder,
  deleteReminder,
  listSubscriptionsByUser,
  createSubscription,
  updateSubscription,
  deleteSubscription,
  runSubscriptionOrderNow,
  saveContactMessage,
  listInquiriesByUser,
} from '../lib/db.js';
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
} from '../lib/auth.js';

const WEBSITE_ROOT = process.cwd();
const TEMP_STORE = path.join(WEBSITE_ROOT, 'data', 'store.json');

test.afterEach(() => {
  try { fs.rmSync(TEMP_STORE, { force: true }); } catch (_) {}
});

test('no emojis exist anywhere in website components, pages, or lib', () => {
  const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === '.next') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|jsx|mjs|css)$/.test(entry.name)) {
        const text = fs.readFileSync(full, 'utf8');
        assert.ok(!emojiRegex.test(text), `Unexpected emoji found in ${full}`);
      }
    }
  };
  walk(WEBSITE_ROOT);
});

test('input sanitizers reject dangerous Rx upload MIME types and normalize phones', () => {
  assert.equal(cleanText('Hello <script>alert(1)</script>'), 'Hello scriptalert(1)/script');
  assert.equal(sanitizePhone('0300-1234567'), '03001234567');
  assert.equal(sanitizePhone('abc'), null);
  assert.equal(formatWhatsappNumber('0300-1234567'), '923001234567');

  const badSvg = sanitizeRxUpload('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=', 'bad.svg');
  assert.ok(badSvg.error);

  const okPng = sanitizeRxUpload('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', '../../my rx.png');
  assert.equal(okPng.mime, 'image/png');
  assert.equal(okPng.filename, '.._.._my_rx.png');
});

test('WhatsApp order dispatch URL formats tracking ID and totals cleanly', () => {
  const url = buildWhatsappOrderUrl({
    pharmacyPhone: '03001234567',
    order: {
      orderNo: 'MC-2611-AABB',
      customerName: 'Usman Ali',
      customerPhone: '03211234567',
      deliveryAddress: 'Lahore',
      deliverySlot: 'Express',
      paymentMethod: 'cod',
      subtotal: 7000,
      deliveryFee: 15000,
      total: 22000,
      lines: [{ productName: 'Panadol 500mg', qtyUnits: 2, unitName: 'Strip', netAmount: 7000 }],
    },
  });
  assert.ok(url.startsWith('https://wa.me/923001234567?text='));
  assert.ok(decodeURIComponent(url).includes('MC-2611-AABB'));
  assert.ok(decodeURIComponent(url).includes('Rs 220'));
});

test('website starts with zero dummy products when dummy flag disabled and syncs live inventory + orders bidirectionally', async () => {
  process.env.MEDIESCARE_DISABLE_DUMMY = '1';
  try {
    try { fs.rmSync(TEMP_STORE, { force: true }); } catch (_) {}

    const initial = await getCatalog({});
    assert.equal(initial.products.length, 0);
    assert.equal(initial.synced, false);

  // Simulate POS pushing 2 real products (one in-stock, one out-of-stock)
  const syncRes1 = await applyBridgeSync({
    replaceCatalog: true,
    pharmacy: { name: 'Shifa Pharmacy', branchName: 'Gulberg Branch', deliveryFee: 10000, freeDeliveryAbove: 200000 },
    products: [
      {
        id: 'pos-p1',
        sku: 'SKU-101',
        brandName: 'Augmentin',
        genericName: 'Co-Amoxiclav',
        strength: '625mg',
        label: 'Augmentin 625mg',
        category: 'Antibiotics',
        form: 'Tablet',
        manufacturer: 'GSK',
        baseUnit: 'Tablet',
        packUnit: 'Box',
        packSize: 6,
        rxRequired: true,
        coldChain: false,
        discountPercent: 0,
        mrp: 48000,
        perUnitPrice: 8000,
        units: [{ id: 'u1', name: 'Box', factor: 6, price: 48000 }],
        availableQty: 18,
        availableText: '3 Boxes',
        packsAvailable: 3,
        looseAvailable: 0,
        batchCount: 2,
        nearestExpiry: '2027-08-01',
        inStock: true,
        featured: true,
      },
      {
        id: 'pos-p2',
        sku: 'SKU-102',
        brandName: 'ZeroMed',
        genericName: 'TestSalt',
        label: 'ZeroMed 10mg',
        category: 'General',
        form: 'Tablet',
        manufacturer: 'Local',
        baseUnit: 'Tablet',
        packUnit: 'Strip',
        packSize: 10,
        rxRequired: false,
        coldChain: false,
        discountPercent: 0,
        mrp: 5000,
        perUnitPrice: 500,
        units: [{ id: 'u2', name: 'Strip', factor: 10, price: 5000 }],
        availableQty: 0,
        availableText: 'Out of Stock',
        packsAvailable: 0,
        looseAvailable: 0,
        batchCount: 0,
        inStock: false,
        featured: false,
      },
    ],
  });
  assert.equal(syncRes1.catalogCount, 2);

  const afterSync = await getCatalog({});
  assert.equal(afterSync.synced, true);
  assert.equal(afterSync.pharmacy.name, 'Shifa Pharmacy');
  assert.equal(afterSync.products.length, 2);
  assert.equal(afterSync.stats.inStockProducts, 1);
  assert.equal(afterSync.stats.outOfStockProducts, 1);
  assert.equal(afterSync.stats.totalAvailableUnits, 18);

  const detail = await getProductWithSubstitutes('pos-p1');
  assert.equal(detail.product.availableText, '3 Boxes');

  // Cannot order out-of-stock item
  const oosFail = await createOrder({
    customerName: 'Zara Khan',
    customerPhone: '03001112233',
    deliveryAddress: 'Model Town Lahore',
    lines: [{ productId: 'pos-p2', qtyUnits: 1 }],
  });
  assert.ok(oosFail.error);

  // Place valid Rx order -> enters queue with !posSyncedAt
  const okOrder = await createOrder({
    customerName: 'Zara Khan',
    customerPhone: '03001112233',
    deliveryAddress: 'Model Town Lahore',
    rxImageData: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    rxFilename: 'rx.png',
    lines: [{ productId: 'pos-p1', unitId: 'u1', qtyUnits: 1 }],
  });
  assert.ok(okOrder.order);
  assert.equal(okOrder.order.status, 'under_review');

  // Next bridge poll receives this new order!
  const pullRes = await applyBridgeSync({ orderUpdates: [] });
  assert.equal(pullRes.newOrders.length, 1);
  assert.equal(pullRes.newOrders[0].id, okOrder.order.id);

  // Acknowledge from POS -> next poll returns 0 pending orders
  await applyBridgeSync({
    orderAcknowledgements: [{ externalId: okOrder.order.id, posOrderNo: 'ONL-HO1-0001', status: 'under_review' }],
  });
  const pullRes2 = await applyBridgeSync({ orderUpdates: [] });
  assert.equal(pullRes2.newOrders.length, 0);

    // Track order sees updated POS orderNo!
    const tracked = await trackOrders('ONL-HO1-0001');
    assert.equal(tracked.length, 1);
    assert.equal(tracked[0].orderNo, 'ONL-HO1-0001');
  } finally {
    delete process.env.MEDIESCARE_DISABLE_DUMMY;
  }
});

test('password hashing, HMAC session tokens, Remember Me TTL, and user profile storage work cleanly', async () => {
  const hash = hashPassword('StrongPass123!');
  assert.ok(hash.includes(':'));
  assert.equal(verifyPassword('StrongPass123!', hash), true);
  assert.equal(verifyPassword('WrongPass', hash), false);

  const shortToken = signSessionToken('usr_test_1', false);
  const longToken = signSessionToken('usr_test_1', true);
  const shortParsed = verifySessionToken(shortToken);
  const longParsed = verifySessionToken(longToken);

  assert.equal(shortParsed?.uid, 'usr_test_1');
  assert.equal(shortParsed?.rem, false);
  assert.equal(longParsed?.rem, true);
  assert.ok(longParsed.exp - shortParsed.exp > 20 * 24 * 60 * 60);

  // Tampered token fails
  assert.equal(verifySessionToken(`${longToken}tampered`), null);

  const uniqueEmail = `patient.${Date.now()}@example.com`;
  const created = await createUser({
    email: uniqueEmail,
    passwordHash: hash,
    fullName: 'Ayesha Siddiqa',
    phone: '03001234567',
    deliveryAddress: 'House 12, Street 4, Shah Faisal Colony',
    city: 'Karachi',
    area: 'Shah Faisal',
  });
  assert.ok(created.user);
  assert.equal(created.user.email, uniqueEmail);
  assert.equal(created.user.passwordHash, undefined);

  const dup = await createUser({
    email: uniqueEmail,
    passwordHash: hash,
    fullName: 'Duplicate User',
  });
  assert.ok(dup.error);

  const fetched = await findUserByEmail(uniqueEmail);
  assert.ok(fetched);
  assert.equal(verifyPassword('StrongPass123!', fetched.passwordHash), true);

  const patched = await updateUserProfile(created.user.id, { area: 'Gulshan Block 2' });
  assert.equal(patched.user?.area, 'Gulshan Block 2');

  const gEmail = `google.${Date.now()}@gmail.com`;
  const gUser = await upsertGoogleUser({ email: gEmail, googleId: `gid_${Date.now()}`, fullName: 'Bilal Ahmed' });
  assert.equal(gUser.user?.authProvider, 'google');
});

test('global CSS enforces Segoe UI and autofill match, and Rx API endpoints enforce auth gate', () => {
  const css = fs.readFileSync(path.join(WEBSITE_ROOT, 'app', 'globals.css'), 'utf8');
  assert.ok(css.includes('Segoe UI'));
  assert.ok(css.includes(':-webkit-autofill'));
  assert.ok(css.includes('.mc-cart-btn'));

  const rxRoute = fs.readFileSync(path.join(WEBSITE_ROOT, 'app', 'api', 'prescriptions', 'route.js'), 'utf8');
  assert.ok(rxRoute.includes('getSessionUser') && rxRoute.includes('401'));

  const ordersRoute = fs.readFileSync(path.join(WEBSITE_ROOT, 'app', 'api', 'orders', 'route.js'), 'utf8');
  assert.ok(ordersRoute.includes('rxImageData') && ordersRoute.includes('401'));
});

test('no em-dashes exist anywhere in website files', () => {
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === '.next') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|jsx|mjs|css)$/.test(entry.name)) {
        if (full.endsWith('store.test.mjs')) continue;
        const text = fs.readFileSync(full, 'utf8');
        assert.ok(!text.includes('—') && !text.includes('&mdash;'), `Unexpected em-dash found in ${full}`);
      }
    }
  };
  walk(WEBSITE_ROOT);
});

test('medicine reminders, recurring subscriptions, and contact messages persist and enforce auth', async () => {
  const hash = hashPassword('MemberPass123!');
  const uniqueEmail = `care.${Date.now()}@mediescare.test`;
  const created = await createUser({
    email: uniqueEmail,
    passwordHash: hash,
    fullName: 'Sara Khan',
    phone: '03333975565',
    deliveryAddress: 'House 12, Sector B, Lahore',
  });
  const member = created.user;
  assert.ok(member?.id);

  // Reminders CRUD
  const remRes = await createReminder(member.id, {
    medicineName: 'Glucophage 500mg',
    dosage: '1 tablet',
    frequency: 'Daily',
    scheduleTime: '08:30',
  });
  assert.equal(remRes.reminder?.medicineName, 'Glucophage 500mg');
  const listedRems = await listRemindersByUser(member.id);
  assert.equal(listedRems.length, 1);

  const pausedRem = await updateReminder(member.id, remRes.reminder.id, { active: false });
  assert.equal(pausedRem.reminder?.active, false);
  await deleteReminder(member.id, remRes.reminder.id);
  const afterDel = await listRemindersByUser(member.id);
  assert.equal(afterDel.length, 0);

  // Subscriptions CRUD + Refill Trigger
  const { products } = await getCatalog({});
  const targetProd = products.find((p) => p.inStock && p.availableQty > 1);
  assert.ok(targetProd);

  const subRes = await createSubscription(member, {
    productId: targetProd.id,
    qtyUnits: 1,
    intervalDays: 30,
    deliveryAddress: 'House 12, Sector B, Lahore',
  });
  assert.equal(subRes.subscription?.status, 'active');

  const pausedSub = await updateSubscription(member.id, subRes.subscription.id, { status: 'paused' });
  assert.equal(pausedSub.subscription?.status, 'paused');

  const refillRun = await runSubscriptionOrderNow(member, subRes.subscription.id);
  assert.ok(refillRun.order?.orderNo);
  assert.ok(refillRun.whatsappUrl);
  assert.equal(refillRun.subscription?.status, 'active');

  await deleteSubscription(member.id, subRes.subscription.id);
  assert.equal((await listSubscriptionsByUser(member.id)).length, 0);

  // Contact form validation + persistence + POS bridge inquiry sync
  const badContact = await saveContactMessage({ firstName: 'Ali', lastName: 'Raza', email: 'bad', phone: '1', message: 'Hi' });
  assert.ok(badContact.error);
  const okContact = await saveContactMessage({
    userId: member.id,
    firstName: 'Ali',
    lastName: 'Raza',
    email: uniqueEmail,
    phone: '03333975565',
    message: 'Need refill guidance for chronic medicines.',
  });
  assert.equal(okContact.ok, true);
  assert.ok(okContact.id);

  // First bridge sync pulls the unsynced contact inquiry
  const firstPull = await applyBridgeSync({ replaceCatalog: false });
  assert.ok(firstPull.newInquiries.some((x) => x.id === okContact.id));

  // POS acknowledges inquiry -> subsequent sync stops re-returning it
  await applyBridgeSync({
    inquiryAcknowledgements: [{ externalId: okContact.id, posInquiryNo: 'INQ-HO1-0001', status: 'new' }],
  });
  const secondPull = await applyBridgeSync({ replaceCatalog: false });
  assert.ok(!secondPull.newInquiries.some((x) => x.id === okContact.id));

  // POS pushes status & staff response back to website -> visible in user account list
  await applyBridgeSync({
    inquiryUpdates: [{
      externalId: okContact.id,
      inquiryNo: 'INQ-HO1-0001',
      status: 'resolved',
      staffNotes: 'Confirmed refill is ready for express delivery.',
      repliedVia: 'desk',
      repliedAt: new Date().toISOString(),
    }],
  });
  const memberInquiries = await listInquiriesByUser(member);
  assert.equal(memberInquiries.length, 1);
  assert.equal(memberInquiries[0].inquiryNo, 'INQ-HO1-0001');
  assert.equal(memberInquiries[0].status, 'resolved');
  assert.equal(memberInquiries[0].staffNotes, 'Confirmed refill is ready for express delivery.');

  // Verify API routes enforce 401
  const remApi = fs.readFileSync(path.join(WEBSITE_ROOT, 'app', 'api', 'care', 'reminders', 'route.js'), 'utf8');
  assert.ok(remApi.includes('getSessionUser') && remApi.includes('401'));
  const subApi = fs.readFileSync(path.join(WEBSITE_ROOT, 'app', 'api', 'care', 'subscriptions', 'route.js'), 'utf8');
  assert.ok(subApi.includes('getSessionUser') && subApi.includes('401'));
});

test('temporary dummy catalog provides at least 50 products across multiple multi-item categories', async () => {
  delete process.env.MEDIESCARE_DISABLE_DUMMY;
  const catalog = await getCatalog({});
  assert.ok(catalog.products.length >= 50, `Expected >= 50 products, got ${catalog.products.length}`);
  assert.ok(catalog.categories.length >= 5, 'Expected multiple categories');
  const counts = {};
  for (const p of catalog.products) {
    counts[p.category] = (counts[p.category] || 0) + 1;
  }
  assert.ok(Object.values(counts).some((c) => c >= 8), 'Expected categories with multiple items');
});
