// Customer Inquiries: synced website contact form messages, queue tabs, customer contact actions, and synced responses.
import { h } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { t } from '../strings/index.js';
import { call } from '../api.js';
import { can } from '../state.js';
import { dataTable } from '../ui/table.js';
import { openModal } from '../ui/modal.js';
import { Form, fieldText, input, select, textarea, busy } from '../ui/form.js';
import { toast, toastError } from '../ui/toast.js';
import { kv, docHeader } from '../ui/stockui.js';
import * as fmt from '../ui/format.js';

const TABS = [
  { key: 'new', labelKey: 'customerInquiries.tabNew' },
  { key: 'in_progress', labelKey: 'customerInquiries.tabInProgress' },
  { key: 'resolved', labelKey: 'customerInquiries.tabResolved' },
  { key: 'archived', labelKey: 'customerInquiries.tabArchived' },
  { key: 'all', labelKey: 'customerInquiries.tabAll' },
];

const STATUS_CLASS = {
  new: 'accent',
  in_progress: 'warning',
  resolved: 'success',
  archived: 'outline',
};

const QUICK_REPLIES = [
  {
    label: 'In stock',
    text: 'Thank you for reaching out to MediesCare Pharmacy. The requested medicine is currently available in stock. You can place your order online or reply on WhatsApp for express dispatch.',
  },
  {
    label: 'Prescription needed',
    text: 'Thank you for contacting MediesCare Pharmacy. This medicine requires a valid doctor prescription. Please upload a clear prescription photo at checkout or share it with us on WhatsApp (+92 333 3975565).',
  },
  {
    label: 'Delivery update',
    text: 'Your inquiry has been reviewed by our pharmacy dispatch desk. Standard delivery is completed within the selected delivery slot. Please share your order # if you need live rider tracking.',
  },
  {
    label: 'Pharmacist callback',
    text: 'Our licensed pharmacist has reviewed your inquiry and will follow up shortly with dosage and availability guidance.',
  },
];

function notifyBadge() {
  window.dispatchEvent(new CustomEvent('mediescare:customer-inquiries-changed'));
}

function formatWhatsappDigits(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) digits = digits.slice(2);
  else if (digits.startsWith('0') && digits.length === 11) digits = `92${digits.slice(1)}`;
  else if (digits.length === 10 && digits.startsWith('3')) digits = `92${digits}`;
  return digits;
}

export async function render(page, { params, navigate }) {
  if (params && params.id) {
    await renderDetail(page, params.id, navigate);
    return;
  }

  let currentTab = params.status && TABS.some((x) => x.key === params.status) ? params.status : 'new';
  let firstAutoTab = !params.status;
  let counts = { new: 0, in_progress: 0, resolved: 0, archived: 0, all: 0, pendingBadge: 0 };

  const syncBtn = can('customer_inquiries.edit')
    ? h('button.btn', { type: 'button' }, icon('refresh', 'sm'), t('customerInquiries.syncNow'))
    : null;
  const intakeBtn = can('customer_inquiries.create')
    ? h('button.btn.primary', { type: 'button' }, icon('plus', 'sm'), t('customerInquiries.newInquiry'))
    : null;

  page.append(h('div.page-head',
    h('div', h('h1', t('customerInquiries.title')), h('p.sub', t('customerInquiries.sub'))),
    h('div.row', syncBtn, intakeBtn)));

  const syncBar = h('div.form-note', { style: { marginBottom: '12px', display: 'none' } });
  page.append(syncBar);

  function refreshSyncBar() {
    if (!can('online_orders.view')) return;
    call('onlineOrders.bridgeConfig', {}).then((cfg) => {
      if (!cfg.websiteUrl) {
        syncBar.style.display = 'flex';
        syncBar.replaceChildren(icon('info', 'sm'), h('div', 'Storefront bridge URL not set. Configure Store sync under Online orders to pull website inquiries automatically.'));
        return;
      }
      if (cfg.lastSyncError) {
        syncBar.style.display = 'flex';
        syncBar.replaceChildren(icon('alertCircle', 'sm'), h('div', `Storefront sync error (${cfg.websiteUrl}): ${cfg.lastSyncError}`));
        return;
      }
      if (cfg.lastSyncAt && cfg.lastSyncSummary) {
        const importedInq = Number(cfg.lastSyncSummary.importedInquiries) || 0;
        syncBar.style.display = 'flex';
        syncBar.replaceChildren(icon('check', 'sm'), h('div', `Connected to ${cfg.websiteUrl} - Last synced ${fmt.dateTime(cfg.lastSyncAt)} (${importedInq} new inquiry(ies) imported)`));
      } else {
        syncBar.style.display = 'flex';
        syncBar.replaceChildren(icon('info', 'sm'), h('div', `Configured for ${cfg.websiteUrl}. Click "Sync inquiries now" to pull new website contact submissions.`));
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
          history.replaceState(null, '', `#/customer-inquiries?status=${tb.key}`);
          drawTabs();
          table.resetPage();
          table.refresh();
        },
      }, h('span', t(tb.labelKey)), h('span.onl-tab-count', String(n)));
    }));
  }

  const columns = [
    {
      key: 'inquiryNo',
      label: t('customerInquiries.inquiryNo'),
      render: (r) => h('div',
        h('div.cell-main.row', h('span.mono', r.inquiryNo)),
        h('div.cell-sub', t(`customerInquiries.source.${r.source}`))),
    },
    {
      key: 'customerName',
      label: t('customerInquiries.customer'),
      render: (r) => h('div',
        h('div.cell-main', r.customerName),
        h('div.cell-sub', [r.phone, r.email].filter(Boolean).join(' - '))),
    },
    {
      key: 'message',
      label: t('customerInquiries.message'),
      render: (r) => h('div',
        h('div.inq-msg-preview', r.message),
        r.responseText ? h('div.cell-sub', `Replied: ${r.responseText.slice(0, 64)}${r.responseText.length > 64 ? '...' : ''}`) : null),
    },
    {
      key: 'status',
      label: t('common.status'),
      render: (r) => h('div',
        h(`span.badge.${STATUS_CLASS[r.status] || 'outline'}`, t(`customerInquiries.status.${r.status}`)),
        r.repliedVia ? h('div.cell-sub', t(`customerInquiries.channel.${r.repliedVia}`)) : null),
    },
    {
      key: 'submittedAt',
      label: t('customerInquiries.submittedAt'),
      render: (r) => fmt.dateTime(r.submittedAt),
    },
  ];

  const table = dataTable({
    id: 'customer-inquiries-list',
    columns,
    searchPlaceholder: t('customerInquiries.searchPh'),
    fetch: async (opts) => {
      try {
        let res = await call('customerInquiries.list', { status: currentTab, ...opts });
        if (firstAutoTab && res.counts) {
          firstAutoTab = false;
          if (currentTab === 'new' && res.counts.new === 0 && res.counts.in_progress > 0) {
            currentTab = 'in_progress';
            res = await call('customerInquiries.list', { status: currentTab, ...opts });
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
    onRowClick: (r) => navigate('customer-inquiries', { id: r.id }),
    empty: { icon: 'mail', title: t('customerInquiries.empty'), text: t('customerInquiries.emptyText') },
  });
  drawTabs();
  page.append(table.el);

  if (syncBtn) {
    syncBtn.onclick = () => busy(syncBtn, null, async () => {
      try {
        const r = await call('customerInquiries.syncNow', {});
        toast(t('customerInquiries.syncDone', {
          orders: r.imported || 0,
          inquiries: r.importedInquiries || 0,
        }), { type: 'success' });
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

  if (intakeBtn) {
    intakeBtn.onclick = () => openManualInquiryModal((created) => {
      notifyBadge();
      navigate('customer-inquiries', { id: created.id });
    });
  }

  const poll = setInterval(() => {
    if (document.body.contains(tabBar) && !document.querySelector('.modal')) {
      table.refresh();
      refreshSyncBar();
    }
  }, 15000);
  return () => clearInterval(poll);
}

async function renderDetail(page, id, navigate) {
  let inq;
  try {
    inq = await call('customerInquiries.get', { id });
  } catch (err) {
    toastError(err);
    navigate('customer-inquiries');
    return;
  }

  const canEdit = can('customer_inquiries.edit');
  const canApprove = can('customer_inquiries.approve');

  const backBtn = h('a.btn', { href: `#/customer-inquiries?status=${inq.status}` }, icon('chevronLeft', 'sm'), t('customerInquiries.backToQueue'));
  const progressBtn = (canApprove && inq.status === 'new')
    ? h('button.btn', { type: 'button' }, t('customerInquiries.markInProgress'))
    : null;
  const archiveBtn = (canApprove && inq.status !== 'archived')
    ? h('button.btn', { type: 'button' }, t('customerInquiries.archive'))
    : null;
  const reopenBtn = (canApprove && (inq.status === 'resolved' || inq.status === 'archived'))
    ? h('button.btn', { type: 'button' }, t('customerInquiries.reopen'))
    : null;

  page.append(docHeader({
    title: `${inq.inquiryNo} - ${inq.customerName}`,
    back: { href: `#/customer-inquiries?status=${inq.status}`, label: t('customerInquiries.title') },
    status: h('span.row',
      h(`span.badge.${STATUS_CLASS[inq.status] || 'outline'}`, t(`customerInquiries.status.${inq.status}`)),
      h('span.badge.outline', t(`customerInquiries.source.${inq.source}`))),
    sub: `${inq.phone}${inq.email ? ` - ${inq.email}` : ''} - ${fmt.dateTime(inq.submittedAt)}`,
    actions: [backBtn, progressBtn, reopenBtn, archiveBtn],
  }));

  const responseCtrl = textarea({
    rows: 6,
    maxlength: 1500,
    value: inq.responseText || '',
    placeholder: t('customerInquiries.responsePh'),
    readonly: !canEdit && !canApprove,
  });

  const channelOptions = [
    { value: 'desk', label: t('customerInquiries.channel.desk') },
    { value: 'whatsapp', label: t('customerInquiries.channel.whatsapp') },
    { value: 'email', label: t('customerInquiries.channel.email') },
    { value: 'phone', label: t('customerInquiries.channel.phone') },
    { value: 'note', label: t('customerInquiries.channel.note') },
  ];
  const channelCtrl = select(channelOptions, {
    value: inq.repliedVia || 'desk',
    disabled: !canEdit && !canApprove,
  });

  const infoCard = h('div.card',
    h('div.card-head', h('h2', t('customerInquiries.customerCard'))),
    h('div.card-body', kv([
      [t('customerInquiries.customer'), inq.customerName],
      ['Phone', inq.phone],
      ['Email', inq.email || '-'],
      ['Source', t(`customerInquiries.source.${inq.source}`)],
      [t('customerInquiries.submittedAt'), fmt.dateTime(inq.submittedAt)],
      inq.linkedCustomerName
        ? ['POS Profile', h('a.link', { href: `#/customer?id=${inq.customerId}` }, inq.linkedCustomerName)]
        : null,
      inq.repliedAt ? ['Last Response', `${fmt.dateTime(inq.repliedAt)}${inq.repliedByName ? ` (${inq.repliedByName})` : ''}`] : null,
      inq.resolvedAt ? ['Resolved At', `${fmt.dateTime(inq.resolvedAt)}${inq.resolvedByName ? ` (${inq.resolvedByName})` : ''}`] : null,
    ].filter(Boolean))));

  const messageCard = h('div.card',
    h('div.card-head', h('h2', t('customerInquiries.messageCard'))),
    h('div.card-body', h('div.inq-message-box', inq.message)));

  const waDigits = formatWhatsappDigits(inq.phone);
  const draftMessage = () => (responseCtrl.value.trim()
    || `Hello ${inq.firstName || inq.customerName}, regarding your inquiry (${inq.inquiryNo}) at MediesCare Pharmacy: `);

  const waBtn = waDigits
    ? h('button.btn', {
      type: 'button',
      onclick: () => {
        channelCtrl.value = 'whatsapp';
        window.open(`https://wa.me/${waDigits}?text=${encodeURIComponent(draftMessage())}`, '_blank');
      },
    }, icon('messageCircle', 'sm'), t('customerInquiries.replyWhatsapp'))
    : null;

  const emailBtn = inq.email
    ? h('button.btn', {
      type: 'button',
      onclick: () => {
        channelCtrl.value = 'email';
        const subj = `MediesCare Pharmacy Support (${inq.inquiryNo})`;
        window.open(`mailto:${encodeURIComponent(inq.email)}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(draftMessage())}`, '_blank');
      },
    }, icon('mail', 'sm'), t('customerInquiries.replyEmail'))
    : null;

  const callBtn = h('button.btn', {
    type: 'button',
    onclick: () => {
      channelCtrl.value = 'phone';
      window.open(`tel:${inq.phone}`, '_blank');
    },
  }, icon('phone', 'sm'), t('customerInquiries.callCustomer'));

  const copyPhoneBtn = h('button.btn', {
    type: 'button',
    onclick: () => { navigator.clipboard.writeText(inq.phone); toast(t('common.copied')); },
  }, icon('copy', 'sm'), t('customerInquiries.copyPhone'));

  const copyEmailBtn = inq.email
    ? h('button.btn', {
      type: 'button',
      onclick: () => { navigator.clipboard.writeText(inq.email); toast(t('common.copied')); },
    }, icon('copy', 'sm'), t('customerInquiries.copyEmail'))
    : null;

  const outreachCard = h('div.card',
    h('div.card-head', h('h2', t('customerInquiries.quickReplyCard'))),
    h('div.card-body',
      h('div.inq-actions-grid', waBtn, emailBtn, callBtn, copyPhoneBtn, copyEmailBtn)));

  const templatesRow = (canEdit || canApprove)
    ? h('div.inq-templates', ...QUICK_REPLIES.map((tpl) => h('button.inq-chip', {
      type: 'button',
      onclick: () => {
        responseCtrl.value = responseCtrl.value.trim()
          ? `${responseCtrl.value.trim()}\n\n${tpl.text}`
          : tpl.text;
        responseCtrl.focus();
      },
    }, `+ ${tpl.label}`)))
    : null;

  const saveBtn = canEdit
    ? h('button.btn', { type: 'button' }, icon('check', 'sm'), t('customerInquiries.saveNote'))
    : null;
  const resolveBtn = canApprove
    ? h('button.btn.primary', { type: 'button' }, icon('send', 'sm'), t('customerInquiries.saveResolve'))
    : null;

  const responseCard = h('div.card',
    h('div.card-head', h('h2', t('customerInquiries.responseCard'))),
    h('div.card-body.stack',
      templatesRow,
      fieldText(responseCtrl, t('customerInquiries.responseCard')).el,
      fieldText(channelCtrl, t('customerInquiries.replyChannel')).el,
      h('div.row', h('span.spacer'), saveBtn, resolveBtn)));

  page.append(h('div.onl-split',
    h('div.stack', messageCard, outreachCard, infoCard),
    h('div.stack', responseCard)));

  if (saveBtn) {
    saveBtn.onclick = () => busy(saveBtn, null, async () => {
      try {
        await call('customerInquiries.saveNote', {
          id: inq.id,
          responseText: responseCtrl.value,
          repliedVia: channelCtrl.value,
        });
        toast(t('customerInquiries.saved'), { type: 'success' });
        notifyBadge();
        navigate('customer-inquiries', { id: inq.id });
      } catch (err) { toastError(err); }
    });
  }

  async function changeStatus(status, triggerBtn) {
    await busy(triggerBtn, null, async () => {
      try {
        await call('customerInquiries.setStatus', {
          id: inq.id,
          status,
          responseText: responseCtrl.value,
          repliedVia: channelCtrl.value,
        });
        toast(t('customerInquiries.statusUpdated', { status: t(`customerInquiries.status.${status}`) }), { type: 'success' });
        notifyBadge();
        navigate('customer-inquiries', { id: inq.id });
      } catch (err) { toastError(err); }
    });
  }

  if (resolveBtn) resolveBtn.onclick = () => changeStatus('resolved', resolveBtn);
  if (progressBtn) progressBtn.onclick = () => changeStatus('in_progress', progressBtn);
  if (archiveBtn) archiveBtn.onclick = () => changeStatus('archived', archiveBtn);
  if (reopenBtn) reopenBtn.onclick = () => changeStatus('in_progress', reopenBtn);
}

function openManualInquiryModal(onCreated) {
  const form = new Form();
  const body = [
    form.errorBox,
    h('div.form-grid',
      form.add('firstName', fieldText(input({ maxlength: 80 }), 'First name', { required: true })),
      form.add('lastName', fieldText(input({ maxlength: 80 }), 'Last name')),
      form.add('phone', fieldText(input({ maxlength: 32, placeholder: '03333975565' }), 'Phone', { required: true })),
      form.add('email', fieldText(input({ type: 'email', maxlength: 160, placeholder: 'optional@email.com' }), 'Email')),
      form.add('source', fieldText(select([
        { value: 'whatsapp', label: t('customerInquiries.source.whatsapp') },
        { value: 'phone', label: t('customerInquiries.source.phone') },
        { value: 'walkin', label: t('customerInquiries.source.walkin') },
      ], { value: 'whatsapp' }), 'Channel'))),
    form.add('message', fieldText(textarea({ rows: 4, maxlength: 2000 }), t('customerInquiries.message'), { required: true })),
  ];
  const submit = h('button.btn.primary', { type: 'button' }, t('customerInquiries.intakeCreate'));
  const cancel = h('button.btn', { type: 'button' }, t('common.cancel'));
  const m = openModal({ title: t('customerInquiries.intakeTitle'), body, footer: [cancel, submit], size: 'wide' });
  cancel.onclick = () => m.close();
  submit.onclick = () => busy(submit, null, async () => {
    form.clearErrors();
    try {
      const created = await call('customerInquiries.create', form.values());
      m.close();
      onCreated(created);
    } catch (err) { form.showError(err); }
  });
}
