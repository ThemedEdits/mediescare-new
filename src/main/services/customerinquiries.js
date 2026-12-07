'use strict';
// Customer Inquiries service: syncs contact form inquiries from the website,
// lets staff track statuses, log phone/WhatsApp/walk-in inquiries, and record replies synced back to the website.
const { nowIso } = require('../core/ids');
const { fail, invalid } = require('../core/errors');
const v = require('../core/validate');
const audit = require('../core/audit');
const { paging, like } = require('../core/docs');
const settings = require('./settings');
const { seesAllBranches } = require('./guards');
const storeapi = require('./storeapi');
const storeBridge = require('../sync/store-bridge');

const STATUSES = ['new', 'in_progress', 'resolved', 'archived'];
const REPLY_CHANNELS = ['whatsapp', 'email', 'phone', 'desk', 'note'];

function loadInquiry(ctx, id) {
  const row = ctx.db.prepare(`SELECT q.*, b.name AS branch_name, b.phone AS branch_phone,
      u_rep.full_name AS replied_by_name, u_res.full_name AS resolved_by_name,
      c.name AS linked_customer_name, c.phone AS linked_customer_phone
    FROM customer_inquiries q
    JOIN branches b ON b.id = q.branch_id
    LEFT JOIN users u_rep ON u_rep.id = q.replied_by
    LEFT JOIN users u_res ON u_res.id = q.resolved_by
    LEFT JOIN customers c ON c.id = q.customer_id
    WHERE q.id = ?`).get(id || '');
  if (!row) fail('NOT_FOUND', 'error.notFound', { thing: 'customer inquiry' });
  if (row.branch_id !== ctx.branchId && !seesAllBranches(ctx)) fail('FORBIDDEN', 'error.wrongBranch');
  return row;
}

function countsByStatus(db, branchId, allBranches = false) {
  const where = allBranches ? '' : 'WHERE branch_id = ?';
  const rows = db.prepare(`SELECT status, COUNT(*) AS n FROM customer_inquiries ${where} GROUP BY status`)
    .all(...(allBranches ? [] : [branchId]));
  const map = { new: 0, in_progress: 0, resolved: 0, archived: 0 };
  for (const r of rows) if (r.status in map) map[r.status] = r.n;
  map.all = map.new + map.in_progress + map.resolved + map.archived;
  map.pendingBadge = map.new + map.in_progress;
  return map;
}

function shapeRow(r) {
  return {
    id: r.id,
    inquiryNo: r.inquiry_no,
    externalId: r.external_id,
    branchId: r.branch_id,
    branchName: r.branch_name || null,
    branchPhone: r.branch_phone || null,
    source: r.source,
    status: r.status,
    firstName: r.first_name,
    lastName: r.last_name,
    customerName: r.customer_name,
    email: r.email || null,
    phone: r.phone,
    message: r.message,
    staffNotes: r.staff_notes || null,
    responseText: r.response_text || r.staff_notes || null,
    repliedVia: r.replied_via || null,
    repliedBy: r.replied_by || null,
    repliedByName: r.replied_by_name || null,
    repliedAt: r.replied_at || null,
    resolvedBy: r.resolved_by || null,
    resolvedByName: r.resolved_by_name || null,
    resolvedAt: r.resolved_at || null,
    customerId: r.customer_id || null,
    linkedCustomerName: r.linked_customer_name || null,
    submittedAt: r.submitted_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function list(ctx, params = {}) {
  const where = [];
  const args = {};
  if (params.branchId === 'all' && seesAllBranches(ctx)) {
    /* all branches */
  } else if (params.branchId && seesAllBranches(ctx)) {
    where.push('q.branch_id = @branch');
    args.branch = params.branchId;
  } else {
    where.push('q.branch_id = @branch');
    args.branch = ctx.branchId;
  }
  if (params.status && params.status !== 'all') {
    if (!STATUSES.includes(params.status)) invalid('status', 'customerInquiries.badStatus');
    where.push('q.status = @status');
    args.status = params.status;
  }
  if (params.search) {
    where.push(`(q.inquiry_no LIKE @q ESCAPE '\\' OR q.customer_name LIKE @q ESCAPE '\\' OR q.phone LIKE @q ESCAPE '\\' OR q.email LIKE @q ESCAPE '\\' OR q.message LIKE @q ESCAPE '\\')`);
    args.q = like(params.search);
  }
  const sql = `FROM customer_inquiries q JOIN branches b ON b.id = q.branch_id ${where.length ? 'WHERE ' + where.join(' AND ') : ''}`;
  const pg = paging(params);
  const total = ctx.db.prepare(`SELECT COUNT(*) AS n ${sql}`).get(args).n;
  const rows = ctx.db.prepare(`SELECT q.*, b.name AS branch_name, b.phone AS branch_phone
    ${sql} ORDER BY q.submitted_at DESC, q.created_at DESC LIMIT @limit OFFSET @offset`).all({ ...args, limit: pg.limit, offset: pg.offset });

  return {
    rows: rows.map(shapeRow),
    counts: countsByStatus(ctx.db, ctx.branchId, params.branchId === 'all' && seesAllBranches(ctx)),
    total,
    page: pg.page,
    pageSize: pg.pageSize,
  };
}

function detail(ctx, id) {
  const row = loadInquiry(ctx, id);
  const vals = settings.readAll(ctx.db, row.branch_id).values;
  const out = shapeRow(row);
  out.storeWhatsapp = vals['store.whatsappNumber'] || row.branch_phone || '';
  out.websiteUrl = vals['store.websiteUrl'] || '';
  return out;
}

function triggerBridgeAsync(app) {
  if (app && app.sync && typeof app.sync.trigger === 'function') app.sync.trigger('store');
}

function createInquiry(ctx, params) {
  const res = storeapi.ingestExternalInquiry(ctx.db, ctx.app, ctx.actor, ctx.branchId, {
    ...params,
    source: ['website', 'whatsapp', 'phone', 'walkin'].includes(params.source) ? params.source : 'walkin',
  });
  triggerBridgeAsync(ctx.app);
  return detail(ctx, res.id);
}

function applyReplyAndStatus(ctx, params, { allowStatusChange }) {
  const q = loadInquiry(ctx, v.id(params, 'id', 'Inquiry'));
  const nextStatus = params.status ? String(params.status) : null;
  if (nextStatus && !STATUSES.includes(nextStatus)) invalid('status', 'customerInquiries.badStatus');

  const finalStatus = allowStatusChange && nextStatus
    ? nextStatus
    : (q.status === 'new' && params.responseText && String(params.responseText).trim() ? 'in_progress' : q.status);

  const responseText = params.responseText !== undefined
    ? v.text(params, 'responseText', 'Response message', { max: 1500 })
    : (q.response_text || q.staff_notes);
  const staffNotes = params.staffNotes !== undefined
    ? v.text(params, 'staffNotes', 'Staff notes', { max: 1500 })
    : (responseText !== undefined ? responseText : q.staff_notes);

  let repliedVia = q.replied_via;
  if (params.repliedVia !== undefined) {
    if (params.repliedVia && !REPLY_CHANNELS.includes(params.repliedVia)) invalid('repliedVia', 'error.invalid', { field: 'Reply channel' });
    repliedVia = params.repliedVia || null;
  }

  if (!allowStatusChange && !responseText && !staffNotes) {
    invalid('responseText', 'customerInquiries.needsMessage');
  }

  const now = nowIso();
  const hasReply = Boolean(responseText && responseText !== q.response_text) || Boolean(repliedVia && repliedVia !== q.replied_via);
  const repliedBy = hasReply ? ctx.userId : q.replied_by;
  const repliedAt = hasReply ? now : q.replied_at;
  const resolvedBy = finalStatus === 'resolved' ? (q.resolved_by || ctx.userId) : (finalStatus === 'new' || finalStatus === 'in_progress' ? null : q.resolved_by);
  const resolvedAt = finalStatus === 'resolved' ? (q.resolved_at || now) : (finalStatus === 'new' || finalStatus === 'in_progress' ? null : q.resolved_at);

  ctx.db.transaction(() => {
    ctx.db.prepare(`UPDATE customer_inquiries
      SET status = ?, staff_notes = ?, response_text = ?, replied_via = ?, replied_by = ?, replied_at = ?, resolved_by = ?, resolved_at = ?, updated_at = ?
      WHERE id = ?`)
      .run(finalStatus, staffNotes || null, responseText || null, repliedVia, repliedBy, repliedAt, resolvedBy, resolvedAt, now, q.id);

    audit.write(ctx.db, ctx.actor, {
      module: 'customer_inquiries',
      action: 'update',
      recordType: 'customer_inquiry',
      recordId: q.id,
      oldValue: { status: q.status, responseText: q.response_text },
      newValue: { status: finalStatus, responseText: responseText || null, repliedVia },
      summary: `Updated inquiry ${q.inquiry_no} (${finalStatus}${repliedVia ? `, via ${repliedVia}` : ''})`,
    });
  })();

  triggerBridgeAsync(ctx.app);
  return detail(ctx, q.id);
}

function register(define) {
  define('customerInquiries.summary', { perm: 'customer_inquiries.view' }, (ctx) => countsByStatus(ctx.db, ctx.branchId, false));
  define('customerInquiries.list', { perm: 'customer_inquiries.view' }, list);
  define('customerInquiries.get', { perm: 'customer_inquiries.view' }, (ctx, params) => detail(ctx, v.id(params, 'id', 'Inquiry')));
  define('customerInquiries.create', { perm: 'customer_inquiries.create' }, createInquiry);
  define('customerInquiries.saveNote', { perm: 'customer_inquiries.edit' }, (ctx, params) => applyReplyAndStatus(ctx, params, { allowStatusChange: false }));
  define('customerInquiries.setStatus', { perm: 'customer_inquiries.approve' }, (ctx, params) => applyReplyAndStatus(ctx, params, { allowStatusChange: true }));
  define('customerInquiries.syncNow', { perm: 'customer_inquiries.edit' }, async (ctx) => {
    const vals = settings.readAll(ctx.db, ctx.branchId).values;
    if (!vals['store.websiteUrl']) fail('VALIDATION', 'onlineOrders.syncMissingUrl');
    const res = await storeBridge.runBridgeSync(ctx.app, { branchId: ctx.branchId, actor: ctx.actor });
    if (!res.ok) fail('SYNC_FAILED', 'onlineOrders.syncFailed', { reason: res.reason || 'Unknown error' });
    return res;
  });
}

module.exports = { register, list, detail, countsByStatus };
