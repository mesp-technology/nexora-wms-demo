// Quy tắc nghiệp vụ Hàng còn lại sau hợp đồng (CT-09), hàm thuần không sửa SEED.
// Ba mốc: hết thời gian chờ, gửi/nhận thông báo bằng văn bản, hết hạn trả lời. Cài đặt lấy tại ngày cuối hợp đồng.
Object.assign(RULES, (() => {
  const no = (code, more) => ({ ok: false, code, ...more });
  const yes = (code, more) => ({ ok: true, code, ...more });
  const contractOf = code => typeof code === 'object' ? code : SEED.contracts.find(c => c.contract === code);
  const stockOf = (owner, sku, inventory = SEED.inventory) => inventory.filter(r => r.owner === owner && (!sku || r.sku === sku)).reduce((a, r) => a + r.onHand, 0);
  const staysAt = (owner, on, stays = SEED.palletStays) => stays.filter(s => s.owner === owner && (s.in || s.receivedOn) <= on && (!s.out || s.out > on));
  // Mức đã thỏa thuận lấy tại ngày cuối của hợp đồng, vì sau ngày đó không còn điều khoản mới.
  const mode = (c, key) => RULES.policyOf(c, key, RULES.activeEnd(c)).value;
  const minDay = (a, b) => a < b ? a : b;
  const validDay = d => {
    if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
    const parsed = new Date(`${d}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === d;
  };
  const noticeBase = (c, notice) => mode(c, 'leftoverNoticeFrom') === 'SENT' ? notice?.on : notice?.receivedOn;
  const noticeDeadline = (c, notice) => {
    const from = noticeBase(c, notice);
    if (!validDay(notice?.on) || (notice?.receivedOn && (!validDay(notice.receivedOn) || notice.receivedOn < notice.on))) return null;
    return validDay(from) ? RULES.addDays(from, mode(c, 'leftoverNoticeDays')) : null;
  };

  // Mỗi pallet có ngày nhập và ngày chốt giá riêng; không dùng ngày hết hợp đồng làm ngày nhập chung.
  function feeByStay(c, on, stays, rateForStay = RULES.feeRateTerm) {
    const lines = staysAt(c.supplier, on, stays).map(s => {
      const receivedOn = s.receivedOn || s.in, priceOn = s.priceOn || on;
      const r = rateForStay({ supplier: c.supplier, receivedOn, on: priceOn, feeType: 'PALLET_DAY', stay: s });
      return { lpn: s.lpn, receivedOn, priceOn, ...(r.ok ? { rate: r.rate || 0, contract: r.contract } : { error: r.code }) };
    });
    return { lines, perDay: lines.reduce((sum, l) => sum + (l.rate || 0), 0) };
  }

  const planApproval = plan => {
    const raw = plan?.approval;
    return typeof raw === 'string' ? { by: raw } : raw;
  };
  function checkPlanApproval(c, plan, on) {
    const raw = planApproval(plan), a = raw ? { ...raw, by: raw.by || raw.user } : null;
    if (!a?.by || (a.decision && a.decision !== 'APPROVED')) return no('LEFT_PLAN_APPROVAL_REQUIRED');
    const approvalOn = a.on || plan.approvedOn;
    if (approvalOn && (!validDay(approvalOn) || approvalOn > on)) return no('LEFT_PLAN_APPROVAL_REQUIRED');
    if (plan.createdBy && plan.createdBy === a.by) return no('SOD_VIOLATION');
    const stop = RULES.deny('leftover.approve', { user: a.by, managerPresent: a.managerPresent ?? plan.managerPresent, on: approvalOn || on });
    return stop ? no(stop) : yes('OK', { approvedBy: a.by });
  }
  // Chỉ ngày hẹn hợp lệ mới được che trạng thái chờ/quá hạn. Ngày hẹn chưa duyệt không che LEFT_DECIDE.
  function planCanHold(c, plan, on, notice, graceUntil, decideFrom) {
    if (!plan?.on || plan.on < on) return false;
    const beyondNotice = !!(notice && decideFrom && plan.on > decideFrom);
    const recordedOn = plan.createdOn || plan.recordedOn || on, waitLast = RULES.addDays(recordedOn, mode(c, 'leftoverGraceDays'));
    const beyondWait = plan.on > waitLast || (!notice && plan.on > graceUntil);
    const actionFrom = notice && decideFrom && mode(c, 'leftoverDueDayMode') === 'NEXT_DAY' ? RULES.addDays(decideFrom, 1) : decideFrom;
    const pastDeadline = !!(notice && actionFrom && on >= actionFrom);
    if (!beyondNotice && !beyondWait && !pastDeadline) return true;
    return mode(c, 'leftoverPickupMode') === 'EXTEND_WITH_APPROVAL' && checkPlanApproval(c, plan, on).ok;
  }

  // Đang ở mốc nào vào ngày on. notice: { on, receivedOn, doc }; plan: { on, approval, createdBy }.
  function leftoverState({ contract, on = SEED.today, palletsLeft, notice, plan, stays = SEED.palletStays, rateForStay }) {
    const c = contractOf(contract);
    if (!c || c.kind !== 'STORE') return no('CONTRACT_MISSING');
    const activeStays = staysAt(c.supplier, on, stays), left = palletsLeft ?? activeStays.length, ended = RULES.activeEnd(c, on);
    if (on <= ended || RULES.termOn(c.supplier, on, 'STORE')) return yes('LEFT_NONE');
    if (!left) return yes('STORAGE_ENDED');
    const fee = feeByStay(c, on, stays, rateForStay || RULES.feeRateTerm);
    const base = { owner: c.supplier, ended, pallets: left, perDay: fee.perDay, feeLines: fee.lines }, graceUntil = RULES.addDays(ended, mode(c, 'leftoverGraceDays'));
    const decideFrom = notice ? noticeDeadline(c, notice) : null;
    if (notice && !decideFrom) return no('LEFT_NOTICE_DATE_INVALID', { from: mode(c, 'leftoverNoticeFrom') });
    if (planCanHold(c, plan, on, notice, graceUntil, decideFrom)) return yes('LEFT_PROMISED', { ...base, pickupOn: plan.on, ...(decideFrom ? { decideFrom } : {}) });
    if (!notice) return on <= graceUntil ? yes('LEFT_GRACE', { ...base, until: graceUntil, days: RULES.daysLeft(graceUntil, on) }) : yes('LEFT_NOTICE_DUE', { ...base, since: RULES.addDays(graceUntil, 1) });
    const actionFrom = mode(c, 'leftoverDueDayMode') === 'NEXT_DAY' ? RULES.addDays(decideFrom, 1) : decideFrom;
    return on < actionFrom ? yes('LEFT_WAITING', { ...base, decideFrom, actionFrom, days: RULES.daysLeft(decideFrom, on) }) : yes('LEFT_DECIDE', { ...base, decideFrom, actionFrom, action: mode(c, 'leftoverAction') });
  }
  // Mọi đối tác hết hợp đồng mà còn hàng, để nhắc Pháp lý mỗi ngày.
  const leftoverList = ({ on = SEED.today, stays = SEED.palletStays } = {}) => yes('OK', { rows: SEED.contracts.filter(c => c.kind === 'STORE' && ['SIGNED', 'TERMINATED'].includes(c.status)).map(c => ({ contract: c.contract, ...leftoverState({ contract: c.contract, on, stays, ...(SEED.leftovers.find(l => l.contract === c.contract) || {}) }) })).filter(r => r.pallets).map(({ ok, ...r }) => r) });

  // Pháp lý gửi thông báo. Luôn cần văn bản và bằng chứng nhận; mốc hạn theo hợp đồng là ngày gửi hoặc ngày nhận.
  function sendLeftoverNotice({ contract, on = SEED.today, receivedOn, doc, proof, notice, palletsLeft, role, user, stays }) {
    const stop = RULES.deny('leftover.handle', { role, user, on });
    if (stop) return no(stop);
    const c = contractOf(contract), s = leftoverState({ contract, on, palletsLeft, notice, stays });
    if (!s.ok) return s;
    if (['LEFT_NONE', 'STORAGE_ENDED'].includes(s.code)) return no('LEFT_NOTHING');
    if (s.code === 'LEFT_GRACE') return no('LEFT_TOO_EARLY', { from: RULES.addDays(s.until, 1) });
    if (notice) return no('LEFT_ALREADY_NOTICED', { on: notice.on });
    if (!doc?.trim() || !proof?.trim()) return no('LEFT_PROOF_REQUIRED');
    const from = mode(c, 'leftoverNoticeFrom');
    if (from === 'RECEIVED' && !receivedOn) return no('LEFT_RECEIVED_ON_REQUIRED');
    if (receivedOn && (!validDay(receivedOn) || receivedOn < on)) return no('LEFT_RECEIVED_ON_INVALID', { sentOn: on });
    const decideFrom = RULES.addDays(from === 'RECEIVED' ? receivedOn : on, mode(c, 'leftoverNoticeDays'));
    return yes('LEFT_NOTICED', { decideFrom, noticeFrom: from, notice: { on, ...(receivedOn ? { receivedOn } : {}), doc, proof } });
  }

  // Chủ hàng hẹn ngày tới lấy. Vượt hạn chờ/hạn trả lời chỉ được khi hợp đồng cho phép và Quản lý kho duyệt.
  function recordPickupPlan({ contract, pickupOn, doc, on = SEED.today, notice, palletsLeft, role, user, stays, extensionApprovalId, approvalRecords = [] }) {
    const stop = RULES.deny('leftover.handle', { role, user, on });
    if (stop) return no(stop);
    const c = contractOf(contract), s = leftoverState({ contract, on, palletsLeft, notice, stays });
    if (!s.ok) return s;
    if (['LEFT_NONE', 'STORAGE_ENDED'].includes(s.code)) return no('LEFT_NOTHING');
    if (!doc?.trim()) return no('LEFT_PLAN_DOC');
    const graceUntil = RULES.addDays(RULES.activeEnd(c, on), mode(c, 'leftoverGraceDays'));
    const waitLast = notice ? RULES.addDays(on, mode(c, 'leftoverGraceDays')) : minDay(RULES.addDays(on, mode(c, 'leftoverGraceDays')), graceUntil), decideFrom = notice ? noticeDeadline(c, notice) : null;
    if (notice && !decideFrom) return no('LEFT_NOTICE_DATE_INVALID', { from: mode(c, 'leftoverNoticeFrom') });
    const last = decideFrom ? minDay(waitLast, decideFrom) : waitLast;
    if (!validDay(pickupOn) || pickupOn < on) return no('LEFT_PLAN_INVALID', { last });
    const linkedApproval = extensionApprovalId ? approvalRecords.find(a => a.id === extensionApprovalId) : null;
    if (extensionApprovalId && !linkedApproval) return no('APPROVAL_NOT_FOUND');
    const plan = { on: pickupOn, doc, createdOn: on, createdBy: user, approval: linkedApproval };
    if (pickupOn > last) {
      if (mode(c, 'leftoverPickupMode') !== 'EXTEND_WITH_APPROVAL') return no('LEFT_PLAN_INVALID', { last, ...(decideFrom ? { decideFrom } : {}) });
      const approved = checkPlanApproval(c, plan, on);
      if (!approved.ok) return no(approved.code, { last, ...(decideFrom ? { decideFrom } : {}) });
      return yes('LEFT_PLAN_SAVED', { pickupOn, last, extended: true, approvedBy: approved.approvedBy, plan });
    }
    return yes('LEFT_PLAN_SAVED', { pickupOn, last, extended: false, plan });
  }

  // Bán hàng để trừ nợ: phải đủ hồ sơ, hai người duyệt và một LPN đã kiểm đếm, còn khả dụng.
  const DOCS = ['count', 'valuation', 'saleNotice'], NEED = ['leftover.approve', 'leftover.debt'];
  function settleLeftover({ contract, on = SEED.today, notice, plan, palletsLeft, debts = SEED.receivables, cost = 0, sell, docs = {}, approvalIds = [], approvalRecords = [], inventory = SEED.inventory, countedLpns, stays }) {
    const c = contractOf(contract), s = leftoverState({ contract, on, palletsLeft, notice, plan, stays });
    if (!s.ok) return s;
    if (s.code !== 'LEFT_DECIDE') return no('LEFT_NOT_YET', { state: s.code, ...(s.decideFrom ? { decideFrom: s.decideFrom } : {}) });
    if (s.action !== 'SELL') return no('LEFT_KEEP_ONLY');
    const debt = debts.filter(d => d.owner === c.supplier && d.dueOn < on).reduce((a, d) => a + Math.max(0, d.amount - (d.paidAmount || 0)), 0);
    if (!(debt > 0)) return no('LEFT_NO_DEBT');
    const lack = DOCS.filter(k => !docs[k]);
    if (lack.length) return no('LEFT_DOCS_MISSING', { missing: lack });
    if (typeof cost !== 'number' || !Number.isFinite(cost) || cost < 0) return no('LEFT_COST_INVALID');
    if (!sell || !Number.isInteger(sell.qty) || sell.qty <= 0 || !Number.isFinite(sell.price) || !(sell.price > 0)) return no('LEFT_QTY_INVALID', { inStock: sell ? stockOf(c.supplier, sell.sku, inventory) : 0 });
    const due = debt + cost, enough = Math.ceil(due / sell.price), proceeds = sell.qty * sell.price;
    // Chặn bán thừa trước khi xét tồn LPN để giữ thông báo nghiệp vụ rõ ràng.
    if (sell.qty > enough) return no('LEFT_OVER_SOLD', { enough });
    if (!sell.lpn) return no('LEFT_LPN_REQUIRED');
    const rows = inventory.filter(r => r.lpn === sell.lpn && r.sku === sell.sku && (!sell.lot || r.lot === sell.lot));
    if (!rows.length) return no('LEFT_LPN_INVALID', { lpn: sell.lpn });
    if (rows.length > 1 && !sell.lot) return no('LEFT_LOT_REQUIRED', { lpn: sell.lpn });
    const row = rows[0];
    if (row.owner !== c.supplier) return no('LEFT_LPN_OWNER', { lpn: row.lpn, owner: row.owner });
    const counted = countedLpns ?? docs.countedLpns ?? [];
    const inCount = Array.isArray(counted) ? counted.some(x => typeof x === 'string' ? x === row.lpn : x?.lpn === row.lpn && (!x.lot || x.lot === row.lot)) : Object.prototype.hasOwnProperty.call(counted, row.lpn);
    if (!inCount) return no('LEFT_LPN_NOT_COUNTED', { lpn: row.lpn, lot: row.lot });
    const countRow = Array.isArray(counted) ? counted.find(x => typeof x === 'object' && x?.lpn === row.lpn && (!x.lot || x.lot === row.lot)) : null;
    if (countRow && Number.isFinite(countRow.qty) && sell.qty > countRow.qty) return no('LEFT_COUNT_QTY_EXCEEDED', { lpn: row.lpn, lot: row.lot, countedQty: countRow.qty });
    if (row.status !== 'AVAILABLE') return no('LEFT_LPN_NOT_AVAILABLE', { lpn: row.lpn, status: row.status });
    if (row.expiry && row.expiry < on) return no('LEFT_LOT_EXPIRED', { lpn: row.lpn, lot: row.lot, expiry: row.expiry });
    const available = Math.max(0, row.onHand - (row.allocated || 0) - (row.blocked || 0));
    if (sell.qty > available) return no('LEFT_QTY_INVALID', { inStock: available, lpn: row.lpn, lot: row.lot });
    if (mode(c, 'leftoverSaleMode') === 'FULL_ONLY' && proceeds < due) return no('LEFT_UNDER_SOLD', { requiredQty: enough, shortfall: due - proceeds, proceeds, due });
    const approvals = approvalIds.map(id => approvalRecords.find(a => a.id === id));
    if (approvals.some(a => !a)) return no('APPROVAL_NOT_FOUND');
    for (const a of approvals) {
      const approvedOn = a.approvedAt || a.on;
      if ((a.status || a.decision) !== 'APPROVED' || !approvedOn || approvedOn > on) return no('LEFT_APPROVAL_MISSING', { approvalId: a.id });
      const bad = RULES.deny(a.key, { user: a.by, on, managerPresent: a.managerPresent });
      if (bad) return no(bad);
    }
    if (new Set(approvals.map(a => a.by)).size !== approvals.length) return no('SOD_VIOLATION');
    const wait = NEED.filter(k => !approvals.some(a => a.key === k));
    if (wait.length) return no('LEFT_APPROVAL_MISSING', { need: wait });
    const paidCost = Math.min(cost, proceeds), paidDebt = Math.min(debt, Math.max(0, proceeds - paidCost));
    const remainingCost = Math.max(0, cost - paidCost), stillOwed = Math.max(0, debt - paidDebt), refund = Math.max(0, proceeds - paidCost - paidDebt);
    const full = remainingCost === 0 && stillOwed === 0;
    return yes(full ? 'LEFT_SOLD' : 'LEFT_SOLD_PARTIAL', { proceeds, paidCost, paidDebt, remainingCost, refund, stillOwed, kept: Math.max(0, stockOf(c.supplier, sell.sku, inventory) - sell.qty), sourceRemaining: Math.max(0, row.onHand - sell.qty), lpn: row.lpn, lot: row.lot, sourceLpn: row.lpn, sourceLot: row.lot, source: { lpn: row.lpn, lot: row.lot, sku: row.sku, owner: row.owner, receivedOn: row.receivedOn }, movement: 'SOLD_FOR_DEBT' });
  }
  return { leftoverState, leftoverList, sendLeftoverNotice, recordPickupPlan, settleLeftover };
})());
