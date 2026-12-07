// Home: greeting, quick actions per role, today overview, this computer, recent activity.
import { h } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { statIcon } from '../ui/stat-icons.js';
import { t } from '../strings/index.js';
import { call } from '../api.js';
import { state, can } from '../state.js';
import * as fmt from '../ui/format.js';

function statCard({ label, value, sub, onClick, tone, customIcon, iconName }) {
  const tag = onClick ? 'button.stat' : 'div.stat';
  return h(tag, { type: onClick ? 'button' : null, class: tone || '', onclick: onClick || null },
    h('div.stat-header',
      customIcon || (iconName ? h('span.stat-icon', icon(iconName, 'sm')) : null)
    ),
    h('span.stat-label', label),
    h('span.stat-value', value),
    sub ? h('span.stat-sub', h('span', sub)) : null,
    h('div.stat-bars', { 'aria-hidden': 'true' },
      h('span.stat-bar', { style: { height: '60%' } }),
      h('span.stat-bar', { style: { height: '80%' } }),
      h('span.stat-bar', { style: { height: '50%' } }),
      h('span.stat-bar', { style: { height: '40%' } }),
      h('span.stat-bar', { style: { height: '65%' } })
    )
  );
}

export async function render(page, { navigate }) {
  const me = state.me;
  const device = state.app.device;

  page.append(h('div.page-head', h('div',
    h('h1', t('home.greeting', { name: me.user.fullName.split(' ')[0] })),
    h('p.sub', t('home.sub', { branch: me.branch.name, role: me.user.roleName })))));

  // Setup checklist for administrators / owners
  const steps = [
    can('branches.create') && { icon: 'building', title: t('home.stepBranches'), text: t('home.stepBranchesText'), go: () => navigate('branches') },
    can('users.create') && { icon: 'users', title: t('home.stepUsers'), text: t('home.stepUsersText'), go: () => navigate('users') },
    can('roles.edit') && { icon: 'shield', title: t('home.stepRoles'), text: t('home.stepRolesText'), go: () => navigate('roles') },
    can('settings.edit') && { icon: 'settings', title: t('home.stepSettings'), text: t('home.stepSettingsText'), go: () => navigate('settings') },
  ].filter(Boolean);

  if (steps.length) {
    page.append(h('div.card', { style: { marginBottom: '16px' } },
      h('div.card-head', h('div', h('h2', t('home.setupTitle')), h('p.small.muted', t('home.setupSub')))),
      h('div.card-body', h('div.grid-2', ...steps.map((s) => h('button.choice', { type: 'button', onclick: s.go },
        h('div.row', icon(s.icon), h('h3', s.title)), h('p.small.muted', s.text)))))));
  }

  // Role-Aware Quick Actions
  const isHeadOffice = state.me.branch.isHeadOffice;
  const quickActions = [
    can('pos.view') && { icon: 'cart', title: t('home.actionPos'), text: t('home.actionPosSub'), go: () => navigate('pos') },
    can('products.view') && { icon: 'pill', title: t('home.actionProducts'), text: t('home.actionProductsSub'), go: () => navigate('products') },
    isHeadOffice && can('products.create') && { icon: 'plus', title: t('home.actionAddProduct'), text: t('home.actionAddProductSub'), go: () => navigate('products', { new: '1' }) },
    can('purchases.view') && can('cost.view') && { icon: 'download', title: t('home.actionReceive'), text: t('home.actionReceiveSub'), go: () => navigate('grn', { new: '1' }) },
    can('stock.view') && { icon: 'clipboard', title: t('home.actionAdjust'), text: t('home.actionAdjustSub'), go: () => navigate('adjustments') },
    can('transfers.view') && { icon: 'switch', title: t('home.actionTransfers'), text: t('home.actionTransfersSub'), go: () => navigate('transfers') },
    can('sales.view') && { icon: 'receipt', title: t('home.actionSales'), text: t('home.actionSalesSub'), go: () => navigate('sales') },
    can('customer_inquiries.view') && { icon: 'mail', title: t('home.actionInquiries'), text: t('home.actionInquiriesSub'), go: () => navigate('customer-inquiries') },
    can('customers.view') && { icon: 'users', title: t('home.actionCustomers'), text: t('home.actionCustomersSub'), go: () => navigate('customers') },
    can('expenses.view') && { icon: 'wallet', title: t('home.actionExpenses'), text: t('home.actionExpensesSub'), go: () => navigate('expenses') },
    can('reports.view') && { icon: 'list', title: t('home.actionReports'), text: t('home.actionReportsSub'), go: () => navigate('reports') },
    can('dashboard.view') && { icon: 'chart', title: t('home.actionDashboard'), text: t('home.actionDashboardSub'), go: () => navigate('dashboard') },
    can('settings.view') && { icon: 'printer', title: t('home.actionPrinter'), text: t('home.actionPrinterSub'), go: () => navigate('printer') },
  ].filter(Boolean);

  if (quickActions.length) {
    page.append(h('div.card', { style: { marginBottom: '16px' } },
      h('div.card-head', h('div', h('h2', t('home.quickActions')), h('p.small.muted', t('home.quickActionsSub')))),
      h('div.card-body', h('div.choice-grid', ...quickActions.map((a) => h('button.choice', { type: 'button', onclick: a.go },
        h('div.row', icon(a.icon), h('h3', a.title)), h('p.small.muted', a.text)))))));
  }

  // Today Overview / Status Cards (strictly permission-based)
  const overviewTiles = [];

  // Shift status tile if cashier has shifts access
  if (can('shifts.view') || can('pos.view')) {
    try {
      const shiftRes = await call('shifts.current');
      const curShift = shiftRes.shift;
      if (curShift) {
        overviewTiles.push(statCard({
          label: t('shifts.title'),
          value: curShift.docNo,
          sub: t('home.drawerCash', { amount: fmt.money(curShift.summary ? curShift.summary.expectedCash : 0) }),
          onClick: () => navigate('shift', { id: curShift.id }),
          customIcon: statIcon('cashSales'),
          tone: 'emerald'
        }));
      } else {
        overviewTiles.push(statCard({
          label: t('shifts.title'),
          value: t('shifts.closed'),
          sub: t('home.shiftClosed'),
          onClick: can('pos.view') ? () => navigate('pos') : () => navigate('shifts'),
          iconName: 'wallet',
          tone: 'slate'
        }));
      }
    } catch (_) {}
  }

  // Dashboard figures if authorized
  if (can('dashboard.view')) {
    try {
      const d = await call('dashboard.branch', { branchId: me.branch.id });
      const hasSpecificCats = can('dashboard.stats_financial') || can('dashboard.stats_payments') || can('dashboard.stats_inventory') || can('dashboard.stats_balances') || can('dashboard.charts');
      const showFinancial = can('dashboard.stats_financial') || !hasSpecificCats;
      const showInventory = can('dashboard.stats_inventory') || !hasSpecificCats;
      const showBalances = can('dashboard.stats_balances') || !hasSpecificCats;

      if (showFinancial && d.todayFigures) {
        overviewTiles.push(statCard({
          label: t('home.statTodaySales'),
          value: fmt.money(d.todayFigures.net),
          sub: t('dash.bills') + ': ' + d.todayFigures.bills,
          onClick: can('sales.view') ? () => navigate('sales') : () => navigate('dashboard'),
          customIcon: statIcon('netSalesToday'),
          tone: 'blue'
        }));
      }

      if (showInventory && d.stock) {
        const stockCount = d.stock.low + d.stock.out;
        overviewTiles.push(statCard({
          label: t('home.statLowStock'),
          value: String(stockCount),
          sub: t('dash.outOfStock', { n: d.stock.out }),
          onClick: can('stock.view') ? () => navigate('reorder') : null,
          customIcon: statIcon('lowStock'),
          tone: stockCount > 0 ? (d.stock.out > 0 ? 'bad' : 'warn') : 'teal'
        }));
      }

      if (showInventory && d.expiry) {
        overviewTiles.push(statCard({
          label: t('home.statExpiring'),
          value: String(d.expiry.near),
          sub: d.expiry.expired > 0 ? t('dash.expired') + ': ' + d.expiry.expired : t('dash.withinDays', { n: d.expiry.nearDays }),
          onClick: can('batches.view') ? () => navigate('batches', { status: 'near' }) : null,
          customIcon: statIcon('expiringSoon'),
          tone: d.expiry.expired > 0 ? 'bad' : (d.expiry.near > 0 ? 'warn' : 'teal')
        }));
      }

      if (showBalances && d.pendingApprovals > 0 && (can('approvals.view') || can('approvals.approve'))) {
        overviewTiles.push(statCard({
          label: t('home.statApprovals'),
          value: String(d.pendingApprovals),
          sub: t('dash.approvalsSub'),
          onClick: () => navigate('approvals'),
          customIcon: statIcon('waitingApproval'),
          tone: 'warn'
        }));
      }
    } catch (_) {}
  }

  if (overviewTiles.length) {
    page.append(h('div.stat-grid', ...overviewTiles));
  }

  // Device actions & status
  const deviceActions = [
    can('settings.view') && h('button.btn.sm', { type: 'button', onclick: () => navigate('printer') }, icon('printer', 'sm'), t('home.openPrinter')),
    can('sync.view') && h('button.btn.sm', { type: 'button', onclick: () => navigate('sync') }, icon('refresh', 'sm'), t('home.openSync')),
  ].filter(Boolean);

  const computer = h('div.card',
    h('div.card-head',
      h('h2', t('home.thisComputer')),
      deviceActions.length ? h('div.row', { style: { gap: '8px' } }, ...deviceActions) : null
    ),
    h('div.card-body', h('dl.kv',
      h('dt', t('devices.name')), h('dd', device.name),
      h('dt', t('devices.kind')), h('dd', device.kind === 'primary' ? t('devices.primary') : t('devices.client')),
      h('dt', t('devices.number')), h('dd', String(device.deviceNo)),
      h('dt', t('shell.branch')), h('dd', `${device.branch.name} (${device.branch.code})`),
      h('dt', t('home.appVersion')), h('dd', state.app.version ? `v${state.app.version}` : 'v1.0.0'),
      h('dt', t('home.dbStatus')), h('dd', h('div.row', { style: { gap: '6px' } }, h('span.dot.success'), h('span', t('home.dbReady'))))
    ))
  );

  const recent = h('div.card', h('div.card-head', h('h2', t('home.recent')),
    can('audit.view') ? h('a.small', { href: '#/audit' }, t('home.viewAll')) : null));

  const grid = h('div.grid-2', { style: { marginTop: '16px' } }, computer);
  if (can('audit.view')) {
    grid.append(recent);
    try {
      const res = await call('audit.list', { pageSize: 10 });
      const list = h('div', { style: { padding: '4px 0' } });
      if (!res.rows.length) list.append(h('p.muted', { style: { padding: '16px' } }, t('home.recentEmpty')));
      for (const r of res.rows) {
        list.append(h('a.menu-item', { href: `#/audit?open=${r.id}`, style: { textDecoration: 'none', borderRadius: 0, padding: '8px 16px' } },
          h('div.grow', h('div', r.summary || fmt.humanize(r.action)), h('div.small.faint', `${r.username || ''} - ${fmt.relative(r.at)}`))));
      }
      recent.append(list);
    } catch (err) {
      recent.append(h('p.muted', { style: { padding: '16px' } }, err.message));
    }
  }
  page.append(grid);
}
