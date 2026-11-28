// Settings: organisation-wide values, and per-branch overrides where allowed.
import { h } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { t } from '../strings/index.js';
import { call } from '../api.js';
import { state } from '../state.js';
import { Form, fieldText, input, select, textarea, busy } from '../ui/form.js';
import { toast, toastError } from '../ui/toast.js';

function control(def, value, readonly) {
  switch (def.type) {
    case 'bool':
      return select([{ value: 'true', label: t('settings.yes') }, { value: 'false', label: t('settings.no') }], { value: String(value), disabled: readonly });
    case 'choice':
      return select(def.choices.map((c) => ({ value: c, label: String(c) })), { value: value, disabled: readonly });
    case 'int':
      return input({ type: 'number', min: def.min, max: def.max, step: 1, value, readonly });
    case 'intList':
      return input({ value: (value || []).join(', '), readonly });
    default:
      return input({ value: value || '', maxlength: def.max, readonly });
  }
}

export async function render(page) {
  let scope = 'global';
  page.append(h('div.page-head', h('div', h('h1', t('settings.title')), h('p.sub', t('settings.sub')))));
  const tabs = h('div.row', { style: { marginBottom: '16px' }, role: 'tablist' });
  const holder = h('div');
  page.append(tabs, holder);

  async function draw() {
    let data;
    try { data = await call('settings.get'); } catch (err) { toastError(err); return; }
    const tabBtn = (key, label) => h('button.btn', { type: 'button', role: 'tab', 'aria-selected': String(scope === key), class: scope === key ? 'primary' : '', onclick: () => { scope = key; draw(); } }, label);
    tabs.replaceChildren(tabBtn('global', t('settings.scopeGlobal')), tabBtn('branch', t('settings.scopeBranch', { branch: state.me.branch.name })));

    const editable = scope === 'global' ? data.canEditGlobal : data.canEditBranch;
    const canToggleWhatsApp = scope === 'global' ? data.canEditGlobal : !!data.canToggleWhatsApp;
    const canEditWhatsAppTemplate = scope === 'global' ? data.canEditGlobal : !!data.canEditWhatsAppTemplate;
    const canSaveAny = editable || canToggleWhatsApp || canEditWhatsAppTemplate;

    const activeValues = scope === 'global' && data.globalValues ? data.globalValues : data.values;

    // Only omit the 'WhatsApp' group from generic grid to display it in its dedicated card below. Receipt remains intact.
    const defs = data.definitions.filter((d) => (scope === 'global' || d.branch) && d.group !== 'Receipt' && d.group !== 'WhatsApp');
    const form = new Form();
    const clear = new Set();
    const cards = [];

    if (scope === 'global') {
      cards.push(h('div.card', h('div.card-head', h('h2', t('settings.org'))), h('div.card-body', h('div.form-grid',
        form.add('orgName', fieldText(input({ value: data.org.name, maxlength: 120, readonly: !editable }), t('settings.orgName'), { required: true })),
        fieldText(input({ value: data.org.code, readonly: true }), t('settings.orgCode')).el))));
    }

    const groups = [...new Set(defs.map((d) => d.group))];
    for (const g of groups) {
      const fields = defs.filter((d) => d.group === g).map((d) => {
        const readonly = !editable || d.readOnly;
        const overridden = scope === 'branch' && data.overridden[d.key];
        const f = fieldText(control(d, activeValues[d.key], readonly), d.label, { hint: d.readOnly ? t('settings.taxInclusiveNote') : null });
        if (scope === 'branch') {
          const extra = h('div.row', overridden ? h('span.badge.accent', t('settings.overridden')) : null,
            overridden && editable ? h('button.btn.ghost.sm', { type: 'button', onclick: () => { clear.add(d.key); save.click(); } }, t('settings.useOrgValue')) : null);
          f.el.append(extra);
        }
        return form.add(d.key, f);
      });
      cards.push(h('div.card', h('div.card-head', h('h2', g)), h('div.card-body', h('div.form-grid', ...fields))));
    }

    // Dedicated WhatsApp Notifications Card
    const waEnabledDef = data.definitions.find((d) => d.key === 'whatsapp.enabled');
    const waTemplateDef = data.definitions.find((d) => d.key === 'whatsapp.template');
    if (waEnabledDef && waTemplateDef) {
      const waOverriddenEnabled = scope === 'branch' && data.overridden['whatsapp.enabled'];
      const waOverriddenTemplate = scope === 'branch' && data.overridden['whatsapp.template'];
      const waCurrentEnabled = activeValues['whatsapp.enabled'];
      const waCurrentTemplate = activeValues['whatsapp.template'] || '';

      const waToggle = select([
        { value: 'true', label: t('settings.yes') },
        { value: 'false', label: t('settings.no') },
      ], { value: String(waCurrentEnabled), disabled: !canToggleWhatsApp });

      const waTextarea = textarea({
        rows: 7,
        value: waCurrentTemplate,
        readonly: !canEditWhatsAppTemplate,
        style: { width: '100%', fontFamily: 'monospace', fontSize: '13px', lineHeight: '1.5' },
      });
      waTextarea.value = waCurrentTemplate;

      const instructions = h('div.form-note', { style: { marginBottom: '14px', lineHeight: '1.5' } },
        icon('info', 'sm'),
        h('div',
          h('strong', t('settings.whatsappInstructionsTitle')),
          h('p', { style: { margin: '4px 0 0 0' } }, t('settings.whatsappInstructionsText'))
        )
      );

      const variables = [
        { tag: '{customer_name}', label: t('settings.varCustomerName') },
        { tag: '{customer_phone}', label: t('settings.varCustomerPhone') },
        { tag: '{bill_no}', label: t('settings.varBillNo') },
        { tag: '{date}', label: t('settings.varDate') },
        { tag: '{time}', label: t('settings.varTime') },
        { tag: '{total_amount}', label: t('settings.varTotal') },
        { tag: '{paid_amount}', label: t('settings.varPaid') },
        { tag: '{change_amount}', label: t('settings.varChange') },
        { tag: '{items_count}', label: t('settings.varItemsCount') },
        { tag: '{items_summary}', label: t('settings.varItemsSummary') },
        { tag: '{branch_name}', label: t('settings.varBranchName') },
        { tag: '{branch_phone}', label: t('settings.varBranchPhone') },
        { tag: '{org_name}', label: t('settings.varOrgName') },
      ];

      const varChips = h('div.row.wrap', { style: { gap: '6px', marginBottom: '12px' } },
        ...variables.map((v) => h('button.btn.ghost.sm', {
          type: 'button',
          title: v.label,
          disabled: !canEditWhatsAppTemplate,
          style: { fontFamily: 'monospace', fontSize: '12px', padding: '2px 8px' },
          onclick: () => {
            if (!canEditWhatsAppTemplate) return;
            const start = waTextarea.selectionStart !== undefined ? waTextarea.selectionStart : waTextarea.value.length;
            const end = waTextarea.selectionEnd !== undefined ? waTextarea.selectionEnd : waTextarea.value.length;
            const cur = waTextarea.value;
            waTextarea.value = cur.slice(0, start) + v.tag + cur.slice(end);
            waTextarea.selectionStart = waTextarea.selectionEnd = start + v.tag.length;
            waTextarea.focus();
          },
        }, v.tag))
      );

      const toggleField = fieldText(waToggle, t('settings.whatsappEnabledLabel'), {
        hint: t('settings.whatsappEnabledHint'),
      });
      if (scope === 'branch') {
        const extra = h('div.row',
          waOverriddenEnabled ? h('span.badge.accent', t('settings.overridden')) : null,
          waOverriddenEnabled && canToggleWhatsApp ? h('button.btn.ghost.sm', { type: 'button', onclick: () => { clear.add('whatsapp.enabled'); save.click(); } }, t('settings.useOrgValue')) : null
        );
        toggleField.el.append(extra);
      }

      const templateField = fieldText(waTextarea, t('settings.whatsappTemplateLabel'), {
        hint: t('settings.whatsappTemplateHint'),
      });
      if (scope === 'branch') {
        const extra = h('div.row',
          waOverriddenTemplate ? h('span.badge.accent', t('settings.overridden')) : null,
          waOverriddenTemplate && canEditWhatsAppTemplate ? h('button.btn.ghost.sm', { type: 'button', onclick: () => { clear.add('whatsapp.template'); save.click(); } }, t('settings.useOrgValue')) : null
        );
        templateField.el.append(extra);
      }

      form.add('whatsapp.enabled', toggleField);
      form.add('whatsapp.template', templateField);

      cards.push(h('div.card',
        h('div.card-head', h('h2', t('settings.whatsappTitle'))),
        h('div.card-body',
          instructions,
          h('div.form-grid', toggleField.el),
          h('div', { style: { marginTop: '16px' } },
            h('label.label', { style: { marginBottom: '6px', display: 'block', fontWeight: '500' } }, t('settings.whatsappAvailableVariables')),
            varChips,
            templateField.el
          )
        )
      ));
    }

    const save = h('button.btn.primary', { type: 'button' }, t('common.saveChanges'));
    save.onclick = () => busy(save, null, async () => {
      form.clearErrors();
      const values = {};
      for (const d of defs) {
        if (d.readOnly || clear.has(d.key)) continue;
        const raw = form.value(d.key);
        const before = activeValues[d.key];
        const normalized = d.type === 'intList' ? raw : d.type === 'int' ? Number(raw) : d.type === 'bool' ? raw === 'true' : d.type === 'choice' ? (typeof d.default === 'number' ? Number(raw) : raw) : raw;
        // Only changed values are sent, so untouched branch settings keep following the organisation.
        if (JSON.stringify(normalized) !== JSON.stringify(before)) values[d.key] = normalized;
      }

      // Handle WhatsApp settings
      if (waEnabledDef && !clear.has('whatsapp.enabled') && canToggleWhatsApp) {
        const raw = form.value('whatsapp.enabled');
        const before = activeValues['whatsapp.enabled'];
        const val = raw === 'true';
        if (JSON.stringify(val) !== JSON.stringify(before)) values['whatsapp.enabled'] = val;
      }
      if (waTemplateDef && !clear.has('whatsapp.template') && canEditWhatsAppTemplate) {
        const raw = form.value('whatsapp.template') || '';
        const before = activeValues['whatsapp.template'] || '';
        if (raw !== before) values['whatsapp.template'] = raw;
      }

      const payload = { scope, values, clear: [...clear] };
      if (scope === 'global' && editable) payload.orgName = form.value('orgName');
      try {
        const res = await call('settings.update', payload);
        clear.clear();
        toast(res.changed ? t('common.saved') : t('common.noChanges'));
        state.app = await call('app.state');
        draw();
      } catch (err) { clear.clear(); form.showError(err); }
    });

    const items = [
      !canSaveAny ? h('div.form-note', { style: { marginBottom: '16px' } }, icon('lock', 'sm'), h('div', scope === 'global' ? t('settings.readOnlyGlobal') : t('settings.readOnlyBranch'))) : null,
      form.errorBox, ...cards,
      canSaveAny ? h('div.row', { style: { marginTop: '16px' } }, h('div.spacer'), save) : null,
    ].filter(Boolean);
    holder.replaceChildren(...items);
  }
  await draw();
}
