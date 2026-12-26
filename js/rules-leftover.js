// Quy tắc nghiệp vụ Hàng còn lại sau hợp đồng (CT-09), hàm thuần không sửa SEED.
// Ba mốc: hết thời gian chờ, gửi thông báo bằng văn bản, hết hạn trả lời. Số ngày và cách xử lý lấy từ hợp đồng.
Object.assign(RULES, (() => {
  const no = (code, more) => ({ ok: false, code, ...more });
  const yes = (code, more) => ({ ok: true, code, ...more });
  const contractOf = code => SEED.contracts.find(c => c.contract === code);
  const stockOf = (owner, sku) => SEED.inventory.filter(r => r.owner === owner && (!sku || r.sku === sku)).reduce((a, r) => a + r.onHand, 0);
  const palletsAt = (owner, on) => SEED.palletStays.filter(s => s.owner === owner && s.in <= on && (!s.out || s.out > on)).length;
  // Mức đã thỏa thuận lấy tại ngày cuối của hợp đồng, vì sau ngày đó không còn điều khoản mới
  const mode = (c, key) => RULES.policyOf(c, key, RULES.activeEnd(c)).value;

  // Đang ở mốc nào vào ngày on. notice: { on, doc } thông báo đã gửi. plan: { on } ngày chủ hàng hẹn tới lấy.
  function leftoverState({ contract, on = SEED.today, palletsLeft, notice, plan }) {
    const c = contractOf(contract);
    if (!c || c.kind !== 'STORE') return no('CONTRACT_MISSING');
    const left = palletsLeft ?? palletsAt(c.supplier, on), ended = RULES.activeEnd(c, on);
    if (on <= ended || RULES.termOn(c.supplier, on, 'STORE')) return yes('LEFT_NONE');
    if (!left) return yes('STORAGE_ENDED');
    const rate = RULES.feeRateTerm({ supplier: c.supplier, receivedOn: ended, on, feeType: 'PALLET_DAY' });
    const base = { owner: c.supplier, ended, pallets: left, ...(rate.ok && rate.rate ? { perDay: rate.rate * left } : {}) }, graceUntil = RULES.addDays(ended, mode(c, 'leftoverGraceDays'));
    if (plan && plan.on >= on) return yes('LEFT_PROMISED', { ...base, pickupOn: plan.on });
    if (!notice) return on <= graceUntil ? yes('LEFT_GRACE', { ...base, until: graceUntil, days: RULES.daysLeft(graceUntil, on) }) : yes('LEFT_NOTICE_DUE', { ...base, since: RULES.addDays(graceUntil, 1) });
    const decideFrom = RULES.addDays(notice.on, mode(c, 'leftoverNoticeDays'));
    return on < decideFrom ? yes('LEFT_WAITING', { ...base, decideFrom, days: RULES.daysLeft(decideFrom, on) }) : yes('LEFT_DECIDE', { ...base, decideFrom, action: mode(c, 'leftoverAction') });
  }
  // Mọi đối tác hết hợp đồng mà còn hàng, để nhắc Pháp lý mỗi ngày
  const leftoverList = ({ on = SEED.today } = {}) => yes('OK', { rows: SEED.contracts.filter(c => c.kind === 'STORE' && ['SIGNED', 'TERMINATED'].includes(c.status)).map(c => ({ contract: c.contract, ...leftoverState({ contract: c.contract, on, ...(SEED.leftovers.find(l => l.contract === c.contract) || {}) }) })).filter(r => r.pallets).map(({ ok, ...r }) => r) });

  // Pháp lý gửi thông báo. Phải có văn bản và bằng chứng chủ hàng đã nhận, vì hạn trả lời đếm từ ngày này.
  function sendLeftoverNotice({ contract, on = SEED.today, doc, proof, notice, palletsLeft, role, user }) {
    const stop = RULES.deny('leftover.handle', { role, user, on });
    if (stop) return no(stop);
    const s = leftoverState({ contract, on, palletsLeft, notice });
    if (!s.ok) return s;
    if (['LEFT_NONE', 'STORAGE_ENDED'].includes(s.code)) return no('LEFT_NOTHING');
    if (s.code === 'LEFT_GRACE') return no('LEFT_TOO_EARLY', { from: RULES.addDays(s.until, 1) });
    if (notice) return no('LEFT_ALREADY_NOTICED', { on: notice.on });
    if (!doc?.trim() || !proof?.trim()) return no('LEFT_PROOF_REQUIRED');
    return yes('LEFT_NOTICED', { decideFrom: RULES.addDays(on, mode(contractOf(contract), 'leftoverNoticeDays')) });
  }
  // Chủ hàng hẹn ngày tới lấy: tạm dừng việc xử lý, nhưng hạn của thông báo vẫn đếm tiếp
  function recordPickupPlan({ contract, pickupOn, doc, on = SEED.today, notice, palletsLeft, role, user }) {
    const stop = RULES.deny('leftover.handle', { role, user, on });
    if (stop) return no(stop);
    const s = leftoverState({ contract, on, palletsLeft, notice });
    if (!s.ok) return s;
    if (['LEFT_NONE', 'STORAGE_ENDED'].includes(s.code)) return no('LEFT_NOTHING');
    if (!doc?.trim()) return no('LEFT_PLAN_DOC');
    const last = RULES.addDays(on, mode(contractOf(contract), 'leftoverGraceDays'));
    return !pickupOn || pickupOn < on || pickupOn > last ? no('LEFT_PLAN_INVALID', { last }) : yes('LEFT_PLAN_SAVED', { pickupOn });
  }

  // Bán một phần để trừ nợ. Chỉ làm được khi hợp đồng cho phép, đã hết hạn thông báo và đủ hồ sơ, đủ hai người duyệt.
  const DOCS = ['count', 'valuation', 'saleNotice'], NEED = ['leftover.approve', 'leftover.debt'];
  function settleLeftover({ contract, on = SEED.today, notice, plan, palletsLeft, debts = SEED.receivables, cost = 0, sell, docs = {}, approvals = [] }) {
    const c = contractOf(contract), s = leftoverState({ contract, on, palletsLeft, notice, plan });
    if (!s.ok) return s;
    if (s.code !== 'LEFT_DECIDE') return no('LEFT_NOT_YET', { state: s.code, ...(s.decideFrom ? { decideFrom: s.decideFrom } : {}) });
    if (s.action !== 'SELL') return no('LEFT_KEEP_ONLY');
    const debt = debts.filter(d => d.owner === c.supplier && d.dueOn < on).reduce((a, d) => a + d.amount - (d.paidAmount || 0), 0);
    if (!(debt > 0)) return no('LEFT_NO_DEBT');
    const lack = DOCS.filter(k => !docs[k]);
    if (lack.length) return no('LEFT_DOCS_MISSING', { missing: lack });
    if (!sell || !Number.isInteger(sell.qty) || sell.qty <= 0 || !(sell.price > 0) || sell.qty > stockOf(c.supplier, sell.sku)) return no('LEFT_QTY_INVALID', { inStock: sell ? stockOf(c.supplier, sell.sku) : 0 });
    // Chỉ bán vừa đủ: bớt đi một đơn vị mà vẫn đủ trả thì là bán thừa
    const due = debt + cost, enough = Math.ceil(due / sell.price);
    if (sell.qty > enough) return no('LEFT_OVER_SOLD', { enough });
    for (const a of approvals) { const bad = RULES.deny(a.key, { user: a.by, on, managerPresent: a.managerPresent }); if (bad) return no(bad); }
    if (new Set(approvals.map(a => a.by)).size !== approvals.length) return no('SOD_VIOLATION');
    const wait = NEED.filter(k => !approvals.some(a => a.key === k));
    if (wait.length) return no('LEFT_APPROVAL_MISSING', { need: wait });
    const proceeds = sell.qty * sell.price, paidCost = Math.min(cost, proceeds), paidDebt = Math.min(debt, proceeds - paidCost);
    return yes('LEFT_SOLD', { proceeds, paidCost, paidDebt, refund: proceeds - paidCost - paidDebt, stillOwed: debt - paidDebt, kept: stockOf(c.supplier, sell.sku) - sell.qty, movement: 'SOLD_FOR_DEBT' });
  }
  return { leftoverState, leftoverList, sendLeftoverNotice, recordPickupPlan, settleLeftover };
})());
