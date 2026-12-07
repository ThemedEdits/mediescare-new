'use strict';
// E-commerce integration tests: read-only catalog API & token security, order/Rx intake sanitization,
// FEFO batch reservation & release, POS counter stock isolation, dispatch, sale/receipt completion, and sync bridge.
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeApp, setUpHeadOffice, signIn } = require('./helpers');
const stock = require('../src/main/core/stock');
const { LanServer } = require('../src/main/sync/lan-server');
const storeBridge = require('../src/main/sync/store-bridge');

async function seedWorld() {
  const app = makeApp();
  const { c: owner } = await setUpHeadOffice(app);
  const sup = await owner.call('suppliers.create', { name: 'Med Distribution' });
  const cat = await owner.call('lookups.create', { kind: 'category', name: 'OTC & Pain Relief' });
  const panadol = await owner.call('products.create', {
    brandName: 'Panadol', genericName: 'Paracetamol', strength: '500mg',
    categoryId: cat.id, baseUnit: 'Tablet', packUnit: 'Strip', packSize: 10,
    mrp: '35', tradePrice: '28', onlineEnabled: true, onlineFeatured: true,
    onlineDescription: 'Effective pain & fever relief.', onlineUsage: '1-2 tablets every 6 hours.', onlinePrecautions: 'Do not exceed 8 tablets in 24h.',
  });
  const sub = await owner.call('products.create', {
    brandName: 'Calpol', genericName: 'Paracetamol', strength: '500mg',
    categoryId: cat.id, baseUnit: 'Tablet', packUnit: 'Strip', packSize: 10,
    mrp: '32', tradePrice: '24', onlineEnabled: true,
  });
  const rxMed = await owner.call('products.create', {
    brandName: 'Augmentin', genericName: 'Co-Amoxiclav', strength: '625mg',
    categoryId: cat.id, baseUnit: 'Tablet', packUnit: 'Box', packSize: 6,
    mrp: '480', tradePrice: '390', rxRequired: true, onlineEnabled: true,
  });
  const outMed = await owner.call('products.create', {
    brandName: 'Brufen', genericName: 'Ibuprofen', strength: '400mg',
    categoryId: cat.id, baseUnit: 'Tablet', packUnit: 'Strip', packSize: 10,
    mrp: '45', tradePrice: '34', onlineEnabled: true,
  });

  // Two batches on Panadol for FEFO testing: B-EARLY (expires +100 days, 2 strips = 20 tabs) & B-LATE (+400 days, 3 strips = 30 tabs)
  await owner.call('purchases.saveGrn', {
    supplierId: sup.id, invoiceNo: 'GRN-1', post: true,
    lines: [
      { productId: panadol.id, batchNo: 'B-LATE', expiryDate: stock.addDays(stock.today(), 400), qty: 30, price: '28', mrp: '35' },
      { productId: panadol.id, batchNo: 'B-EARLY', expiryDate: stock.addDays(stock.today(), 100), qty: 20, price: '28', mrp: '35' },
      { productId: rxMed.id, batchNo: 'AUG-1', expiryDate: stock.addDays(stock.today(), 250), qty: 12, price: '390', mrp: '480' },
      { productId: sub.id, batchNo: 'CAL-1', expiryDate: stock.addDays(stock.today(), 300), qty: 10, price: '24', mrp: '32' },
    ],
  });
  return { app, owner, panadol, sub, rxMed, outMed };
}

test('read-only store API serves sanitized catalog, zero-stock flag, substitutes, and blocks writes with 403', async () => {
  const { app, owner, panadol, outMed } = await seedWorld();
  const srv = new LanServer(app, { port: 0, discovery: false });
  await srv.start();
  const baseUrl = `http://127.0.0.1:${srv.port}`;

  try {
    // Missing auth -> 401
    const unauth = await fetch(`${baseUrl}/api/store/catalog`);
    assert.equal(unauth.status, 401);

    // Generate read-only token via RPC
    const tok = await owner.call('onlineOrders.generateReadToken', {});
    assert.ok(tok.token.startsWith('mc_ro_'));
    // Hash is stored instead of plaintext token
    assert.notEqual(app.localGet('store_read_token_hash'), tok.token);

    const headers = { authorization: `Bearer ${tok.token}` };

    const healthRes = await fetch(`${baseUrl}/api/store/health`, { headers });
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);
    assert.equal(health.mode, 'readonly');

    const catRes = await fetch(`${baseUrl}/api/store/catalog`, { headers });
    assert.equal(catRes.status, 200);
    const cat = await catRes.json();
    const raw = JSON.stringify(cat);
    // Ensure sensitive financial/cost fields NEVER leak
    assert.ok(!raw.includes('tradePrice') && !raw.includes('trade_price') && !raw.includes('stockValue'));

    const pItem = cat.products.find((p) => p.id === panadol.id);
    assert.equal(pItem.availableQty, 50);
    assert.equal(pItem.packsAvailable, 5);
    assert.equal(pItem.looseAvailable, 0);
    assert.ok(pItem.availableText.includes('5 Strip'));
    assert.equal(pItem.batchCount, 2);
    assert.ok(pItem.nearestExpiry);
    assert.equal(pItem.inStock, true);
    assert.equal(pItem.usageInstructions, '1-2 tablets every 6 hours.');

    const oItem = cat.products.find((p) => p.id === outMed.id);
    assert.equal(oItem.inStock, false);
    assert.equal(oItem.stockStatus, 'out_of_stock');

    // Product detail includes same-generic substitutes (Calpol for Panadol)
    const detRes = await fetch(`${baseUrl}/api/store/catalog/${panadol.id}`, { headers });
    assert.equal(detRes.status, 200);
    const det = await detRes.json();
    assert.equal(det.substitutes.length, 1);
    assert.equal(det.substitutes[0].brandName, 'Calpol');

    // Read-only token strictly refused on mutations (403 READ_ONLY_TOKEN)
    const mutRes = await fetch(`${baseUrl}/api/store/orders`, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ customerName: 'Test' }),
    });
    assert.equal(mutRes.status, 403);
    const mutBody = await mutRes.json();
    assert.equal(mutBody.code, 'READ_ONLY_TOKEN');
  } finally {
    await srv.stop();
    app.close();
  }
});

test('bridge intake sanitizes uploads, reserves FEFO batches across accept/pack, isolates POS counter stock, and completes receipt', async () => {
  const { app, owner, panadol, rxMed } = await seedWorld();
  await owner.call('onlineOrders.saveBridge', {
    websiteUrl: 'https://mediescare-test.vercel.app',
    bridgeToken: 'secret-bridge-key-123',
    deliveryFeeRs: 150,
    freeDeliveryAboveRs: 5000,
  });

  const srv = new LanServer(app, { port: 0, discovery: false });
  await srv.start();
  const baseUrl = `http://127.0.0.1:${srv.port}`;

  try {
    const bridgeHeaders = {
      authorization: 'Bearer secret-bridge-key-123',
      'content-type': 'application/json',
    };

    // Reject malicious/unsupported SVG Rx mime type
    const badRx = await fetch(`${baseUrl}/api/store/orders`, {
      method: 'POST',
      headers: bridgeHeaders,
      body: JSON.stringify({
        customerName: 'Ali',
        customerPhone: '03001234567',
        deliveryAddress: 'Lahore',
        rxImageData: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
      }),
    });
    assert.equal(badRx.status, 400);

    // Valid Rx-only upload goes to under_review
    const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const postRes = await fetch(`${baseUrl}/api/store/orders`, {
      method: 'POST',
      headers: bridgeHeaders,
      body: JSON.stringify({
        externalId: 'web-ord-101',
        customerName: 'Ayesha <script>Khan</script>',
        customerPhone: '+92-300-1112233',
        deliveryAddress: 'Plot 5, Model Town, Lahore',
        deliverySlot: 'Evening 5-8 PM',
        paymentMethod: 'cod',
        rxImageData: tinyPng,
        rxFilename: '../../rx.png',
        lines: [],
      }),
    });
    assert.equal(postRes.status, 201);
    const created = await postRes.json();
    assert.equal(created.status, 'under_review');

    // Duplicate externalId is idempotent
    const dupRes = await fetch(`${baseUrl}/api/store/orders`, {
      method: 'POST',
      headers: bridgeHeaders,
      body: JSON.stringify({ externalId: 'web-ord-101', customerName: 'Ayesha', customerPhone: '03001112233', deliveryAddress: 'Lahore', rxImageData: tinyPng }),
    });
    assert.equal(dupRes.status, 200);
    assert.equal((await dupRes.json()).duplicate, true);

    const ord = await owner.call('onlineOrders.get', { id: created.id });
    assert.equal(ord.customerName, 'Ayesha scriptKhan/script'); // stripped angle brackets
    assert.equal(ord.rxFilename, '.._.._rx.png');

    // Pharmacist reviews Rx and adds 3 strips (30 tablets) of Panadol + 1 box (6 tablets) of Augmentin
    await owner.call('onlineOrders.updateItems', {
      id: ord.id,
      lines: [
        { productId: panadol.id, qtyUnits: 3 },
        { productId: rxMed.id, qtyUnits: 1 },
      ],
      pharmacistNotes: 'Verified Rx from Dr. Bilal',
      verifyRx: true,
    });

    // Accept & Pack allocates FEFO: B-EARLY (20 tabs) + 10 tabs from B-LATE!
    const packed = await owner.call('onlineOrders.acceptAndPack', { id: ord.id });
    assert.equal(packed.status, 'packed');
    assert.equal(packed.reservations.length, 3); // 2 batches for Panadol + 1 for Augmentin
    const panRes = packed.reservations.filter((r) => r.productId === panadol.id);
    assert.equal(panRes[0].batchNo, 'B-EARLY');
    assert.equal(panRes[0].qty, 20);
    assert.equal(panRes[1].batchNo, 'B-LATE');
    assert.equal(panRes[1].qty, 10);

    // POS counter can only quote the remaining 20 unreserved tablets of Panadol (not 50!)
    const posQ = await owner.call('pos.quote', { productId: panadol.id, qty: 2 });
    assert.equal(posQ.available, 20);
    assert.equal(posQ.short, 0);
    assert.equal(posQ.pieces.reduce((s, p) => s + p.qty, 0), 20);
    assert.equal(posQ.pieces[0].batchNo, 'B-LATE');
    const shortQ = await owner.call('pos.quote', { productId: panadol.id, qty: 3 });
    assert.equal(shortQ.available, 20);
    assert.equal(shortQ.short, 10);

    // Storefront catalog reflects reduced unreserved stock (20 available, 2 packs)
    const tok = await owner.call('onlineOrders.generateReadToken', {});
    const catMid = await (await fetch(`${baseUrl}/api/store/catalog/${panadol.id}`, { headers: { authorization: `Bearer ${tok.token}` } })).json();
    assert.equal(catMid.product.availableQty, 20);

    // Dispatch with rider info
    const dispatched = await owner.call('onlineOrders.dispatch', {
      id: ord.id,
      riderName: 'Usman Rider',
      riderPhone: '03214445566',
      trackingRef: 'MED-TRK-9',
    });
    assert.equal(dispatched.status, 'dispatched');
    assert.equal(dispatched.trackingRef, 'MED-TRK-9');

    // Open cashier shift & complete order -> creates POS sale, deducts stock, logs prescription, prints delivery receipt
    await owner.call('shifts.open', { openingCash: '0' });
    const done = await owner.call('onlineOrders.complete', { id: ord.id, paymentMethod: 'cod' });
    assert.equal(done.order.status, 'delivered');
    assert.equal(done.order.paymentStatus, 'paid');
    assert.ok(done.saleId);
    assert.ok(app.printed.length >= 1);
    const receiptHtml = app.printed[app.printed.length - 1].html;
    assert.ok(receiptHtml.includes('ONLINE DELIVERY RECEIPT'));
    assert.ok(receiptHtml.includes('MED-TRK-9'));
    assert.ok(receiptHtml.includes('Delivery fee'));

    // Physical stock for Panadol is now 20 tablets (50 - 30 sold), reservations consumed
    const remainingPan = await owner.call('products.get', { id: panadol.id });
    assert.equal(remainingPan.onHand, 20);

    // Test cancellation releases active FEFO reservation back to POS
    const ord2 = await owner.call('onlineOrders.create', {
      customerName: 'Bilal Ahmed',
      customerPhone: '03331234567',
      deliveryAddress: 'DHA Phase 5, Lahore',
      lines: [{ productId: panadol.id, qtyUnits: 2 }],
    });
    await owner.call('onlineOrders.acceptAndPack', { id: ord2.id });
    // Now 0 Panadol left for counter!
    const blockedQ = await owner.call('pos.quote', { productId: panadol.id, qty: 1 });
    assert.equal(blockedQ.available, 0);
    assert.equal(blockedQ.short, 10);
    // Cancel releases the 20 tablets
    const cancelled = await owner.call('onlineOrders.cancel', { id: ord2.id, reason: 'Customer unreachable' });
    assert.equal(cancelled.status, 'cancelled');
    const afterCancelQuote = await owner.call('pos.quote', { productId: panadol.id, qty: 2 });
    assert.equal(afterCancelQuote.available, 20);
    assert.equal(afterCancelQuote.pieces[0].qty, 20);
  } finally {
    await srv.stop();
    app.close();
  }
});

test('bidirectional store-bridge pushes catalog & pulls website orders cleanly', async () => {
  const { app, owner, panadol } = await seedWorld();
  await owner.call('onlineOrders.saveBridge', {
    websiteUrl: 'https://mediescare-store.vercel.app',
    bridgeToken: 'bridge-xyz',
  });

  let receivedPush = null;
  const fakeFetch = async (url, init) => {
    const body = JSON.parse(init.body);
    if (!body.orderAcknowledgements) receivedPush = body;
    return {
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify({
          ok: true,
          serverTime: '2026-11-28T10:00:00.000Z',
          newOrders: body.orderAcknowledgements ? [] : [
            {
              externalId: 'vercel-ord-55',
              customerName: 'Sana Mir',
              customerPhone: '03451239876',
              deliveryAddress: 'Clifton Block 2, Karachi',
              paymentMethod: 'easypaisa',
              paymentRef: 'EP-99887',
              lines: [{ productId: panadol.id, qtyUnits: 2 }],
            },
          ],
        });
      },
    };
  };

  const res = await storeBridge.runBridgeSync(app, { fetchImpl: fakeFetch });
  assert.equal(res.ok, true);
  assert.equal(res.catalogCount, 4);
  assert.equal(res.imported, 1);
  assert.ok(receivedPush.products.some((p) => p.brandName === 'Panadol' && p.availableQty === 50));

  const list = await owner.call('onlineOrders.list', { status: 'new' });
  assert.equal(list.rows.length, 1);
  assert.equal(list.rows[0].customerName, 'Sana Mir');
  assert.equal(list.rows[0].paymentMethod, 'easypaisa');

  app.close();
});

test('customer inquiries sync bidirectionally via store-bridge, notify desk, appear in global search, and support replies', async () => {
  const { app, owner } = await seedWorld();
  await owner.call('onlineOrders.saveBridge', {
    websiteUrl: 'https://mediescare-store.vercel.app',
    bridgeToken: 'bridge-inq-123',
  });

  const pushedBodies = [];
  const fakeFetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    pushedBodies.push(body);
    return {
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify({
          ok: true,
          serverTime: '2026-12-02T12:00:00.000Z',
          newOrders: [],
          newInquiries: body.inquiryAcknowledgements || body.orderAcknowledgements ? [] : [
            {
              externalId: 'msg_web_101',
              firstName: 'Zainab',
              lastName: 'Malik',
              email: 'zainab@example.com',
              phone: '03333975565',
              message: 'Do you have Augmentin 625mg available for same-day delivery?',
              createdAt: '2026-12-02T11:55:00.000Z',
            },
          ],
        });
      },
    };
  };

  const syncRes = await storeBridge.runBridgeSync(app, { fetchImpl: fakeFetch });
  assert.equal(syncRes.ok, true);
  assert.equal(syncRes.importedInquiries, 1);
  assert.ok(pushedBodies.some((b) => Array.isArray(b.inquiryAcknowledgements) && b.inquiryAcknowledgements[0].externalId === 'msg_web_101'));

  const list = await owner.call('customerInquiries.list', { status: 'new' });
  assert.equal(list.rows.length, 1);
  const inq = list.rows[0];
  assert.equal(inq.customerName, 'Zainab Malik');
  assert.equal(inq.email, 'zainab@example.com');
  assert.ok(inq.inquiryNo.startsWith('INQ-'));

  // Bell notification & Ctrl+K global search include new inquiry
  const notes = await owner.call('notifications.list', {});
  assert.ok(notes.items.some((n) => n.key === 'customerInquiries.new' && n.count === 1));
  const search = await owner.call('search.global', { q: 'Zainab' });
  assert.ok(search.groups.some((g) => g.key === 'customerInquiries' && g.items[0].id === inq.id));

  // Save note moves new -> in_progress, then resolve syncs status & staff reply back to website
  const progressed = await owner.call('customerInquiries.saveNote', {
    id: inq.id,
    responseText: 'Yes, Augmentin 625mg is in stock. Checking delivery slot.',
    repliedVia: 'whatsapp',
  });
  assert.equal(progressed.status, 'in_progress');
  assert.equal(progressed.repliedVia, 'whatsapp');

  const resolved = await owner.call('customerInquiries.setStatus', {
    id: inq.id,
    status: 'resolved',
    responseText: 'Yes, Augmentin 625mg is available in stock and ready for express delivery.',
    repliedVia: 'desk',
  });
  assert.equal(resolved.status, 'resolved');
  assert.ok(resolved.resolvedAt);

  // Next bridge sync sends inquiryUpdates containing response + resolved status
  await storeBridge.runBridgeSync(app, { fetchImpl: fakeFetch });
  const lastCatalogPush = pushedBodies.filter((b) => Array.isArray(b.inquiryUpdates)).pop();
  assert.ok(lastCatalogPush);
  assert.equal(lastCatalogPush.inquiryUpdates[0].externalId, 'msg_web_101');
  assert.equal(lastCatalogPush.inquiryUpdates[0].status, 'resolved');
  assert.ok(lastCatalogPush.inquiryUpdates[0].staffNotes.includes('Augmentin 625mg'));

  // Manual walk-in inquiry creation works too
  const manual = await owner.call('customerInquiries.create', {
    firstName: 'Hamza',
    lastName: 'Tariq',
    phone: '03001234567',
    source: 'phone',
    message: 'Called to confirm insulin cold-chain delivery.',
  });
  assert.equal(manual.source, 'phone');
  assert.equal(manual.status, 'new');

  app.close();
});
