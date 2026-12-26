// Quy tắc nghiệp vụ module Tính phí & đối soát (BI-01 đến BI-05), hàm thuần không sửa SEED.
// Chỉ tính cho hàng gửi. Mọi mức (ngày chốt kỳ, ngày miễn phí, phí tối thiểu…) đọc từ hợp đồng, thiếu thì lấy mức chung của kho.
Object.assign(RULES, (() => {
  const no = (code, more) => ({ ok: false, code, ...more });
  const yes = (code, more) => ({ ok: true, code, ...more });
  const iso = n => new Date(n * 864e5).toISOString().slice(0, 10), addDays = (d, n) => iso(RULES.day(d) + n);
  const isDate = s => /^\d{4}-\d\d-\d\d$/.test(s || '') && iso(RULES.day(s)) === s;
  const contractAt = (supplier, on) => RULES.termOn(supplier, on, 'STORE') || RULES.latestContract(supplier, on);
  const setting = (supplier, key, on) => RULES.policyOf(contractAt(supplier, on), key, on).value;
  const billOf = code => typeof code === 'object' && code ? code : SEED.bills.find(b => b.code === code);
  // Snapshot chỉ gồm dữ liệu JSON và được tách khỏi mọi tham chiếu tới sổ/kết quả tính trước đó.
  const jsonCopy = value => JSON.parse(JSON.stringify(value));
  // Tên trường ổn định cho API/snapshot; `id` chỉ là tên nội bộ lúc đang tính.
  const snapshotLine = ({ id, ...line }) => ({ bill_line_id: id, ...line });

  // Kỳ chứa ngày `on`. Ngày chốt 0 là cuối tháng. prevTo: ngày cuối của kỳ trước, để kỳ chuyển tiếp nối liền khi hợp đồng đổi ngày chốt.
  function billPeriod({ supplier, on = SEED.today, prevTo }) {
    if (!SEED.suppliers.some(s => s.code === supplier)) return no('SUPPLIER_UNKNOWN');
    if (!contractAt(supplier, on)) return no('BILL_NOT_STORE');
    const cut = setting(supplier, 'billCutoffDay', on), y = +on.slice(0, 4), m = +on.slice(5, 7) - 1, at = (yy, mm, d) => new Date(Date.UTC(yy, mm, d)).toISOString().slice(0, 10);
    const [from, to] = !cut ? [at(y, m, 1), at(y, m + 1, 0)] : +on.slice(8) <= cut ? [at(y, m - 1, cut + 1), at(y, m, cut)] : [at(y, m, cut + 1), at(y, m + 1, cut)];
    const start = prevTo ? addDays(prevTo, 1) : from;
    return yes('OK', { from: start, to, days: RULES.day(to) - RULES.day(start) + 1 });
  }

  // Pallet có bị tính tiền lưu kho vào ngày d không
  function chargeable(stay, d, supplier) {
    // freeOn chỉ đổi mốc ngày miễn; priceOn đổi ngày tra giá. Khoảng do kho xử lý chậm được miễn theo hợp đồng.
    const start = stay.freeOn || stay.priceOn || stay.in;
    if (d < stay.in || d < addDays(start, setting(supplier, 'freeStorageDays', start))) return false;
    if (stay.freeFrom && d >= stay.freeFrom && d <= stay.freeTo) return false;
    if (stay.faultFrom && d >= stay.faultFrom) return false;
    return !stay.out || d < stay.out || (d === stay.out && setting(supplier, 'storageDayMode', d) === 'BOTH');
  }
  // Mức đầy tại ngày d. Khi gộp pallet, chỉ áp fill mới từ ngày gộp, không tính ngược về trước.
  const fillAt = (stay, d) => (stay.fillHistory || []).reduce((fill, h) => h.from <= d ? h.fill : fill, stay.fill);
  // Số ngày tính tiền của một pallet trong một khoảng
  function storageDays({ supplier, stay, from, to }) {
    if (!isDate(from) || !isDate(to) || to < from) return no('PERIOD_INVALID');
    let days = 0;
    for (let d = stay.in > from ? stay.in : from; d <= to; d = addDays(d, 1)) if (chargeable(stay, d, supplier)) days++;
    return yes('OK', { days });
  }

  // Tính bảng phí của một chủ hàng. until: tính tới hết ngày này, dùng cho kỳ đang chạy.
  // stays, events, comps, adjusts mặc định lấy từ sổ của kho; ca kiểm truyền riêng khi cần tình huống khác.
  function buildBill({ supplier, from, to, until = to, stays = SEED.palletStays, events = SEED.feeEvents, comps = SEED.compensations, adjusts = [], qtyOverrides = {} }) {
    if (supplier === 'OWN') return no('BILL_NOT_STORE');
    if (!isDate(from) || !isDate(to) || to < from) return no('PERIOD_INVALID');
    if (!contractAt(supplier, to)) return no('BILL_NOT_STORE');
    const total = RULES.day(to) - RULES.day(from) + 1, mine = stays.filter(s => s.owner === supplier), rows = new Map(), missing = [];
    const add = (fee, contract, rate, qty, extra = {}) => { const k = [fee, contract, rate, extra.basis || ''].join('|'), x = rows.get(k) || { id: k, fee, contract, rate, qty: 0, ...extra }; x.qty += qty; rows.set(k, x); };
    const lack = (fee, on, r, doc) => { if (!missing.some(x => x.fee === fee && x.contract === r.contract && x.doc === doc)) missing.push({ fee, on, contract: r.contract, ...(doc ? { doc } : {}) }); };
    let activeDays = 0;
    for (let d = from; d <= until; d = addDays(d, 1)) {
      const active = RULES.termOn(supplier, d, 'STORE'), c = active || RULES.latestContract(supplier, d);
      if (!c) continue;
      if (active) activeDays++;
      const t = RULES.termsOn(c, d), present = mine.filter(s => s.in <= d && (!s.out || d < s.out));
      // Phí theo diện tích và trọn gói: chia theo ngày. Hết hợp đồng mà còn hàng thì vẫn tính tới khi xuất hết.
      if (active || present.length) for (const fee of ['M2_MONTH', 'MONTH_FLAT']) if (t.fees[fee]) {
        const r = RULES.feeRateTerm({ supplier, receivedOn: d, on: d, feeType: fee });
        if (fee === 'M2_MONTH' && !(t.rentedM2 > 0)) lack(fee, d, r); else add(fee, r.contract, r.rate, 1, { units: fee === 'M2_MONTH' ? t.rentedM2 : 1, of: total });
      }
      // Phí theo pallet: bỏ qua pallet nằm trong diện tích đã thuê, để không thu hai lần
      const groups = new Map();
      for (const s of mine) if (s.in <= d && !s.rented && chargeable(s, d, supplier)) {
        const r = RULES.feeRateTerm({ supplier, receivedOn: s.priceOn || s.in, on: d, feeType: 'PALLET_DAY' });
        if (r.notCharged) continue;
        if (!r.ok) { if (!t.fees.M2_MONTH && !t.fees.MONTH_FLAT) lack('PALLET_DAY', d, r); continue; }
        const k = `${r.contract}|${r.rate}`, g = groups.get(k) || { r, n: 0, fill: 0 }; g.n++; g.fill += fillAt(s, d); groups.set(k, g);
      }
      const byFill = RULES.policyOf(c, 'palletCountMode', d).value === 'BY_FILL';
      for (const g of groups.values()) add('PALLET_DAY', g.r.contract, g.r.rate, byFill ? Math.ceil(g.fill / 100) : g.n, g.r.pct !== 100 ? { pct: g.r.pct } : {});
    }
    // Phí một lần: nhập, xuất, dịch vụ riêng
    for (const e of events.filter(e => e.owner === supplier && e.on >= from && e.on <= until)) {
      const r = RULES.feeRateTerm({ supplier, receivedOn: e.receivedOn || e.on, on: e.on, feeType: e.fee });
      if (r.notCharged) continue;
      if (r.code === 'FEE_INCLUDED') add(e.fee, r.contract, 0, e.qty, { included: true }); else if (r.ok) add(e.fee, r.contract, r.rate, e.qty); else lack(e.fee, e.on, r, e.doc);
    }
    const ORDER = ['M2_MONTH', 'MONTH_FLAT', 'PALLET_DAY', 'PALLET_IN', 'PALLET_OUT'], rank = f => (ORDER.indexOf(f) + 1) || 9;
    const lines = [...rows.values()].sort((a, b) => rank(a.fee) - rank(b.fee)).map(x => {
      const qty = Object.hasOwn(qtyOverrides, x.id) ? qtyOverrides[x.id] : x.qty;
      return { ...x, qty, amount: Math.round(x.units ? x.units * x.rate * qty / x.of : x.rate * qty) };
    });
    const sum = () => lines.reduce((a, l) => a + l.amount, 0), last = RULES.termOn(supplier, to, 'STORE') || contractAt(supplier, to);
    // Phí tối thiểu chia theo số ngày hợp đồng còn hiệu lực trong kỳ; chỉ xét khi kỳ đã tính đủ
    const floor = until < to ? 0 : Math.round(RULES.policyOf(last, 'minPeriodFee', to).value * activeDays / total), used = sum();
    if (floor > used && !missing.length) lines.push({ id: `MIN_TOPUP|${last.contract}`, fee: 'MIN_TOPUP', contract: last.contract, qty: 1, rate: floor - used, amount: floor - used });
    adjusts.forEach((a, k) => lines.push({ id: `ADJUST|${last.contract}|${k}`, fee: 'ADJUST', contract: last.contract, qty: 1, rate: a.amount, amount: a.amount, reason: a.reason }));
    const paid = comps.filter(c => c.supplier === supplier && c.approvedOn >= from && c.approvedOn <= until), offset = RULES.policyOf(last, 'compOffsetMode', to).value === 'OFFSET';
    if (offset) paid.forEach(c => lines.push({ id: `COMP_OFFSET|${c.code}`, fee: 'COMP_OFFSET', contract: last.contract, qty: 1, rate: -c.amount, amount: -c.amount, doc: c.code }));
    const minimum = floor > 0 ? { mode: RULES.policyOf(last, 'minPeriodFeeMode', to).value, amount: floor, base: used, charged: Math.max(0, floor - used), contract: last.contract } : null;
    const more = { from, to, until, lines, total: sum(), ...(minimum ? { minimum } : {}), ...(paid.length && !offset ? { compSeparate: paid.reduce((a, c) => a + c.amount, 0) } : {}), ...(missing.length ? { missing } : {}) };
    return yes(missing.length ? 'BILL_HAS_MISSING' : 'OK', more);
  }
  // Bảng chưa chốt tính từ sổ hiện tại. Bảng đã chốt đọc đúng snapshot, kể cả khi sổ hoặc hợp đồng đổi về sau.
  function billAmount({ bill, ...more }) {
    const b = billOf(bill);
    if (!b) return no('BILL_NOT_FOUND');
    if (b.status === 'CLOSED' && b.closedSnapshot) return yes('OK', jsonCopy(b.closedSnapshot));
    const qtyOverrides = { ...(b.settlements || {}), ...(more.qtyOverrides || {}) };
    return buildBill({ supplier: b.supplier, ...pick(RULES.billPeriod({ supplier: b.supplier, on: b.period })), ...more, qtyOverrides });
  }
  const pick = p => ({ from: p.from, to: p.to });
  // Tạm tính kỳ đang chạy, tới hết hôm qua
  const accrued = ({ supplier, on = SEED.today }) => { const p = billPeriod({ supplier, on }); return p.ok ? buildBill({ supplier, ...pick(p), until: addDays(on, -1) }) : p; };

  // BI-02: ghi dịch vụ riêng. Phải có trong hợp đồng và có chứng từ hai bên ký.
  function recordService({ supplier, fee, qty, on = SEED.today, doc, role, user }) {
    const stop = RULES.deny('service.record', { role, user, on: SEED.today });
    if (stop) return no(stop);
    const c = contractAt(supplier, on);
    if (!c) return no('BILL_NOT_STORE');
    if (RULES.stepOf(c, 'SERVICE', on) === 'OFF') return no('STEP_NOT_USED', { step: 'SERVICE', contract: c.contract });
    if (!RULES.termsOn(c, on).otherFees.some(f => f.code === fee)) return no('SERVICE_NOT_IN_CONTRACT', { contract: c.contract });
    if (!(qty > 0)) return no('SERVICE_QTY_INVALID');
    if (!doc?.trim()) return no('SERVICE_DOC_REQUIRED');
    if (on > SEED.today) return no('SERVICE_DATE_INVALID');
    // Kỳ đã trình thì dịch vụ ghi muộn chuyển sang kỳ sau, không chen vào bảng đã duyệt
    const p = billPeriod({ supplier, on }), done = SEED.bills.some(b => b.supplier === supplier && b.period === p.to && b.status !== 'DRAFT'), r = RULES.feeRateTerm({ supplier, receivedOn: on, on, feeType: fee });
    return yes(done ? 'SERVICE_NEXT_PERIOD' : 'OK', { rate: r.rate, amount: Math.round(r.rate * qty) });
  }
  // BI-03: trình duyệt. Kỳ phải kết thúc và không còn dòng thiếu đơn giá.
  function submitBill({ supplier, period, on = SEED.today, role, user, ...data }) {
    const stop = RULES.deny('bill.prepare', { role, user, on });
    if (stop) return no(stop);
    const p = billPeriod({ supplier, on: period });
    if (!p.ok) return p;
    if (p.to >= on) return no('PERIOD_NOT_ENDED', { to: p.to });
    const old = SEED.bills.find(b => b.supplier === supplier && b.period === p.to);
    if (old && old.status !== 'DRAFT') return no('BILL_EXISTS', { bill: old.code });
    const b = buildBill({ supplier, ...pick(p), ...data });
    if (!b.ok) return b;
    return b.missing ? no('BILL_MISSING_RATE', { missing: b.missing }) : yes('BILL_SUBMITTED', { total: b.total });
  }
  // BI-03: cộng hoặc trừ một khoản. Bảng đã trình thì khóa; bảng đã chốt thì khoản này ghi vào kỳ sau.
  function adjustBill({ bill, amount, reason, doc, role, user }) {
    const stop = RULES.deny('bill.prepare', { role, user });
    if (stop) return no(stop);
    const b = billOf(bill);
    if (!b) return no('BILL_NOT_FOUND');
    if (!Number.isInteger(amount) || amount === 0) return no('ADJUST_INVALID');
    if (!reason?.trim()) return no('REASON_REQUIRED');
    if (!doc?.trim()) return no('ADJUST_DOC_REQUIRED');
    if (b.status === 'CLOSED') return yes('ADJUST_NEXT_PERIOD', { period: pick(billPeriod({ supplier: b.supplier, on: SEED.today })) });
    if (b.status !== 'DRAFT') return no('BILL_LOCKED');
    return yes('OK', { total: billAmount({ bill, adjusts: [{ amount, reason }] }).total });
  }
  // BI-03: duyệt hoặc trả lại
  function reviewBill({ bill, decision = 'APPROVE', reason, user, on = SEED.today }) {
    const stop = RULES.deny('bill.approve', { user, on });
    if (stop) return no(stop);
    const b = billOf(bill);
    if (!b) return no('BILL_NOT_FOUND');
    if (b.status !== 'SUBMITTED') return no('BILL_NOT_SUBMITTED');
    if (b.by === user) return no('SOD_VIOLATION');
    if (decision === 'RETURN') return reason?.trim() ? yes('BILL_RETURNED', { status: 'DRAFT' }) : no('REASON_REQUIRED');
    return yes('BILL_SENT', { status: 'SENT', answerBy: answerBy(b.supplier, on) });
  }
  // Ngày cuối cùng chủ hàng được trả lời, đếm theo ngày làm việc
  const answerBy = (supplier, sentOn) => { const n = setting(supplier, 'statementDays', sentOn); return RULES.addWorkDays(sentOn, n, setting(supplier, 'workWeek', sentOn)); };
  // BI-04: chủ hàng chưa trả lời thì đang ở đâu
  function statementState({ supplier, sentOn, on = SEED.today }) {
    const last = answerBy(supplier, sentOn), more = { answerBy: last };
    if (on <= last) return yes('STATEMENT_WAITING', more);
    return setting(supplier, 'statementTimeout', sentOn) === 'AUTO_CONFIRM' ? yes('STATEMENT_AUTO_CONFIRMED', more) : yes('STATEMENT_OVERDUE', more);
  }
  // Với phí theo tháng/diện tích, số thống nhất là số ngày trong kỳ; các phí khác là số lượng của dòng.
  const validQty = (l, qty) => Number.isFinite(qty) && qty >= 0 && (!l.units || (Number.isInteger(qty) && qty <= l.of));
  const disputesOf = b => Array.isArray(b.disputes) ? b.disputes : b.dispute ? [b.dispute] : [];
  const derivedFee = l => ['MIN_TOPUP', 'ADJUST', 'COMP_OFFSET'].includes(l.fee);
  // BI-04: ghi phản hồi của chủ hàng. disputes: các dòng không đồng ý, kèm số lượng chủ hàng đưa ra.
  function recordAnswer({ bill, disputes = [], evidence, role, user, on = SEED.today }) {
    const stop = RULES.deny('bill.reconcile', { role, user, on });
    if (stop) return no(stop);
    const b = billOf(bill);
    if (!b) return no('BILL_NOT_FOUND');
    if (!['SENT', 'DISPUTED'].includes(b.status)) return no('BILL_NOT_SENT');
    if (!evidence?.trim()) return no('ANSWER_EVIDENCE_REQUIRED');
    const now = billAmount({ bill }), bad = disputes.find(d => !now.lines.some(l => l.id === d.lineId && !derivedFee(l) && validQty(l, d.claimed)));
    if (bad) return no('DISPUTE_LINE_INVALID');
    if (disputes.some(d => !d.reason?.trim())) return no('REASON_REQUIRED');
    if (!disputes.length) return yes('STATEMENT_CONFIRMED', { agreed: now.total });
    const held = setting(b.supplier, 'disputeMode', now.to) === 'HOLD_ALL' ? now.total : now.lines.filter(l => disputes.some(d => d.lineId === l.id)).reduce((a, l) => a + l.amount, 0);
    return yes('STATEMENT_DISPUTED', { agreed: now.total - held, held, disputes: disputes.map(d => ({ ...d })) });
  }
  // BI-04: thống nhất lại số lượng của một dòng. Kế toán đề nghị, Kế toán trưởng duyệt.
  function settleDispute({ bill, lineId, qty, reason, doc, user, approvalId, approvals = [], on = SEED.today, events = SEED.feeEvents }) {
    const stop = RULES.deny('bill.reconcile', { user, on });
    if (stop) return no(stop);
    const b = billOf(bill);
    if (!b) return no('BILL_NOT_FOUND');
    if (b.status !== 'DISPUTED') return no('BILL_NOT_DISPUTED');
    const now = billAmount({ bill, events }), l = now.lines.find(x => x.id === lineId);
    // Chỉ được sửa đúng dòng chủ hàng đã phản đối, không được đổi dòng khác cùng loại phí.
    if (!l || !disputesOf(b).some(d => d.lineId === l.id) || derivedFee(l) || !validQty(l, qty)) return no('DISPUTE_LINE_INVALID');
    if (!reason?.trim()) return no('REASON_REQUIRED');
    if (!doc?.trim()) return no('ADJUST_DOC_REQUIRED');
    const approvalRecord = approvals.find(a => a.id === approvalId);
    if (!approvalId || !approvalRecord) return no('APPROVAL_NOT_FOUND');
    const approver = approvalRecord.by;
    if (approvalRecord.status !== 'APPROVED' || !approvalRecord.approvedAt || approvalRecord.approvedAt > on) return no('SETTLE_APPROVAL_REQUIRED');
    if (!approver || approver === user || RULES.deny('bill.settle', { user: approver, on })) return no('SETTLE_APPROVAL_REQUIRED');
    // Chạy lại cả bảng với số đã thống nhất: đúng tỷ lệ ngày và tự tính lại dòng bù phí tối thiểu.
    const settlements = { ...(b.settlements || {}), [lineId]: qty }, settled = billAmount({ bill, events, qtyOverrides: settlements });
    const remainingDisputes = disputesOf(b).filter(d => !Object.hasOwn(settlements, d.lineId)).map(d => d.lineId);
    return yes('DISPUTE_SETTLED', { before: now.total, diff: settled.total - now.total, after: settled.total, settlements, lines: settled.lines, status: remainingDisputes.length ? 'DISPUTED' : 'CONFIRMED', remainingDisputes });
  }
  // BI-05: chốt kỳ
  function closeBill({ bill, user, on = SEED.today, ...data }) {
    const stop = RULES.deny('bill.close', { user, on });
    if (stop) return no(stop);
    const b = billOf(bill);
    if (!b) return no('BILL_NOT_FOUND');
    if (b.status === 'CLOSED') return no('BILL_LOCKED');
    const auto = b.status === 'SENT' && statementState({ supplier: b.supplier, sentOn: b.sentOn, on }).code === 'STATEMENT_AUTO_CONFIRMED', now = billAmount({ bill, ...data });
    const disputes = disputesOf(b), invalid = disputes.find(d => !now.lines.some(l => l.id === d.lineId));
    if (invalid) return no('DISPUTE_LINE_INVALID', { lineId: invalid.lineId });
    const unresolved = disputes.filter(d => !Object.hasOwn(b.settlements || {}, d.lineId));
    if (b.status === 'DISPUTED' && !disputes.length) return no('BILL_NOT_CONFIRMED');
    let held = 0;
    // Chỉ phần chưa thống nhất được giữ lại. Một bảng có nhiều tranh chấp phải xử lý hết từng dòng.
    if (unresolved.length) {
      if (b.status !== 'DISPUTED' || setting(b.supplier, 'disputeMode', now.to) === 'HOLD_ALL') return no('BILL_NOT_CONFIRMED');
      held = now.lines.filter(l => unresolved.some(d => d.lineId === l.id)).reduce((a, l) => a + l.amount, 0);
    }
    if (!['CONFIRMED', 'DISPUTED'].includes(b.status) && !auto) return no('BILL_NOT_CONFIRMED');
    const dueOn = addDays(on, setting(b.supplier, 'paymentDays', now.to));
    const carriedLines = now.lines.filter(l => unresolved.some(d => d.lineId === l.id)).map(snapshotLine);
    let closedLines = now.lines.filter(l => !unresolved.some(d => d.lineId === l.id)).map(snapshotLine), closedTotal = now.total - held;
    const minimum = now.minimum ? { ...now.minimum, closedBase: now.minimum.base - held } : null;
    if (minimum?.mode === 'CLOSED_ONLY' && unresolved.length) {
      // Chế độ này áp mức tối thiểu cho riêng phần chốt; carried sau đó cộng thêm, không true-up.
      const target = Math.max(0, minimum.amount - minimum.closedBase), existing = closedLines.find(l => l.fee === 'MIN_TOPUP'), previous = existing?.amount || 0;
      if (existing && target > 0) { existing.rate = target; existing.amount = target; }
      else if (existing) closedLines = closedLines.filter(l => l.fee !== 'MIN_TOPUP');
      else if (target > 0) closedLines.push({ bill_line_id: `MIN_TOPUP|${minimum.contract}`, fee: 'MIN_TOPUP', contract: minimum.contract, qty: 1, rate: target, amount: target });
      minimum.charged = target;
      closedTotal += target - previous;
    }
    const closedSnapshot = jsonCopy({ from: now.from, to: now.to, dueOn, lines: closedLines, total: closedTotal, carriedLines, carriedTotal: held, ...(minimum ? { minimum } : {}) });
    return yes('BILL_CLOSED', { total: closedSnapshot.total, ...(held ? { carried: held } : {}), closedSnapshot, dueOn, file: `${b.code}.xlsx` });
  }
  // Q85: xử lý carried sau khi bảng đã chốt một phần. Chỉ FULL_PERIOD_TRUE_UP tạo bù/ghi có; CLOSED_ONLY không tính lại.
  function resolveCarriedBill({ bill, acceptedAmounts = {}, user, approvalId, approvals = [], on = SEED.today }) {
    const stop = RULES.deny('bill.reconcile', { user, on });
    if (stop) return no(stop);
    const b = billOf(bill), snapshot = b?.closedSnapshot;
    if (!b || b.status !== 'CLOSED' || !snapshot) return no('BILL_NOT_CLOSED');
    if (!snapshot.carriedLines?.length) return no('BILL_NO_CARRIED');
    for (const line of snapshot.carriedLines) {
      if (!Object.hasOwn(acceptedAmounts, line.bill_line_id)) return no('CARRIED_AMOUNT_REQUIRED', { billLineId: line.bill_line_id });
      if (!Number.isSafeInteger(acceptedAmounts[line.bill_line_id]) || acceptedAmounts[line.bill_line_id] < 0) return no('CARRIED_AMOUNT_INVALID', { billLineId: line.bill_line_id });
    }
    const approvalRecord = approvals.find(a => a.id === approvalId);
    if (!approvalId || !approvalRecord) return no('APPROVAL_NOT_FOUND');
    const approver = approvalRecord.by;
    if (approvalRecord.status !== 'APPROVED' || !approvalRecord.approvedAt || approvalRecord.approvedAt > on) return no('SETTLE_APPROVAL_REQUIRED');
    if (!approver || approver === user || RULES.deny('bill.settle', { user: approver, on })) return no('SETTLE_APPROVAL_REQUIRED');
    const accepted = snapshot.carriedLines.reduce((sum, line) => sum + acceptedAmounts[line.bill_line_id], 0), minimum = snapshot.minimum;
    let trueUp = 0, targetTopup = null;
    if (minimum?.mode === 'FULL_PERIOD_TRUE_UP') {
      const finalBase = minimum.closedBase + accepted;
      targetTopup = Math.max(0, minimum.amount - finalBase);
      trueUp = targetTopup - minimum.charged;
    }
    return yes('CARRIED_RESOLVED', {
      accepted,
      mode: minimum?.mode || 'NONE',
      ...(targetTopup !== null ? { targetTopup } : {}),
      trueUp,
      nextPeriodLine: trueUp ? { fee: 'MIN_TOPUP_TRUEUP', amount: trueUp, sourceBill: b.code, sourceLines: snapshot.carriedLines.map(l => l.bill_line_id) } : null
    });
  }
  // BI-05: file Excel cho kế toán, một dòng mỗi loại phí. Dòng 0 đồng vẫn in để chủ hàng thấy đã gồm trong trọn gói.
  function exportBill({ bill, role, user }) {
    const stop = RULES.deny('bill.export', { role, user });
    if (stop) return no(stop);
    const b = billOf(bill);
    if (!b) return no('BILL_NOT_FOUND');
    if (!['CONFIRMED', 'CLOSED'].includes(b.status)) return no('BILL_NOT_CONFIRMED');
    const now = billAmount({ bill });
    return yes('OK', { rows: now.lines.length, total: now.total, ...(now.carriedLines?.length ? { carriedLines: now.carriedLines, carriedTotal: now.carriedTotal } : {}) });
  }
  return { addDays, billPeriod, storageDays, buildBill, billAmount, accrued, recordService, submitBill, adjustBill, reviewBill, statementState, recordAnswer, settleDispute, closeBill, resolveCarriedBill, exportBill };
})());
