// Quy tắc nghiệp vụ lớp báo cáo, trao đổi file & cổng chủ hàng (RP-01..03, IG-01..03, PT-01..03).
Object.assign(RULES, (() => {
  const no = (code, more) => ({ ok: false, code, ...more });
  const yes = (code, more) => ({ ok: true, code, ...more });
  const reportGuard = ({ role, user, warehouse = 'HCM1' }) => {
    const stop = RULES.deny('rp.view', { role, user, warehouse });
    if (stop) return stop;
    return SEED.warehouses.some(w => w.code === warehouse) ? null : 'WAREHOUSE_UNKNOWN';
  };
  const inWarehouse = (row, warehouse) => (row.warehouse || 'HCM1') === warehouse;
  const portalOwner = portalUser => {
    const a = SEED.portalAccounts.find(x => x.userId === portalUser && x.status === 'ACTIVE');
    return a ? { owner: a.owner } : { error: no('PORTAL_ACCOUNT_INVALID') };
  };

  // RP-01: danh sách lô sắp hết hạn theo ngưỡng rpExpiryWarnDays ở AD-01
  function expiryAlerts({ warnDays, on = SEED.today, role, user, warehouse = 'HCM1' }) {
    const guard = reportGuard({ role, user, warehouse });
    if (guard) return no(guard);
    const days = warnDays ?? RULES.settingOn('rpExpiryWarnDays', on);
    const items = SEED.inventory
      .filter(r => inWarehouse(r, warehouse) && r.expiry && r.onHand > 0)
      .map(r => ({ lpn: r.lpn, owner: r.owner, sku: r.sku, lot: r.lot, expiry: r.expiry, daysLeft: RULES.daysLeft(r.expiry, on), onHand: r.onHand }))
      .filter(x => x.daysLeft <= days)
      .sort((a, b) => a.daysLeft - b.daysLeft);
    return yes('OK', { warehouse, warnDays: days, count: items.length, items });
  }

  // RP-02: snapshot tồn hiện tại theo chủ hàng; không gọi là báo cáo NXT theo kỳ
  function stockSummary({ owner, role, user, warehouse = 'HCM1' }) {
    const guard = reportGuard({ role, user, warehouse });
    if (guard) return no(guard);
    if (owner && owner !== 'OWN' && !SEED.suppliers.some(s => s.code === owner)) return no('OWNER_UNKNOWN');
    const rows = SEED.inventory.filter(r => inWarehouse(r, warehouse) && (!owner || r.owner === owner));
    return yes('OK', { warehouse, basis: 'CURRENT_SNAPSHOT', owner: owner || 'ALL', rows: rows.length, items: RULES.bySku(rows) });
  }

  // RP-03: chỉ tính đợt đã duyệt hoặc đã chốt; đợt đang đếm hay chờ duyệt chưa có kết quả cuối
  function countAccuracy({ role, user, warehouse = 'HCM1' } = {}) {
    const guard = reportGuard({ role, user, warehouse });
    if (guard) return no(guard);
    const all = SEED.cycleCounts.filter(c => inWarehouse(c, warehouse) && c.status !== 'CANCELLED'), done = all.filter(c => ['APPROVED', 'CLOSED'].includes(c.status));
    const counts = done.map(c => ({ code: c.code, on: c.createdOn, lines: c.lines.length, matched: c.lines.filter(l => (l.count2 ?? l.count1) === l.bookBase).length }));
    const total = counts.reduce((a, c) => a + c.lines, 0), matched = counts.reduce((a, c) => a + c.matched, 0);
    return yes('OK', { warehouse, totalLines: total, matchedLines: matched, accuracyPct: total ? +(matched / total * 100).toFixed(1) : null, counts, unfinished: all.length - done.length });
  }

  function excelTemplate({ tpl, role, user, on = SEED.today }) {
    const stop = RULES.deny('ig.manage', { role, user });
    if (stop) return no(stop);
    const templates = {
      PO_IMPORT: ['po', 'ordered_on', 'supplier', 'sku', 'uom', 'qty', 'price'],
      ORDER_IMPORT: ['order', 'owner', 'customer', 'ship_by', 'sku', 'uom', 'qty'],
      SKU_IMPORT: ['sku', 'name', 'base', 'uom', 'factor', 'lot', 'expiry', 'serial', 'temp', 'group'],
      GRN_EXPORT: RULES.settingOn('excelColumns', on),
      BILL_EXPORT: ['bill', 'owner', 'period', 'fee', 'qty', 'rate', 'amount', 'status']
    };
    if (!templates[tpl]) return no('IG_TEMPLATE_NOT_FOUND');
    return yes('OK', { template: tpl, columns: templates[tpl], file: `${tpl}.xlsx` });
  }

  const canUseLog = (log, role, user) => {
    if (log.tpl === 'BILL_EXPORT') return RULES.exportBill({ bill: log.documentId, role, user });
    if (log.tpl === 'GRN_EXPORT') {
      const stop = RULES.deny('asn.export', { role, user });
      if (stop) return no(stop);
      return log.sourceStatus === 'CLOSED' ? yes('OK') : no('IG_SOURCE_NOT_READY');
    }
    // File đơn mua có điền đơn giá
    if (log.hasPrice && !RULES.seesMoney({ role, user })) return no('ROLE_NOT_ALLOWED');
    return yes('OK');
  };

  // IG-02: quyền trao đổi file không thay thế quyền của chứng từ gốc
  function downloadExcelLog({ code, role, user }) {
    const stop = RULES.deny('ig.manage', { role, user });
    if (stop) return no(stop);
    const log = SEED.excelLogs.find(x => x.code === code);
    if (!log) return no('IG_LOG_NOT_FOUND');
    if (log.status !== 'DONE') return no('IG_FILE_FAILED');
    const allowed = canUseLog(log, role, user);
    if (!allowed.ok) return no(allowed.code);
    return yes('OK', { file: log.file, rows: log.okRows, documentId: log.documentId || null, storageKey: log.storageKey, sha256: log.sha256 });
  }

  function listExcelExports({ role, user }) {
    const stop = RULES.deny('ig.manage', { role, user });
    if (stop) return no(stop);
    const items = SEED.excelLogs.filter(x => x.dir === 'EXPORT' && x.status === 'DONE' && canUseLog(x, role, user).ok)
      .map(x => ({ code: x.code, file: x.file, tpl: x.tpl, documentId: x.documentId, rows: x.okRows, on: x.on, storageKey: x.storageKey, sha256: x.sha256 }));
    return yes('OK', { items, total: items.length });
  }

  // PT: owner luôn lấy từ tài khoản đã xác thực, không nhận actor_owner từ query/body
  function portalStock({ portalUser, targetOwner }) {
    const p = portalOwner(portalUser);
    if (p.error) return p.error;
    if (targetOwner && targetOwner !== p.owner) return no('PT_TENANT_FORBIDDEN');
    const rows = SEED.inventory.filter(r => r.owner === p.owner);
    return yes('OK', { owner: p.owner, lpns: new Set(rows.map(r => r.lpn)).size, items: RULES.bySku(rows) });
  }

  function portalRequest({ portalUser, type, lines = [], on = SEED.today, debts = SEED.receivables }) {
    const p = portalOwner(portalUser);
    if (p.error) return p.error;
    if (!['INBOUND', 'OUTBOUND'].includes(type)) return no('PT_REQUEST_TYPE_INVALID');
    if (!Array.isArray(lines) || !lines.length || lines.some(l => !l || !RULES.item(l.sku) || !Number.isInteger(l.qtyBase) || l.qtyBase <= 0)) return no('PT_REQUEST_LINES_INVALID');
    const active = RULES.termOn(p.owner, on, 'STORE');
    // Hết hợp đồng chỉ chặn nhập thêm; chủ hàng vẫn gửi được yêu cầu lấy hàng cũ về.
    if (type === 'INBOUND' && !active) return no('PT_INBOUND_CONTRACT_EXPIRED');
    const c = active || RULES.latestContract(p.owner, on, 'STORE');
    if (!c) return no('PT_CONTRACT_MISSING');
    if (RULES.policyOf(c, 'ptSelfServiceMode', on).value === 'VIEW_ONLY') return no('PT_VIEW_ONLY');
    const terms = RULES.termsOn(c, on), offContract = lines.find(l => !terms.items?.[l.sku]);
    if (offContract) return no('PT_ITEM_NOT_IN_CONTRACT', { sku: offContract.sku, contract: c.contract });
    if (type === 'OUTBOUND' && lines.some(l => !SEED.inventory.some(r => r.owner === p.owner && r.sku === l.sku && r.onHand > 0))) return no('PT_NO_STOCK');
    if (type === 'OUTBOUND') { const held = RULES.debtHold({ owner: p.owner, on, debts }); if (held) return held; }
    return yes('PR_CREATED', { owner: p.owner, type, status: 'PENDING_REVIEW', createdBy: portalUser, lines, contract: c.contract, ...(type === 'OUTBOUND' && !active ? { contractExpired: true } : {}) });
  }

  // PT-02: fail-closed khi thiếu hợp đồng; kênh ký và hạn phản hồi vẫn áp dụng trên cổng
  function portalConsent({ code, portalUser, decision, note, on = SEED.today }) {
    const p = portalOwner(portalUser);
    if (p.error) return p.error;
    const pc = SEED.portalConsents.find(x => x.code === code);
    if (!pc) return no('PT_CONSENT_NOT_FOUND');
    if (pc.owner !== p.owner) return no('PT_TENANT_FORBIDDEN');
    const c = RULES.termOn(p.owner, on, 'STORE');
    if (!c) return no('PT_CONTRACT_MISSING');
    if (RULES.policyOf(c, 'ptSelfServiceMode', on).value === 'VIEW_ONLY') return no('PT_VIEW_ONLY');
    if (RULES.policyOf(c, 'consentChannel', on).value === 'SIGNED_DOC') return no('PT_SIGNED_DOC_REQUIRED');
    if (pc.status !== 'WAITING') return no('PT_ALREADY_ANSWERED');
    if (!['APPROVE', 'REJECT'].includes(decision)) return no('PT_DECISION_INVALID');
    if (decision === 'REJECT' && !note?.trim()) return no('REASON_REQUIRED');
    const overdue = pc.dueOn && on > pc.dueOn;
    if (overdue && RULES.policyOf(c, 'consentTimeoutAction', pc.dueOn).value === 'RETURN_SUPPLIER') return no('PT_CONSENT_EXPIRED');
    return yes(decision === 'APPROVE' ? 'PT_APPROVED' : 'PT_REJECTED', { consentCode: code, refDoc: pc.refDoc, overdue: !!overdue });
  }

  // PT-03: chỉ bảng đã gửi hoặc sau gửi mới được công bố
  function portalBill({ portalUser, billCode }) {
    const p = portalOwner(portalUser);
    if (p.error) return p.error;
    const b = SEED.bills.find(x => x.code === billCode);
    if (!b) return no('BILL_NOT_FOUND');
    if (b.supplier !== p.owner) return no('PT_TENANT_FORBIDDEN');
    if (!['SENT', 'DISPUTED', 'CONFIRMED', 'CLOSED'].includes(b.status)) return no('PT_BILL_NOT_PUBLISHED');
    const r = RULES.billAmount({ bill: billCode });
    return yes('OK', { billCode, owner: p.owner, status: b.status, from: r.from, to: r.to, lines: r.lines, total: r.total, ...(r.carriedLines?.length ? { carriedLines: r.carriedLines, carriedTotal: r.carriedTotal } : {}) });
  }

  return { expiryAlerts, stockSummary, countAccuracy, excelTemplate, downloadExcelLog, listExcelExports, portalStock, portalRequest, portalConsent, portalBill };
})());
