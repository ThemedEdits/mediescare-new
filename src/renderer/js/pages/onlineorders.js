// Online Store Orders: queue tabs, side-by-side prescription verification viewer, product item selector,
// FEFO batch reservation (Accept & Pack), Dispatch, Complete & Print Receipt, Cancellation, and Store Sync settings.
import { h, mount } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { t } from '../strings/index.js';
import { call } from '../api.js';
import { can } from '../state.js';
import { dataTable } from '../ui/table.js';
import { openModal, confirm } from '../ui/modal.js';
import { Form, fieldText, input, select, textarea, checkbox, busy } from '../ui/form.js';
import { toast, toastError } from '../ui/toast.js';
import { kv, docHeader, productPicker } from '../ui/stockui.js';
import * as fmt from '../ui/format.js';

const TABS = [
  { key: 'new', labelKey: 'onlineOrders.tabNew' },
  { key: 'under_review', labelKey: 'onlineOrders.tabReview' },
  { key: 'packed', labelKey: 'onlineOrders.tabPacked' },
  { key: 'dispatched', labelKey: 'onlineOrders.tabDispatched' },
  { key: 'delivered', labelKey: 'onlineOrders.tabCompleted' },
  { key: 'cancelled', labelKey: 'onlineOrders.tabCancelled' },
];

const STATUS_CLASS = {
  new: 'accent',
  under_review: 'warning',
  packed: 'accent',
  dispatched: 'info',
  delivered: 'success',
  cancelled: 'danger',
};

function notifyBadge() {
  window.dispatchEvent(new CustomEvent('mediescare:online-orders-changed'));
}

export async function render(page, { params, navigate }) {
  if (params && params.id) {
    await renderDetail(page, params.id, navigate);
    return;
  }

  let currentTab = params.status && TABS.some((x) => x.key === params.status) ? params.status : 'new';
  let firstAutoTab = !params.status;
  let counts = { new: 0, under_review: 0, packed: 0, dispatched: 0, delivered: 0, cancelled: 0, pendingBadge: 0 };

  const syncBtn = can('online_orders.edit')
    ? h('button.btn', { type: 'button' }, icon('refresh', 'sm'), t('onlineOrders.syncNow'))
    : null;
  const cfgBtn = h('button.btn', { type: 'button' }, icon('settings', 'sm'), t('onlineOrders.syncSettings'));
  const intakeBtn = can('online_orders.edit')
    ? h('button.btn.primary', { type: 'button' }, icon('plus', 'sm'), t('onlineOrders.newOrder'))
    : null;

  page.append(h('div.page-head',
    h('div', h('h1', t('onlineOrders.title')), h('p.sub', t('onlineOrders.sub'))),
    h('div.row', cfgBtn, syncBtn, intakeBtn)));

  const syncBar = h('div.form-note', { style: { marginBottom: '12px', display: 'none' } });
  page.append(syncBar);

  function refreshSyncBar() {
    call('onlineOrders.bridgeConfig', {}).then((cfg) => {
      if (!cfg.websiteUrl) {
        syncBar.style.display = 'flex';
        syncBar.replaceChildren(icon('info', 'sm'), h('div', 'Storefront bridge URL not set. Click "Store sync & API" to link your live website.'));
        return;
      }
      if (cfg.lastSyncError) {
        syncBar.style.display = 'flex';
        syncBar.replaceChildren(icon('alertCircle', 'sm'), h('div', `Storefront sync error (${cfg.websiteUrl}): ${cfg.lastSyncError}`));
        return;
      }
      if (cfg.lastSyncAt && cfg.lastSyncSummary) {
        syncBar.style.display = 'flex';
        syncBar.replaceChildren(icon('check', 'sm'), h('div', `Connected to ${cfg.websiteUrl} — Last synced ${fmt.dateTime(cfg.lastSyncAt)} (${cfg.lastSyncSummary.catalogCount} products pushed, ${cfg.lastSyncSummary.imported} imported)`));
      } else {
        syncBar.style.display = 'flex';
        syncBar.replaceChildren(icon('info', 'sm'), h('div', `Configured for ${cfg.websiteUrl}. Click "Sync store now" to push your inventory.`));
      }
    }).catch(() => {});
  }
  refreshSyncBar();

  const tabBar = h('div.onl-tabs', { role: 'tablist' });
  page.append(tabBar);

  function drawTabs() {
    tabBar.replaceChildren(...TABS.map((tb) => {
      const n = counts[tb.key] || 0;
      return h('button.onl-tab', {
        type: 'button',
        role: 'tab',
        class: currentTab === tb.key ? 'active' : '',
        'aria-selected': String(currentTab === tb.key),
        onclick: () => {
          currentTab = tb.key;
          history.replaceState(null, '', `#/online-orders?status=${tb.key}`);
          drawTabs();
          table.resetPage();
          table.refresh();
        },
      }, h('span', t(tb.labelKey)), h('span.onl-tab-count', String(n)));
    }));
  }

  const columns = [
    {
      key: 'orderNo',
      label: t('onlineOrders.orderNo'),
      render: (r) => h('div',
        h('div.cell-main.row', h('span.mono', r.orderNo), r.hasRxImage ? h('span.badge.warning', t('onlineOrders.rxTag')) : null),
        h('div.cell-sub', r.source === 'website' ? 'Website' : r.source === 'whatsapp' ? 'WhatsApp' : 'Phone')),
    },
    {
      key: 'customerName',
      label: t('onlineOrders.customer'),
      render: (r) => h('div', h('div.cell-main', r.customerName), h('div.cell-sub', r.customerPhone)),
    },
    {
      key: 'deliveryAddress',
      label: t('onlineOrders.delivery'),
      render: (r) => h('div', h('div.cell-main', r.deliveryAddress), h('div.cell-sub', [r.deliveryArea, r.deliverySlot, r.trackingRef].filter(Boolean).join(' - '))),
    },
    {
      key: 'itemCount',
      label: t('onlineOrders.items'),
      align: 'num',
      render: (r) => h('span', r.itemCount > 0 ? String(r.itemCount) : (r.hasRxImage ? 'Rx only' : '0')),
    },
    {
      key: 'paymentMethod',
      label: t('onlineOrders.payment'),
      render: (r) => h('div', h('div', t(`onlineOrders.pay.${r.paymentMethod}`)), h('div.cell-sub', r.paymentStatus === 'paid' ? 'Paid' : 'Due')),
    },
    {
      key: 'total',
      label: t('common.status'),
      align: 'num',
      render: (r) => h('div', h('strong', fmt.money(r.total)), h('div.cell-sub', h(`span.badge.${STATUS_CLASS[r.status] || 'outline'}`, t(`onlineOrders.status.${r.status}`)))),
    },
    {
      key: 'placedAt',
      label: t('onlineOrders.placedAt'),
      render: (r) => fmt.dateTime(r.placedAt),
    },
  ];

  const table = dataTable({
    id: 'online-orders-list',
    columns,
    searchPlaceholder: t('onlineOrders.searchPh'),
    fetch: async (opts) => {
      try {
        let res = await call('onlineOrders.list', { status: currentTab, ...opts });
        if (firstAutoTab && res.counts) {
          firstAutoTab = false;
          if (currentTab === 'new' && res.counts.new === 0 && res.counts.under_review > 0) {
            currentTab = 'under_review';
            res = await call('onlineOrders.list', { status: currentTab, ...opts });
          }
        }
        if (res.counts) counts = res.counts;
        drawTabs();
        notifyBadge();
        return res;
      } catch (err) {
        toastError(err);
        return { rows: [], total: 0 };
      }
    },
    onRowClick: (r) => navigate('online-orders', { id: r.id }),
    empty: { icon: 'globe', title: t('onlineOrders.empty'), text: t('onlineOrders.emptyText') },
  });
  drawTabs();
  page.append(table.el);

  if (syncBtn) {
    syncBtn.onclick = () => busy(syncBtn, null, async () => {
      try {
        const r = await call('onlineOrders.syncNow', {});
        toast(t('onlineOrders.syncDone', { catalog: r.catalogCount, imported: r.imported }), { type: 'success' });
        firstAutoTab = true;
        table.refresh();
        refreshSyncBar();
        notifyBadge();
      } catch (err) {
        refreshSyncBar();
        toastError(err);
      }
    });
  }

  cfgBtn.onclick = () => openBridgeSettingsModal(async () => {
    firstAutoTab = true;
    table.refresh();
    refreshSyncBar();
    notifyBadge();
  });
  if (intakeBtn) intakeBtn.onclick = () => openManualIntakeModal((created) => navigate('online-orders', { id: created.id }));

  const poll = setInterval(() => {
    if (document.body.contains(tabBar) && !document.querySelector('.modal')) {
      table.refresh();
      refreshSyncBar();
    }
  }, 15000);
  return () => clearInterval(poll);
}

async function renderDetail(page, id, navigate) {
  let order;
  try {
    order = await call('onlineOrders.get', { id });
  } catch (err) {
    toastError(err);
    navigate('online-orders');
    return;
  }

  const editable = can('online_orders.edit') && (order.status === 'new' || order.status === 'under_review');
  const approvable = can('online_orders.approve');

  // Local editable state before Save / Accept & Pack
  let draftLines = order.lines.map((l) => ({
    productId: l.productId,
    unitId: l.unitId,
    productName: l.productName,
    genericName: l.genericName,
    unitName: l.unitName,
    qtyUnits: l.qtyUnits,
    unitPrice: l.unitPrice,
    discountAmount: l.discountAmount,
    netAmount: l.netAmount,
    rxRequired: l.rxRequired,
    availableUnreserved: l.availableUnreserved,
    unitFactor: l.unitFactor,
    units: [{ id: l.unitId, name: l.unitName, factor: l.unitFactor, price: l.unitPrice }],
    reservations: l.reservations || [],
  }));
  let dirty = false;

  const backBtn = h('a.btn', { href: `#/online-orders?status=${order.status}` }, icon('chevronLeft', 'sm'), t('onlineOrders.backToQueue'));
  const acceptBtn = (can('online_orders.edit') && (order.status === 'new' || order.status === 'under_review'))
    ? h('button.btn.primary', { type: 'button' }, icon('check', 'sm'), t('onlineOrders.acceptPack'))
    : null;
  const dispatchBtn = (approvable && order.status === 'packed')
    ? h('button.btn.primary', { type: 'button' }, icon('truck', 'sm'), t('onlineOrders.dispatch'))
    : null;
  const completeBtn = (approvable && (order.status === 'packed' || order.status === 'dispatched'))
    ? h('button.btn.primary', { type: 'button' }, icon('printer', 'sm'), t('onlineOrders.completePrint'))
    : null;
  const cancelBtn = (approvable && order.status !== 'delivered' && order.status !== 'cancelled')
    ? h('button.btn.danger', { type: 'button' }, icon('x', 'sm'), t('onlineOrders.cancelReject'))
    : null;
  const billBtn = order.saleId
    ? h('a.btn', { href: `#/sale?id=${order.saleId}` }, icon('receipt', 'sm'), t('onlineOrders.viewBill'))
    : null;
  const reprintBtn = (order.saleId && can('sales.reprint'))
    ? h('button.btn.primary', { type: 'button', onclick: () => call('sales.print', { id: order.saleId, reprint: true }).then(() => toast('Printed')).catch(toastError) }, icon('printer', 'sm'), t('onlineOrders.reprintReceipt'))
    : null;

  page.append(docHeader({
    title: `${order.orderNo} — ${order.customerName}`,
    back: { href: `#/online-orders?status=${order.status}`, label: t('onlineOrders.title') },
    status: h('span.row',
      h(`span.badge.${STATUS_CLASS[order.status] || 'outline'}`, t(`onlineOrders.status.${order.status}`)),
      order.rxRequired ? h('span.badge.warning', t('onlineOrders.rxBadge')) : null),
    sub: `${order.customerPhone} • ${fmt.dateTime(order.placedAt)}`,
    actions: [backBtn, billBtn, reprintBtn, cancelBtn, acceptBtn, dispatchBtn, completeBtn],
  }));

  // Left side: Prescription Verification Viewer + Customer / Delivery Card
  let zoom = 1;
  const rxViewerBody = h('div.onl-rx-frame');
  function drawRxViewer() {
    rxViewerBody.replaceChildren();
    if (!order.rxImageData) {
      rxViewerBody.append(h('div.center.muted', icon('fileText', 'lg'), h('p.small', t('onlineOrders.rxMissing'))));
      return;
    }
    if (order.rxMime === 'application/pdf' || order.rxImageData.startsWith('data:application/pdf')) {
      const link = h('a.btn.primary', { href: order.rxImageData, download: order.rxFilename || `${order.orderNo}-rx.pdf` }, icon('download', 'sm'), t('onlineOrders.downloadRx'));
      rxViewerBody.append(h('div.stack.center', icon('fileText', 'lg'), h('strong', order.rxFilename || t('onlineOrders.openPdfNote')), link));
      return;
    }
    const img = h('img', { src: order.rxImageData, alt: order.rxFilename || 'Prescription', style: { transform: `scale(${zoom})` } });
    rxViewerBody.append(img);
  }
  drawRxViewer();

  const zoomControls = order.rxImageData && !order.rxImageData.startsWith('data:application/pdf')
    ? h('div.row',
      h('button.btn.sm.ghost', { type: 'button', 'aria-label': t('onlineOrders.zoomOut'), onclick: () => { zoom = Math.max(0.6, zoom - 0.25); drawRxViewer(); } }, icon('zoomOut', 'sm')),
      h('button.btn.sm.ghost', { type: 'button', onclick: () => { zoom = 1; drawRxViewer(); } }, t('onlineOrders.zoomReset')),
      h('button.btn.sm.ghost', { type: 'button', 'aria-label': t('onlineOrders.zoomIn'), onclick: () => { zoom = Math.min(3, zoom + 0.25); drawRxViewer(); } }, icon('zoomIn', 'sm')))
    : null;

  const rxCard = h('div.card',
    h('div.card-head', h('h2', t('onlineOrders.rxViewerTitle')), h('span.spacer'), zoomControls),
    h('div.card-body', rxViewerBody));

  const infoCard = h('div.card',
    h('div.card-head', h('h2', t('onlineOrders.customerDetails'))),
    h('div.card-body', kv([
      [t('onlineOrders.customer'), `${order.customerName} (${order.customerPhone})`],
      [t('onlineOrders.address'), [order.deliveryAddress, order.deliveryArea, order.deliveryCity].filter(Boolean).join(', ')],
      [t('onlineOrders.slot'), order.deliverySlot || '-'],
      [t('onlineOrders.payment'), `${t(`onlineOrders.pay.${order.paymentMethod}`)}${order.paymentRef ? ` (${order.paymentRef})` : ''} — ${order.paymentStatus === 'paid' ? 'Paid' : 'Pending'}`],
      order.riderName ? [t('onlineOrders.riderName'), `${order.riderName}${order.riderPhone ? ` (${order.riderPhone})` : ''}`] : null,
      order.trackingRef ? [t('onlineOrders.trackingRef'), order.trackingRef] : null,
      order.saleDocNo ? [t('onlineOrders.viewBill'), order.saleDocNo] : null,
      order.cancelReason ? [t('common.reason'), order.cancelReason] : null,
      order.deliveryNotes ? [t('onlineOrders.notes'), order.deliveryNotes] : null,
    ])));

  // Right side: Medicines Selector (side-by-side verification) + Order Lines + Totals + Notes
  let feeEdited = false;
  const notesInput = textarea({ value: order.pharmacistNotes || '', rows: 2, maxlength: 400, readonly: !editable, oninput: () => { dirty = true; } });
  const deliveryFeeInput = h('input.input', { type: 'number', min: 0, value: String(Math.round((order.deliveryFee || 0) / 100)), readonly: !editable, style: { width: '110px', textAlign: 'right' } });
  deliveryFeeInput.addEventListener('input', () => { feeEdited = true; dirty = true; drawTotals(); });

  const linesHost = h('div');
  const totalsHost = h('div.totals');

  function calcTotals() {
    const subtotal = draftLines.reduce((s, l) => s + l.netAmount, 0);
    const feeRs = Math.max(0, Number(deliveryFeeInput.value) || 0);
    const deliveryFee = Math.round(feeRs * 100);
    return { subtotal, deliveryFee, total: subtotal + deliveryFee };
  }

  function drawTotals() {
    const tVals = calcTotals();
    mount(totalsHost, h('table.diff', h('tbody',
      h('tr', h('td', 'Medicines subtotal'), h('td.num', fmt.money(tVals.subtotal))),
      h('tr', h('td', t('onlineOrders.deliveryFee')), h('td.num', fmt.money(tVals.deliveryFee))),
      h('tr', h('td', h('strong', 'Order total')), h('td.num', h('strong', fmt.money(tVals.total)))))));
  }

  function drawLines() {
    if (!draftLines.length) {
      mount(linesHost, h('div.form-note', icon('info', 'sm'), h('div', 'No medicines added yet. Use the search bar above to add prescribed items.')));
      drawTotals();
      return;
    }
    const rows = draftLines.map((l, idx) => {
      const qtyEl = editable
        ? h('input.input.onl-qty-input', {
          type: 'number', min: 1, max: 1000, value: String(l.qtyUnits),
          style: { width: '76px', textAlign: 'center' },
          onchange: () => {
            const q = Math.max(1, Math.min(1000, Math.floor(Number(qtyEl.value) || 1)));
            l.qtyUnits = q;
            l.netAmount = l.unitPrice * q;
            dirty = true;
            drawLines();
          },
        })
        : h('span', String(l.qtyUnits));

      const unitEl = editable && l.units && l.units.length > 1
        ? h('select.input', {
          onchange: (e) => {
            const picked = l.units.find((u) => u.id === e.target.value);
            if (!picked) return;
            l.unitId = picked.id;
            l.unitName = picked.name;
            l.unitFactor = picked.factor;
            l.unitPrice = picked.price;
            l.netAmount = picked.price * l.qtyUnits;
            dirty = true;
            drawLines();
          },
        }, ...l.units.map((u) => h('option', { value: u.id, selected: u.id === l.unitId }, u.name)))
        : h('span.small.muted', l.unitName);

      const batchTags = l.reservations && l.reservations.length
        ? h('div.small.muted', l.reservations.map((r) => `Batch ${r.batchNo} (${r.expiryDate}) x${r.qty}`).join(', '))
        : null;

      return h('tr',
        h('td',
          h('div.cell-main.row', l.productName, l.rxRequired ? h('span.badge.warning', 'Rx') : null),
          h('div.cell-sub', l.genericName || ''),
          batchTags),
        h('td', unitEl),
        h('td.num', qtyEl),
        h('td.num', fmt.money(l.unitPrice)),
        h('td.num', h('strong', fmt.money(l.netAmount))),
        editable ? h('td.num', h('button.btn.ghost.sm.icon-only', {
          type: 'button', 'aria-label': t('common.remove'),
          onclick: () => { draftLines.splice(idx, 1); dirty = true; drawLines(); },
        }, icon('x', 'sm'))) : null);
    });

    mount(linesHost, h('div.table-wrap', h('table.table.onl-items-table',
      h('thead', h('tr',
        h('th', t('onlineOrders.items')),
        h('th', { style: { width: '90px' } }, 'Unit'),
        h('th.num', { style: { textAlign: 'center', width: '92px' } }, 'Qty'),
        h('th.num', { style: { width: '105px' } }, 'Rate'),
        h('th.num', { style: { width: '115px' } }, 'Amount'),
        editable ? h('th', { style: { width: '40px' } }) : null)),
      h('tbody', ...rows))));
    drawTotals();
  }

  let pickerNode = null;
  if (editable) {
    const picker = productPicker({
      placeholder: t('onlineOrders.addMedicinePh'),
      onPick: async (p) => {
        try {
          const quoteRes = await call('pos.quote', { productId: p.id, qty: 1 });
          const defaultUnit = (quoteRes.units || []).find((u) => u.factor === p.packSize) || (quoteRes.units || [])[0];
          const unitPrice = defaultUnit ? defaultUnit.price : p.mrp;
          const unitId = defaultUnit ? defaultUnit.id : quoteRes.unitId;
          const existing = draftLines.find((x) => x.productId === p.id && x.unitId === unitId);
          if (existing) {
            existing.qtyUnits += 1;
            existing.netAmount = existing.unitPrice * existing.qtyUnits;
          } else {
            draftLines.push({
              productId: p.id,
              unitId,
              productName: p.label,
              genericName: p.genericName,
              unitName: defaultUnit ? defaultUnit.name : p.packUnit,
              qtyUnits: 1,
              unitPrice,
              discountAmount: 0,
              netAmount: unitPrice,
              rxRequired: p.rxRequired,
              unitFactor: defaultUnit ? defaultUnit.factor : p.packSize,
              units: quoteRes.units || [],
              reservations: [],
            });
          }
          dirty = true;
          drawLines();
        } catch (err) { toastError(err); }
      },
    });
    pickerNode = h('div', { style: { marginBottom: '12px' } }, picker);
  }

  const saveItemsBtn = editable ? h('button.btn', { type: 'button' }, icon('check', 'sm'), t('onlineOrders.saveItems')) : null;
  if (saveItemsBtn) {
    saveItemsBtn.onclick = () => busy(saveItemsBtn, null, saveChanges);
  }

  async function saveChanges() {
    const payload = {
      id: order.id,
      lines: draftLines.map((l) => ({ productId: l.productId, unitId: l.unitId, qtyUnits: l.qtyUnits })),
      pharmacistNotes: notesInput.value,
      verifyRx: true,
    };
    if (feeEdited) payload.deliveryFeeRs = Number(deliveryFeeInput.value) || 0;
    const updated = await call('onlineOrders.updateItems', payload);
    order = updated;
    deliveryFeeInput.value = String(Math.round((updated.deliveryFee || 0) / 100));
    feeEdited = false;
    dirty = false;
    drawTotals();
    toast(t('onlineOrders.itemsSaved'), { type: 'success' });
    return updated;
  }

  drawLines();

  const itemsCard = h('div.card',
    h('div.card-head', h('h2', t('onlineOrders.medicinesTitle')), h('span.spacer'), saveItemsBtn),
    h('div.card-body.stack',
      pickerNode,
      linesHost,
      h('div.form-grid',
        fieldText(notesInput, t('onlineOrders.pharmacistNotes')).el,
        fieldText(deliveryFeeInput, t('onlineOrders.deliveryFee')).el),
      totalsHost));

  const resCard = order.reservations && order.reservations.length
    ? h('div.card',
      h('div.card-head', h('h2', t('onlineOrders.reservedBatches'))),
      h('div.card-body', h('div.table-wrap', h('table.table',
        h('thead', h('tr', h('th', 'Batch'), h('th', 'Expiry'), h('th.num', 'Base units'), h('th', 'Status'))),
        h('tbody', ...order.reservations.map((r) => h('tr',
          h('td.mono', r.batchNo), h('td', fmt.date(r.expiryDate)), h('td.num', String(r.qty)), h('td', r.status))))))))
    : null;

  page.append(h('div.onl-split',
    h('div.stack', rxCard, infoCard),
    h('div.stack', itemsCard, resCard)));

  if (acceptBtn) {
    acceptBtn.onclick = () => busy(acceptBtn, null, async () => {
      try {
        if (dirty) await saveChanges();
        await call('onlineOrders.acceptAndPack', { id: order.id, pharmacistNotes: notesInput.value });
        toast(t('onlineOrders.packedDone'), { type: 'success' });
        notifyBadge();
        navigate('online-orders', { id: order.id });
      } catch (err) { toastError(err); }
    });
  }

  if (dispatchBtn) {
    dispatchBtn.onclick = () => openDispatchModal(order, () => {
      notifyBadge();
      navigate('online-orders', { id: order.id });
    });
  }

  if (completeBtn) {
    completeBtn.onclick = () => openCompleteModal(order, () => {
      notifyBadge();
      navigate('online-orders', { id: order.id });
    });
  }

  if (cancelBtn) {
    cancelBtn.onclick = async () => {
      const reason = await confirm({
        title: t('onlineOrders.cancelTitle'),
        text: t('onlineOrders.cancelText'),
        confirmLabel: t('onlineOrders.cancelReject'),
        danger: true,
        requireReason: true,
      });
      if (reason === false) return;
      try {
        await call('onlineOrders.cancel', { id: order.id, reason });
        toast(t('onlineOrders.cancelledDone'), { type: 'success' });
        notifyBadge();
        navigate('online-orders', { id: order.id });
      } catch (err) { toastError(err); }
    };
  }
}

function openDispatchModal(order, onDone) {
  const form = new Form();
  const body = [
    form.errorBox,
    form.add('riderName', fieldText(input({ value: order.riderName || 'Branch Courier', maxlength: 80 }), t('onlineOrders.riderName'))),
    form.add('riderPhone', fieldText(input({ value: order.riderPhone || '', maxlength: 32, placeholder: '03001234567' }), t('onlineOrders.riderPhone'))),
    form.add('trackingRef', fieldText(input({ value: order.trackingRef || `TRK-${order.orderNo.replace(/[^A-Za-z0-9]/g, '')}`, maxlength: 80 }), t('onlineOrders.trackingRef'))),
  ];
  const submit = h('button.btn.primary', { type: 'button' }, t('onlineOrders.dispatch'));
  const cancel = h('button.btn', { type: 'button' }, t('common.cancel'));
  const m = openModal({ title: `${t('onlineOrders.dispatch')} — ${order.orderNo}`, body, footer: [cancel, submit] });
  cancel.onclick = () => m.close();
  submit.onclick = () => busy(submit, null, async () => {
    form.clearErrors();
    try {
      const res = await call('onlineOrders.dispatch', { id: order.id, ...form.values() });
      m.close();
      toast(t('onlineOrders.dispatchedDone', { ref: res.trackingRef }), { type: 'success' });
      onDone();
    } catch (err) { form.showError(err); }
  });
}

function openCompleteModal(order, onDone) {
  const form = new Form();
  const printCb = checkbox(t('onlineOrders.printNow'), { checked: order.autoPrint !== false });
  const methods = [
    { value: 'cod', label: t('onlineOrders.pay.cod') },
    { value: 'easypaisa', label: t('onlineOrders.pay.easypaisa') },
    { value: 'jazzcash', label: t('onlineOrders.pay.jazzcash') },
    { value: 'card', label: t('onlineOrders.pay.card') },
    { value: 'bank', label: t('onlineOrders.pay.bank') },
  ];
  const body = [
    form.errorBox,
    h('div.form-note', icon('info', 'sm'), h('div', `Total payable: ${fmt.money(order.total)} (includes Rs ${(order.deliveryFee / 100).toFixed(0)} delivery).`)),
    form.add('paymentMethod', fieldText(select(methods, { value: order.paymentMethod || 'cod' }), t('onlineOrders.paymentMethod'))),
    form.add('paymentRef', fieldText(input({ value: order.paymentRef || '', maxlength: 80 }), t('onlineOrders.paymentRef'))),
    order.rxRequired ? form.add('doctorName', fieldText(input({ value: 'Online Verified Prescription', maxlength: 120 }), t('onlineOrders.doctorName'))) : null,
    printCb,
  ].filter(Boolean);
  const submit = h('button.btn.primary', { type: 'button' }, t('onlineOrders.completePrint'));
  const cancel = h('button.btn', { type: 'button' }, t('common.cancel'));
  const m = openModal({ title: `${t('onlineOrders.completePrint')} — ${order.orderNo}`, body, footer: [cancel, submit] });
  cancel.onclick = () => m.close();
  submit.onclick = () => busy(submit, null, async () => {
    form.clearErrors();
    try {
      const res = await call('onlineOrders.complete', { id: order.id, ...form.values(), print: printCb.control.checked });
      m.close();
      toast(t('onlineOrders.completedDone', { docNo: res.docNo }), { type: 'success' });
      onDone();
    } catch (err) { form.showError(err); }
  });
}

async function openBridgeSettingsModal(onUpdated) {
  let cfg;
  try {
    cfg = await call('onlineOrders.bridgeConfig', {});
  } catch (err) { toastError(err); return; }

  const form = new Form();
  const autoCb = checkbox(t('onlineOrders.autoSync'), { checked: !!cfg.autoSync });
  const tokenDisplay = h('div');

  const genBtn = can('online_orders.approve')
    ? h('button.btn.sm', { type: 'button' }, icon('key', 'sm'), t('onlineOrders.generateToken'))
    : null;
  if (genBtn) {
    genBtn.onclick = () => busy(genBtn, null, async () => {
      try {
        const res = await call('onlineOrders.generateReadToken', {});
        mount(tokenDisplay, h('div.onl-token-box',
          h('div.small', h('strong', t('onlineOrders.newTokenBanner'))),
          h('div.mono', { style: { marginTop: '6px', fontSize: '12.5px' } }, res.token),
          h('button.btn.sm', { type: 'button', style: { marginTop: '8px' }, onclick: () => { navigator.clipboard.writeText(res.token); toast(t('common.copied')); } }, icon('copy', 'sm'), t('common.copy'))));
      } catch (err) { toastError(err); }
    });
  }

  const body = [
    form.errorBox,
    cfg.lastSyncAt ? h('p.small.muted', `${t('onlineOrders.lastSync')}: ${fmt.dateTime(cfg.lastSyncAt)}${cfg.lastSyncError ? ` (${cfg.lastSyncError})` : ''}`) : null,
    form.add('websiteUrl', fieldText(input({ value: cfg.websiteUrl || '', maxlength: 300, placeholder: 'https://mediescare-store.vercel.app' }), t('onlineOrders.websiteUrl'), { hint: t('onlineOrders.websiteUrlHint') })),
    form.add('bridgeToken', fieldText(input({ type: 'password', value: '', maxlength: 160, placeholder: cfg.bridgeConfigured ? 'Configured (leave blank to keep)' : 'Enter shared bridge secret' }), t('onlineOrders.bridgeToken'), { hint: t('onlineOrders.bridgeTokenHint') })),
    autoCb,
    h('div.form-grid',
      form.add('deliveryFeeRs', fieldText(input({ type: 'number', min: 0, value: String(cfg.deliveryFeeRs ?? 150) }), t('onlineOrders.deliveryFee'))),
      form.add('freeDeliveryAboveRs', fieldText(input({ type: 'number', min: 0, value: String(cfg.freeDeliveryAboveRs ?? 2500) }), t('onlineOrders.freeAboveRs'))),
      form.add('whatsappNumber', fieldText(input({ value: cfg.whatsappNumber || '', maxlength: 30, placeholder: '923001234567' }), t('onlineOrders.whatsappNumber')))),
    h('div.section-title', { style: { marginTop: '12px' } }, t('onlineOrders.readTokenTitle')),
    h('p.small.muted', t('onlineOrders.readTokenHint')),
    h('div.row', h('span.mono.small', cfg.readTokenPrefix ? `Current token: ${cfg.readTokenPrefix}` : 'No read-only token generated yet'), h('span.spacer'), genBtn),
    tokenDisplay,
  ].filter(Boolean);

  const saveBtn = can('online_orders.approve') ? h('button.btn.primary', { type: 'button' }, t('common.saveChanges')) : null;
  const closeBtn = h('button.btn', { type: 'button' }, t('common.close'));
  const m = openModal({ title: t('onlineOrders.bridgeTitle'), body, footer: [closeBtn, saveBtn], size: 'wide' });
  closeBtn.onclick = () => m.close();
  if (saveBtn) {
    saveBtn.onclick = () => busy(saveBtn, null, async () => {
      form.clearErrors();
      try {
        const vals = form.values();
        await call('onlineOrders.saveBridge', { ...vals, autoSync: autoCb.control.checked });
        if (vals.websiteUrl && can('online_orders.edit')) {
          try {
            const sr = await call('onlineOrders.syncNow', {});
            toast(t('onlineOrders.syncDone', { catalog: sr.catalogCount, imported: sr.imported }), { type: 'success' });
          } catch (syncErr) {
            toastError(syncErr);
          }
        } else {
          toast(t('toast.saved'), { type: 'success' });
        }
        m.close();
        if (onUpdated) onUpdated();
      } catch (err) { form.showError(err); }
    });
  }
}

function openManualIntakeModal(onCreated) {
  const form = new Form();
  const picked = [];
  const itemsHost = h('div.stack.tight');
  const drawPicked = () => {
    itemsHost.replaceChildren(...picked.map((x, idx) => h('div.row',
      h('span.grow', `${x.label} (${x.qtyUnits} x ${fmt.money(x.unitPrice)})`),
      h('button.btn.ghost.sm.icon-only', { type: 'button', onclick: () => { picked.splice(idx, 1); drawPicked(); } }, icon('x', 'sm')))));
  };
  const picker = productPicker({
    placeholder: t('onlineOrders.addMedicinePh'),
    onPick: (p) => {
      const ex = picked.find((x) => x.productId === p.id);
      if (ex) ex.qtyUnits += 1;
      else picked.push({ productId: p.id, label: p.label, unitPrice: p.mrp, qtyUnits: 1 });
      drawPicked();
    },
  });

  const body = [
    form.errorBox,
    h('div.form-grid',
      form.add('customerName', fieldText(input({ maxlength: 120 }), t('onlineOrders.customer'), { required: true })),
      form.add('customerPhone', fieldText(input({ maxlength: 32, placeholder: '03001234567' }), 'Phone', { required: true })),
      form.add('deliveryAddress', fieldText(input({ maxlength: 400 }), t('onlineOrders.address'), { required: true, span2: true })),
      form.add('deliverySlot', fieldText(input({ maxlength: 60, value: 'Express (2 hrs)' }), t('onlineOrders.slot'))),
      form.add('paymentMethod', fieldText(select([
        { value: 'cod', label: t('onlineOrders.pay.cod') },
        { value: 'easypaisa', label: t('onlineOrders.pay.easypaisa') },
        { value: 'jazzcash', label: t('onlineOrders.pay.jazzcash') },
        { value: 'bank', label: t('onlineOrders.pay.bank') },
      ], { value: 'cod' }), t('onlineOrders.payment')))),
    h('div.field', h('label', t('onlineOrders.medicinesTitle')), picker, itemsHost),
  ];

  const submit = h('button.btn.primary', { type: 'button' }, t('onlineOrders.intakeCreate'));
  const cancel = h('button.btn', { type: 'button' }, t('common.cancel'));
  const m = openModal({ title: t('onlineOrders.intakeTitle'), body, footer: [cancel, submit], size: 'wide' });
  cancel.onclick = () => m.close();
  submit.onclick = () => busy(submit, null, async () => {
    form.clearErrors();
    try {
      const created = await call('onlineOrders.create', {
        ...form.values(),
        source: 'whatsapp',
        lines: picked.map((x) => ({ productId: x.productId, qtyUnits: x.qtyUnits })),
      });
      m.close();
      notifyBadge();
      onCreated(created);
    } catch (err) { form.showError(err); }
  });
}
