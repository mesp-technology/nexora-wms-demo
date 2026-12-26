// Quy tắc nghiệp vụ Nhập kho và Hợp đồng viết thành hàm thuần: cùng đầu vào luôn cho cùng kết quả.
// Đây là bản tham chiếu để đọc và kiểm data test, không phải mã sản phẩm.
const RULES = (() => {
  const item = sku => SEED.items.find(i => i.sku === sku);
  const day = s => Date.UTC(+s.slice(0, 4), s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
  const daysLeft = (exp, on) => day(exp) - day(on);
  // Ngày làm việc: bỏ Chủ Nhật và ngày lễ; Thứ Bảy có tính hay không do mục workWeek trong hợp đồng quyết định
  const isWorkDay = (d, week = 'MON_FRI') => { const wd = new Date(day(d) * 864e5).getUTCDay(); return wd !== 0 && !(wd === 6 && week !== 'MON_SAT') && !SEED.holidays.some(h => h.from <= d && d <= h.to); };
  const isoDay = n => new Date(n * 864e5).toISOString().slice(0, 10);
  // Đếm số ngày làm việc giữa hai ngày ISO YYYY-MM-DD, không tính ngày bắt đầu
  function workDays(from, to, week) {
    if (!from || !to || to <= from) return 0;
    let cnt = 0;
    for (let t = day(from) + 1; t <= day(to); t++) if (isWorkDay(isoDay(t), week)) cnt++;
    return cnt;
  }
  function addWorkDays(from, days, week) { let d = from; for (let left = days; left > 0;) { d = isoDay(day(d) + 1); if (isWorkDay(d, week)) left--; } return d; }
  const mins = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
  const stamp = t => /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d/.test(t || '') ? day(t.slice(0, 10)) * 1440 + mins(t.slice(11, 16)) : mins(t);
  const no = (code, more) => ({ ok: false, code, ...more });
  const yes = (code, more) => ({ ok: true, code, ...more });
  // Một người có một vai trò chính và có thể kiêm thêm vai trò trong cùng bộ phận
  const rolesOf = id => { const u = SEED.users.find(x => x.id === id); return u ? [u.role, ...(u.also || [])] : []; };
  // Người đủ thẩm quyền: Quản lý kho hoặc Phó quản lý kho
  const AUTHORITY = ['MANAGER', 'DEPUTY'], hasAuthority = id => rolesOf(id).some(r => AUTHORITY.includes(r));
  // Quyền lấy từ SEED.permissions, ủy quyền lấy từ SEED.delegations. deny trả mã lỗi, hoặc null khi được phép.
  // Phó chỉ dùng được quyền chung với Quản lý kho khi Quản lý kho vắng mặt.
  const permOf = key => SEED.permissions.find(p => p.key === key);
  const activeUser = id => { const u = SEED.users.find(x => x.id === id); return u && !u.locked && !u.locked_at && !u.lockedAt && u.status !== 'LOCKED'; };
  const delegated = (user, key, on = SEED.today) => SEED.delegations.find(d => d.to === user && d.perms.includes(key) && d.start <= on && on <= d.end && !d.revokedAt && !d.revoked_at && activeUser(d.from) && permOf(key)?.roles.some(r => rolesOf(d.from).includes(r)));
  function deny(key, { role, user, managerPresent = false, on, warehouse } = {}) {
    if (user && !activeUser(user)) return 'USER_LOCKED';
    if (user && warehouse && !(SEED.userAssignments || []).some(a => a.user === user && a.warehouse === warehouse && !a.revoked_at && !a.revokedAt)) return 'WAREHOUSE_NOT_ASSIGNED';
    const p = permOf(key), has = (role ? [role] : rolesOf(user)).filter(r => p.roles.includes(r));
    if (has.length) return has.every(r => r === 'DEPUTY') && managerPresent && p.roles.includes('MANAGER') ? 'MANAGER_PRIORITY' : null;
    return user && delegated(user, key, on) ? null : 'ROLE_NOT_ALLOWED';
  }
  // Người duyệt lần hai phải có quyền duyệt và khác cả người quyết định lẫn người nhận hàng
  const validSecondApprover = (id, user, receivedBy, managerPresent = false, key = 'compensation.second') => SEED.users.some(u => u.id === id) && !deny(key, { user: id, managerPresent }) && id !== user && id !== receivedBy;
  const policyDef = key => SEED.policyDefs.find(p => p.key === key);

  // Hợp đồng đã ký (hoặc đã thanh lý sớm nhưng còn hiệu lực trong đoạn [from, terminatedOn]). Bản nháp không bao giờ được dùng.
  // Phụ lục gia hạn (extendTo) chỉ có hiệu lực từ ngày bắt đầu của phụ lục; khi không truyền ngày thì lấy mốc xa nhất.
  const activeEnd = (c, on) => {
    if (c.status === 'TERMINATED' && c.terminatedOn) return c.terminatedOn;
    return (c.annexes || []).reduce((end, a) => a.extendTo && (on == null || a.from <= on) && a.extendTo > end ? a.extendTo : end, c.to);
  };
  const termOn = (supplier, on = SEED.today, kind = 'BUY') => SEED.contracts.find(c => c.supplier === supplier && c.kind === kind && (c.status === 'SIGNED' || c.status === 'TERMINATED') && c.from <= on && on <= activeEnd(c, on));
  const latestContract = (supplier, on = SEED.today, kind = 'STORE') => SEED.contracts.filter(c => c.supplier === supplier && c.kind === kind && (c.status === 'SIGNED' || c.status === 'TERMINATED') && c.from <= on).sort((a, b) => activeEnd(a) < activeEnd(b) ? 1 : -1)[0];

  // Gộp bản gốc và mọi phụ lục đã bắt đầu tính tới ngày `on`, theo từng trường để phụ lục đổi một phần không làm mất phần còn lại.
  function termsOn(c, on = SEED.today) {
    const out = {
      ...c,
      items: Object.fromEntries(Object.entries(c.items || {}).map(([k, v]) => [k, { ...v }])),
      fees: { ...(c.fees || {}) },
      otherFees: (c.otherFees || []).map(f => ({ ...f })),
      fixed: { ...(c.fixed || {}) },
      policy: { ...(c.policy || {}) },
      steps: { ...(c.steps || {}) },
      to: activeEnd(c, on)
    };
    const applied = (c.annexes || []).filter(a => a.from <= on).sort((a, b) => a.from < b.from ? -1 : 1);
    for (const a of applied) {
      if (a.items) Object.entries(a.items).forEach(([k, v]) => { out.items[k] = { ...(out.items[k] || {}), ...v }; });
      if (a.fees) Object.entries(a.fees).forEach(([k, v]) => { if (v === null) delete out.fees[k]; else out.fees[k] = v; });
      if (a.otherFees) a.otherFees.forEach(f => { const idx = out.otherFees.findIndex(x => x.code === f.code); if (idx >= 0) out.otherFees[idx] = { ...out.otherFees[idx], ...f }; else out.otherFees.push({ ...f }); });
      if (a.feeScope !== undefined) out.feeScope = a.feeScope;
      if (a.rentedM2 !== undefined) out.rentedM2 = a.rentedM2;
      if (a.method !== undefined) out.method = a.method;
      if (a.rate !== undefined) out.rate = a.rate;
      if (a.fixed) out.fixed = { ...out.fixed, ...a.fixed };
      if (a.tiers) Object.assign(out, { tiers: a.tiers, customName: a.customName ?? out.customName });
      if (a.freePercent !== undefined) out.freePercent = a.freePercent;
      if ('cap' in a) out.cap = a.cap;
      if (a.steps) Object.assign(out.steps, a.steps);
      if (a.policy) Object.entries(a.policy).forEach(([k, v]) => { if (v === null) delete out.policy[k]; else out.policy[k] = v; });
    }
    return out;
  }

  // Mức chung của kho vào một ngày: dòng cài đặt mới nhất đã bắt đầu; chưa có dòng nào thì lấy mức khởi đầu
  const settingRow = (key, on = SEED.today, warehouse = SEED.warehouse.code) => SEED.warehouseSettings.filter(x => x.warehouse === warehouse && x.key === key && x.from <= on).sort((a, b) => a.from < b.from ? 1 : -1)[0];
  // Mức kho đã đặt, chưa xét pháp luật. Chỉ dùng để hiện và để dò mức trái luật.
  const settingRaw = (key, on = SEED.today, warehouse) => settingRow(key, on, warehouse)?.value ?? policyDef(key).def;
  // Mức pháp luật (CT-06): giới hạn mà mọi hợp đồng và mức chung phải nằm trong. Nhập muộn thì tính từ ngày duyệt, không tính lùi.
  const legalStart = l => l.approvedOn && l.approvedOn > l.from ? l.approvedOn : l.from;
  const approvedLimits = key => SEED.legalLimits.filter(l => l.status === 'APPROVED' && l.key === key);
  // on: ngày của chứng từ đang xét (thường là ngày nhận hàng). asOf: ngày đang xử lý.
  // Phạm vi NEW chỉ áp dụng cho chứng từ từ ngày hiệu lực; OPEN áp dụng cả cho hàng và chứng từ còn dở có từ trước.
  // list: danh sách văn bản đem xét; để trống là các văn bản đã duyệt. Dùng khi xem trước ảnh hưởng của văn bản chưa duyệt.
  function legalOn(key, on = SEED.today, asOf = on, list = approvedLimits(key), documentStatus = 'OPEN') {
    const at = l => l.scope === 'OPEN' && documentStatus === 'OPEN' && asOf > on ? asOf : on;
    const live = list.filter(l => legalStart(l) <= at(l) && !(l.to && l.to < at(l)) && !list.some(n => n.replaces && n.replaces === l.code && legalStart(n) <= at(l)));
    return live.filter(hasLimit).length ? strictest(live.filter(hasLimit)) : null;
  }
  const hasLimit = l => l.min != null || l.max != null || !!l.only;
  // Nhiều văn bản cùng nói về một mục thì lấy mức chặt nhất của từng đầu
  function strictest(list) {
    const pick = (k, f) => { const v = list.map(l => l[k]).filter(x => x != null); return v.length ? f(...v) : null; };
    const only = list.filter(l => l.only).reduce((a, l) => a ? a.filter(x => l.only.includes(x)) : l.only, null);
    return { min: pick('min', Math.max), max: pick('max', Math.min), only, codes: list.map(l => l.code), list };
  }
  // Đưa một giá trị về trong giới hạn; fallback là mức chung, dùng khi luật chỉ cho chọn vài phương án
  function withinLegal(value, limit, fallback) {
    if (!limit) return value;
    if (limit.only) return limit.only.includes(value) ? value : limit.only.includes(fallback) ? fallback : limit.only[0];
    return Math.min(limit.max ?? Infinity, Math.max(limit.min ?? -Infinity, value));
  }
  // Văn bản nào buộc phải đổi giá trị này
  const legalCode = (value, limit) => (limit.list.find(l => l.only ? !l.only.includes(value) : (l.min != null && value < l.min && l.min === limit.min) || (l.max != null && value > l.max && l.max === limit.max)) || limit.list[0]).code;
  const settingOn = (key, on = SEED.today, warehouse, asOf, documentStatus = 'OPEN') => { const raw = settingRaw(key, on, warehouse); return withinLegal(raw, legalOn(key, on, asOf, undefined, documentStatus), policyDef(key).def); };
  // Mức đang dùng: hợp đồng có ghi riêng thì theo hợp đồng, không thì theo mức chung của kho; cả hai không được vượt giới hạn của luật.
  // Luôn trả kèm nguồn để màn hình ghi rõ. own: hợp đồng có ghi riêng hay không; raw: mức trước khi xét luật.
  function policyOf(c, key, on = SEED.today, asOf, documentStatus = 'OPEN') {
    const def = policyDef(key);
    if (!def) return null;
    const mine = c && def.level === 'CONTRACT' ? termsOn(c, on).policy[key] : null, own = mine != null;
    const raw = own ? mine : settingRaw(key, on), limit = legalOn(key, on, asOf, undefined, documentStatus), value = withinLegal(raw, limit, settingRaw(key, on)), cut = value !== raw;
    return { value, source: cut ? 'LEGAL' : own ? 'CONTRACT' : 'DEFAULT', contract: c ? c.contract : null, own, raw, ...(cut ? { legal: legalCode(raw, limit) } : {}) };
  }
  // Soát các mức sắp lưu, bắt đầu từ ngày from. Trái mức đang có hiệu lực thì chặn; chỉ trái mức sẽ có sau đó thì cho lưu kèm lời báo.
  function legalCheck(policy, from, to = '9999-12-31') {
    let later = null;
    for (const [key, v] of Object.entries(policy || {})) {
      if (v == null || !policyDef(key)) continue;
      const limit = legalOn(key, from), ok = withinLegal(v, limit, settingRaw(key, from));
      if (ok !== v) return { stop: no('LEGAL_LIMIT_BREACH', { key, legal: legalCode(v, limit), need: ok }) };
      const next = approvedLimits(key).filter(l => hasLimit(l) && legalStart(l) > from && legalStart(l) <= to).sort((a, b) => legalStart(a) < legalStart(b) ? -1 : 1)
        .find(l => withinLegal(v, legalOn(key, legalStart(l)), settingRaw(key, legalStart(l))) !== v);
      if (next && !later) later = { key, legal: next.code, from: legalStart(next), need: withinLegal(v, legalOn(key, legalStart(next)), settingRaw(key, legalStart(next))) };
    }
    return { stop: null, notice: later ? { legalNotice: later } : {} };
  }
  // Mức làm của một bước với một hợp đồng: REQUIRED bắt buộc, ON_DEMAND khi cần, OFF không dùng. Bước khóa luôn bắt buộc.
  const stepDef = key => SEED.flowSteps.find(s => s.key === key);
  const stepOf = (c, key, on = SEED.today) => { const s = stepDef(key); return s.locked ? 'REQUIRED' : (c && termsOn(c, on).steps[key]) || s.def; };
  const stepFor = (supplier, kind, key, on = SEED.today) => stepOf(termOn(supplier, on, kind) || (kind === 'STORE' ? latestContract(supplier, on) : null), key, on);
  const policyValue = (supplier, kind, key, on = SEED.today) => policyOf(termOn(supplier, on, kind), key, on).value;
  function validPolicyValue(def, value) {
    if (value == null) return true;
    if (def.type === 'enum') return Object.keys(def.options).includes(value);
    if (def.type === 'list') return Array.isArray(value) && new Set(value).size === value.length && value.every(v => def.options[v]) && def.required.every(k => value.includes(k));
    if (typeof value !== 'number' || Number.isNaN(value)) return false;
    if (def.type === 'int' && !Number.isInteger(value)) return false;
    return value >= def.min && value <= def.max;
  }
  // Cài đặt được ghi trong hợp đồng loại này không
  const policyFits = (def, kind) => !!def && def.level === 'CONTRACT' && (def.kind === 'BOTH' || def.kind === kind);
  const badPolicy = (policy, kind) => Object.entries(policy).some(([k, v]) => !policyFits(policyDef(k), kind) || !validPolicyValue(policyDef(k), v));
  function setPolicy({ contract, key, value, role }) {
    if (deny('contract.policy', { role })) return no('ROLE_NOT_ALLOWED');
    const c = SEED.contracts.find(x => x.contract === contract);
    if (!c) return no('CONTRACT_MISSING');
    if (c.status !== 'DRAFT') return no('CONTRACT_LOCKED');
    const def = policyDef(key);
    if (def?.level === 'WAREHOUSE') return no('SETTING_WAREHOUSE_ONLY');
    if (!policyFits(def, c.kind)) return no('POLICY_KEY_INVALID');
    if (!validPolicyValue(def, value)) return no('POLICY_VALUE_INVALID');
    const law = legalCheck({ [key]: value }, c.from, c.to);
    if (law.stop) return law.stop;
    return yes('OK', { key, value: value == null ? settingOn(key) : value, source: value == null ? 'DEFAULT' : 'CONTRACT', ...law.notice });
  }

  const activeContracts = on => SEED.contracts.filter(c => termOn(c.supplier, on, c.kind) === c);
  // CT-03: giá mua và hạn dùng tối thiểu của một mã hàng vào một ngày, tính cả phụ lục đã bắt đầu
  const itemsOn = (c, on) => termsOn(c, on).items;
  function contractItem({ supplier, sku, on = SEED.today, kind = 'BUY' }) {
    const c = termOn(supplier, on, kind);
    if (!c) return no('CONTRACT_MISSING');
    const x = itemsOn(c, on)[sku];
    return x ? yes('OK', { contract: c.contract, ...x }) : no('ITEM_NOT_IN_CONTRACT', { contract: c.contract });
  }
  // IN-02: hết hợp đồng thì không tạo phiếu, xét theo ngày dự kiến giao
  const supplierContract = ({ supplier, on = SEED.today, kind = 'BUY' }) => { const c = termOn(supplier, on, kind); return c ? yes('OK', { contract: c.contract }) : no('CONTRACT_MISSING'); };
  // IN-02: còn lại = số đặt - (số đã nhận ở phiếu đã chốt + số dự kiến trên phiếu còn sống + số đã đóng thiếu)
  function asnLine({ po, sku, uom, qty, on, acceptedBase, openAsnBase, closedShortBase }) {
    const p = SEED.purchaseOrders.find(x => x.code === po);
    if (!p || p.status !== 'OPEN') return no('PO_NOT_OPEN');
    const l = p.lines.find(x => x.sku === sku);
    if (!l) return no('ITEM_NOT_ON_PO');
    const it = item(sku), f = it?.uoms[uom];
    if (!f) return no('UOM_UNKNOWN');
    if (on) { const ci = contractItem({ supplier: p.supplier, sku, on, kind: 'BUY' }); if (!ci.ok) return ci; }
    if (!Number.isInteger(qty) || qty <= 0) return no('QTY_NOT_INTEGER');
    const used = (acceptedBase != null || openAsnBase != null ? (acceptedBase || 0) + (openAsnBase || 0) : l.onAsnBase) + (closedShortBase ?? l.closedShortBase ?? 0);
    const base = qty * f, left = Math.max(0, l.orderedBase - used);
    return base > left ? no('ASN_QTY_EXCEEDS_PO', { base, left }) : yes('OK', { base });
  }
  // IN-02: hàng gửi không có PO, chỉ cần mã hàng nằm trong hợp đồng gửi kho
  function storeLine({ supplier, sku, uom, qty, on = SEED.today }) {
    const c = contractItem({ supplier, sku, on, kind: 'STORE' });
    if (!c.ok) return c;
    const f = item(sku)?.uoms[uom];
    if (!f) return no('UOM_UNKNOWN');
    return Number.isInteger(qty) && qty > 0 ? yes('OK', { base: qty * f, contract: c.contract }) : no('QTY_NOT_INTEGER');
  }
  // IN-02: nạp PO từ file Excel của Mua hàng. Dòng 1 là tiêu đề nên dữ liệu bắt đầu từ dòng 2. Có một dòng sai thì không nạp cả file.
  // Đơn giá để trống thì lấy giá hợp đồng vào ngày đặt; số 0 vẫn là giá sai.
  function importPo({ rows }) {
    const errors = [], filled = [], seen = new Set();
    rows.forEach((x, k) => {
      const it = item(x.sku), f = it?.uoms[x.uom], used = SEED.purchaseOrders.find(p => p.code === x.po && p.lines.some(l => l.onAsnBase > 0)) || SEED.asns.some(a => a.po === x.po && !['CANCELLED', 'REJECTED'].includes(a.status)), key = x.po + '|' + x.sku;
      const diffSup = rows.some(y => y.po === x.po && y.supplier !== x.supplier);
      const c = contractItem({ ...x, on: x.orderedOn }), badDate = !x.orderedOn || x.orderedOn > SEED.today || rows.some(y => y.po === x.po && y.orderedOn !== x.orderedOn), blank = x.price == null || x.price === '', wrong = c.ok && f && !blank && x.price !== c.price * f;
      const code = used ? 'PO_IN_USE' : !SEED.suppliers.some(s => s.code === x.supplier) ? 'SUPPLIER_UNKNOWN' : diffSup ? 'PO_SUPPLIER_MISMATCH' : !it ? 'ITEM_UNKNOWN' : !f ? 'UOM_UNKNOWN'
        : !Number.isInteger(x.qty) || x.qty <= 0 ? 'QTY_NOT_INTEGER' : badDate ? 'ORDER_DATE_INVALID' : !c.ok ? c.code : wrong ? 'PRICE_DIFFERS_FROM_CONTRACT' : seen.has(key) ? 'ROW_DUPLICATED' : null;
      if (!code && blank) filled.push({ row: k + 2, price: c.price * f });
      seen.add(key); if (code) errors.push({ row: k + 2, code, ...(code === 'PRICE_DIFFERS_FROM_CONTRACT' ? { contractPrice: c.price * f } : {}) });
    });
    return errors.length ? no('IMPORT_HAS_ERRORS', { errors }) : yes('OK', { orders: new Set(rows.map(x => x.po)).size, lines: rows.length, ...(filled.length ? { filled } : {}) });
  }
  // IN-03
  // Mọi phút trong khung giờ phải có ít nhất một người đủ thẩm quyền trực
  const covered = (start, end, duty) => { let t = mins(start); [...duty].sort((a, b) => mins(a.start) - mins(b.start)).forEach(d => { if (mins(d.start) <= t) t = Math.max(t, mins(d.end)); }); return t >= mins(end); };
  function setDuty({ duty, role, managerPresent = false }) {
    const stop = deny('duty.edit', { role, managerPresent });
    if (stop) return no(stop);
    if (duty.some(d => !hasAuthority(d.user))) return no('DUTY_NOT_AUTHORIZED');
    const gap = SEED.asns.find(a => a.dock && a.code.startsWith('ASN-270112') && !covered(a.start, a.end, duty));
    return gap ? no('DUTY_GAP', { by: gap.code }) : yes('OK');
  }
  function dock({ dock, start, end, temp, asn, trip, duty = SEED.duty }) {
    const d = SEED.docks.find(x => x.code === dock);
    if (!d || !d.active) return no('DOCK_NOT_AVAILABLE');
    if (mins(start) >= mins(end)) return no('SLOT_INVALID');
    // Nhiệt độ được suy ra từ dòng hàng trên phiếu, không tin tham số do client tự gửi
    const doc = asn && SEED.asns.find(a => a.code === asn), needCool = doc?.lines.some(l => item(l.sku).temp === 'COOL');
    if ((needCool || temp === 'COOL') && d.temp !== 'COOL') return no('DOCK_TEMP_MISMATCH');
    // Hai phiếu cùng chuyến xe phải dùng đúng cùng một cửa và cùng khung giờ
    if (trip) {
      const sameTrip = SEED.asns.find(a => a.code !== asn && a.trip === trip && a.dock);
      if (sameTrip && (sameTrip.dock !== dock || sameTrip.start !== start || sameTrip.end !== end)) return no('TRIP_SLOT_MISMATCH', { by: sameTrip.code });
    }
    // Một chuyến xe chở nhiều phiếu (nội bộ + gửi, hoặc nhiều PO) dùng chung một cửa và khung giờ
    const hit = SEED.asns.find(a => a.code !== asn && (!trip || a.trip !== trip) && a.code.startsWith('ASN-270112') && a.dock === dock && mins(a.start) < mins(end) && mins(start) < mins(a.end));
    if (hit) return no('DOCK_SLOT_TAKEN', { by: hit.code });
    return covered(start, end, duty) ? yes('OK') : no('NO_AUTHORITY_ON_DUTY');
  }
  function checkIn({ slotStart, arrivedAt, slotDate, supplier, kind = 'BUY', on, asn, exception }) {
    // Xét lại hợp đồng vào ngày xe đến, vì hợp đồng có thể hết hạn hoặc bỏ mã hàng sau khi tạo phiếu
    const arrOn = on || (/^\d{4}-\d\d-\d\d/.test(arrivedAt || '') ? arrivedAt.slice(0, 10) : SEED.today);
    if (supplier) {
      const c = termOn(supplier, arrOn, kind);
      if (!c) return no('CONTRACT_MISSING', { status: 'REJECTED' });
      if (asn) {
        const doc = asnOf(asn);
        const bad = doc && doc.lines.find(l => !itemsOn(c, arrOn)[l.sku]);
        if (bad) return no('ITEM_NOT_IN_CONTRACT', { sku: bad.sku, contract: c.contract, status: 'REJECTED' });
      }
    }
    // Hợp đồng không dùng bước hẹn giờ thì xe đến lúc nào nhận lúc đó
    if (supplier && stepFor(supplier, kind, 'BOOK', arrOn) === 'OFF') return yes('ON_TIME', { late: 0, noSlot: true });
    const maxLate = supplier ? policyValue(supplier, kind, 'lateMinutes', arrOn) : settingOn('lateMinutes', arrOn);
    const bothFull = /^\d{4}-/.test(slotStart || '') && /^\d{4}-/.test(arrivedAt || '');
    const sDate = slotDate || (bothFull ? null : on || arrOn);
    const aDate = slotDate ? (on || arrOn) : sDate;
    const sAt = sDate && !/^\d{4}-/.test(slotStart || '') ? `${sDate}T${slotStart}` : slotStart;
    const aAt = aDate && !/^\d{4}-/.test(arrivedAt || '') ? `${aDate}T${arrivedAt}` : arrivedAt;
    const late = Math.max(0, stamp(aAt) - stamp(sAt));
    if (late > maxLate && exception) {
      const ok = RULES.exceptionCheck({ code: exception, kind: 'LATE', doc: asn, qty: late, on: arrOn });
      return ok.ok ? yes('LATE_ACCEPTED', { late, limit: maxLate, allowed: ok.max, exception }) : ok;
    }
    return late > maxLate ? yes('LATE', { late, limit: maxLate }) : yes('ON_TIME', { late, limit: maxLate });
  }
  // IN-11: đồng kiểm tại cửa giữa nhân viên nhận hàng và người giao (hỗ trợ lô/hạn dùng, nhiệt độ hàng mát và hàng ngoài phiếu)
  const jointLine = (asn, l) => { const it = item(l.sku), f = it.uoms[l.uom], expected = SEED.asns.find(a => a.code === asn).lines.find(x => x.sku === l.sku).expectedBase, delivered = l.delivered * f, damaged = l.damaged * f, expired = (l.expired || 0) * f;
    return { sku: l.sku, good: delivered - damaged - expired, damaged, ...(expired ? { expired } : {}), short: Math.max(0, expected - delivered), over: Math.max(0, delivered - expected) }; };
  function jointCheck({ asn, lines, conditionBy, receiverSigned, delivererSigned, refused, refuseReason, locked, tempC, extraItems = [], on = SEED.today, managerPresent = false }) {
    if (locked) return no('RECORD_LOCKED');
    const conditionOk = id => SEED.users.some(u => u.id === id) && !deny('joint.condition', { user: id, managerPresent, on });
    // Người giao không ký: không nhận gì cả, toàn bộ hàng theo xe về
    if (refused) return refuseReason && refuseReason.trim() ? yes('DELIVERY_REJECTED', { status: 'REJECTED' }) : no('REASON_REQUIRED');
    const doc = SEED.asns.find(a => a.code === asn);
    if (!doc) return no('ASN_NOT_FOUND');
    if (lines.some(l => !doc.lines.some(x => x.sku === l.sku))) return no('ITEM_NOT_ON_ASN');
    if (lines.some(l => !item(l.sku)?.uoms[l.uom])) return no('UOM_UNKNOWN');
    if (doc.lines.some(x => !lines.some(l => l.sku === x.sku))) return no('LINE_NOT_COUNTED');
    // Mỗi dòng đồng kiểm phải định danh đúng mã hàng + lô + hạn dùng; không cho hai dòng giống hệt nhau
    if (lines.some(l => item(l.sku)?.lot && !l.lot)) return no('LOT_REQUIRED');
    if (lines.some(l => item(l.sku)?.expiry && !l.expiry)) return no('EXPIRY_REQUIRED');
    const lineKeys = lines.map(l => `${l.sku}|${l.lot || ''}|${l.expiry || ''}`);
    if (new Set(lineKeys).size !== lineKeys.length) return no('JOINT_DUPLICATE_LINE');
    // Được ghi 0 khi mã hàng đó không được giao
    if (lines.some(l => ![l.delivered, l.damaged, l.expired || 0].every(n => Number.isInteger(n) && n >= 0))) return no('COUNT_INVALID');
    if (lines.some(l => l.damaged + (l.expired || 0) > l.delivered)) return no('DAMAGED_EXCEEDS_DELIVERED');
    if (lines.some(l => l.damaged > 0 && (l.photos || 0) < 1)) return no('PHOTO_REQUIRED');
    // Kiểm hàng ngoài phiếu phải có mô tả, số lượng nguyên > 0 và ảnh để trả lại theo xe rõ ràng
    if (extraItems.some(e => !e.desc?.trim() || !Number.isInteger(e.qty) || e.qty <= 0 || (e.photos || 0) < 1)) return no('EXTRA_ITEM_INVALID');
    // Hàng mát bắt buộc đo nhiệt độ ngay tại cửa
    const coolItem = doc.lines.map(l => item(l.sku)).find(it => it.temp === 'COOL');
    if (coolItem && (typeof tempC !== 'number' || Number.isNaN(tempC))) return no('QC_TEMP_REQUIRED');
    const tempOut = coolItem && (tempC < coolItem.tempMin || tempC > coolItem.tempMax);
    if (tempOut && !conditionOk(conditionBy)) return no('CONDITION_NOT_CONFIRMED');
    // Tự phát hiện hàng hết hạn nếu có ghi hạn dùng tại cửa: bắt buộc trả theo xe toàn bộ số còn lại của dòng hết hạn
    const expBad = lines.some(l => l.expiry && daysLeft(l.expiry, on) <= 0 && (l.expired || 0) < (l.delivered - l.damaged));
    if (expBad) return no('EXPIRED_RETURN_REQUIRED');
    // Hàng hỏng / hết hạn / ngoài phiếu trả ngay theo xe nên phải xác nhận trước khi ký
    const needConfirm = lines.some(l => l.damaged > 0 || (l.expired || 0) > 0) || extraItems.length > 0;
    if (needConfirm && !conditionOk(conditionBy)) return no('CONDITION_NOT_CONFIRMED');
    if (!receiverSigned || !delivererSigned) return no('SIGNATURE_MISSING');
    // good là số được nhận vào kho, damaged & expired là số trả theo xe
    const out = lines.map(l => jointLine(asn, l)), diff = out.some(l => l.damaged || l.expired || l.short || l.over) || extraItems.length > 0 || tempOut;
    return yes(diff ? 'JOINT_DIFF' : 'JOINT_MATCH', { lines: out, ...(extraItems.length ? { extraReturned: extraItems.length } : {}), ...(tempOut ? { tempWarning: tempC } : {}), showExpected: showExpected(on) });
  }
  // Kho chọn đếm không thấy số thì màn hình đếm giấu số dự kiến, đếm xong mới hiện phần lệch
  const showExpected = on => settingOn('countView', on) === 'SHOW';
  // CT-03: Pháp lý nhập từng dòng khi hợp đồng còn là bản nháp
  function setContractItem({ contract, sku, price, value, minDays, role }) {
    if (deny('contract.items', { role })) return no('ROLE_NOT_ALLOWED');
    const c = SEED.contracts.find(c => c.contract === contract);
    if (!c) return no('CONTRACT_MISSING');
    if (c.status !== 'DRAFT') return no('CONTRACT_LOCKED');
    if (!((c.kind === 'STORE' ? value : price) > 0)) return no('PRICE_INVALID');
    const it = item(sku);
    if (!it) return no('ITEM_UNKNOWN');
    if (!it.expiry) return minDays == null ? yes('OK') : no('ITEM_NO_EXPIRY');
    if (minDays == null) return yes('OK', { minDays: it.minDays, source: 'DEFAULT' });
    return Number.isInteger(minDays) && minDays >= 1 ? yes('OK', { minDays, source: 'CONTRACT' }) : no('MIN_DAYS_INVALID');
  }
  // CT-04: mỗi hợp đồng gửi kho tự ghép các loại phí. OTHER là phí riêng, tự đặt tên và đơn vị tính.
  const STORAGE_FEES = ['PALLET_DAY', 'M2_MONTH', 'MONTH_FLAT'];
  function setFee({ contract, fee, rate, name, unit, scope, role }) {
    if (deny('contract.fees', { role })) return no('ROLE_NOT_ALLOWED');
    const c = SEED.contracts.find(c => c.contract === contract);
    if (!c) return no('CONTRACT_MISSING');
    if (c.kind !== 'STORE') return no('CONTRACT_NOT_STORE');
    if (c.status !== 'DRAFT') return no('CONTRACT_LOCKED');
    if (fee === 'OTHER' && !(name?.trim() && unit?.trim())) return no('FEE_NAME_REQUIRED');
    if (!(rate > 0)) return no('FEE_INVALID');
    // Có hơn một cách tính tiền lưu kho thì phải ghi rõ phạm vi, để một pallet không bị thu hai lần
    const by = STORAGE_FEES.includes(fee) && STORAGE_FEES.find(f => f !== fee && c.fees[f]);
    return by && !scope?.trim() ? no('FEE_SCOPE_REQUIRED', { by }) : yes('OK');
  }
  // usage: khối lượng dùng trong kỳ theo từng loại phí. Đọc đơn giá qua termsOn để phụ lục đổi phí có hiệu lực.
  function feePreview({ contract, usage, on = SEED.today }) {
    const raw = SEED.contracts.find(c => c.contract === contract);
    if (!raw) return no('CONTRACT_MISSING');
    if (Object.values(usage || {}).some(v => typeof v !== 'number' || Number.isNaN(v) || v < 0)) return no('FEE_INVALID');
    const c = termsOn(raw, on);
    const rates = { ...c.fees, ...Object.fromEntries((c.otherFees || []).map(f => [f.code, f.rate])) };
    const lines = Object.entries(rates).map(([fee, rate]) => ({ fee, qty: usage[fee] || 0, rate, amount: rate * (usage[fee] || 0) }));
    return yes('OK', { lines, total: lines.reduce((a, l) => a + l.amount, 0) });
  }
  // Tính đơn giá phí cho một loại phí dựa trên chính sách feeRateBasis và postExpiryFeePct
  function feeRateTerm({ supplier, receivedOn, on = SEED.today, feeType }) {
    const recC = termOn(supplier, receivedOn, 'STORE'), actC = termOn(supplier, on, 'STORE');
    const perPallet = ['PALLET_DAY', 'PALLET_IN', 'PALLET_OUT'].includes(feeType);
    const useReceipt = perPallet && recC && policyOf(recC, 'feeRateBasis', receivedOn, on).value === 'RECEIPT_DATE';
    const baseC = useReceipt ? recC : (actC || recC || latestContract(supplier, on, 'STORE'));
    if (!baseC) return no('CONTRACT_MISSING');
    const t = termsOn(baseC, useReceipt ? receivedOn : (actC ? on : activeEnd(baseC, on)));
    const rate = t.fees[feeType] ?? (t.otherFees || []).find(f => f.code === feeType)?.rate;
    if (!(rate > 0)) {
      // Hợp đồng trọn gói: phí nhập, xuất đã gồm trong tiền tháng, trừ khi hợp đồng ghi thu riêng
      const at = useReceipt ? receivedOn : on, flat = t.fees.MONTH_FLAT && ['PALLET_IN', 'PALLET_OUT'].includes(feeType);
      if (flat && policyOf(baseC, 'flatFeeCovers', at).value === 'INCLUDED') return yes('FEE_INCLUDED', { contract: baseC.contract, rate: 0 });
      const mode = policyOf(baseC, 'missingFeeMode', at).value;
      // Hợp đồng ghi rõ không thu những việc không có đơn giá, ví dụ thuê diện tích không thu phí nhập, xuất
      if (mode === 'NO_CHARGE') return yes('FEE_INCLUDED', { contract: baseC.contract, rate: 0, notCharged: true });
      return no('FEE_RATE_MISSING', { contract: baseC.contract, mode });
    }
    const expired = !actC && STORAGE_FEES.includes(feeType);
    const pct = expired ? policyOf(baseC, 'postExpiryFeePct', activeEnd(baseC, on)).value : 100;
    return yes('OK', { contract: baseC.contract, rate: Math.round(rate * pct / 100), basis: useReceipt ? 'RECEIPT_DATE' : actC ? 'ACTIVE_CONTRACT' : 'POST_EXPIRY', pct });
  }
  // Mức đầy của pallet: tổng (số lượng / pallet chuẩn) của mọi dòng hàng, tính theo phần trăm
  const fill = items => items.reduce((a, x) => a + x.base / item(x.sku).uoms.pallet, 0) * 100;
  const weight = items => Math.round(items.reduce((a, x) => a + x.base * item(x.sku).kgBase, 0) * 10) / 10;
  const asnOf = code => SEED.asns.find(a => a.code === code), ownerOf = doc => doc.kind === 'STORE' ? doc.supplier : 'OWN';
  // Máy quét gửi lại: cùng mã và cùng nội dung thì trả kết quả cũ, cùng mã mà khác nội dung thì báo lỗi.
  // Bản ghi chờ trong máy quá thời gian kho còn nhớ mã thì không tự gửi, để không cộng hàng hai lần.
  function replay({ scanId, seenScanIds = [], sameBody = true, scanAgeHours = 0, on, response }) {
    if (!scanId) return null;
    if (scanAgeHours > settingOn('scanDedupHours', on)) return no('SCAN_TOO_OLD', { limit: settingOn('scanDedupHours', on) });
    if (!seenScanIds.includes(scanId)) return null;
    if (!sameBody) return no('SCAN_CONFLICT');
    // Adapter máy chủ truyền response đã lưu; replay phải trả nguyên status/body lần đầu.
    return response || yes('REPLAYED');
  }
  // IN-04, IN-05: một lần xác nhận nhận hàng
  function receive({ asn = 'ASN-270112-001', sku, uom, qty, lot, expiry, damaged, photos = 0, serials, receivedBase = 0, intoLpn, scanId, seenScanIds = [], sameBody = true, scanAgeHours = 0, jointSigned = true, exception, on, role = 'RECEIVER', user, storedResponse }) {
    const stop = deny('receive', { role, user, on });
    if (stop) return no(stop);
    if (!jointSigned) return no('JOINT_CHECK_REQUIRED');
    const again = replay({ scanId, seenScanIds, sameBody, scanAgeHours, on, response: storedResponse });
    if (again) return again;
    const doc = SEED.asns.find(a => a.code === asn);
    if (!doc) return no('ASN_NOT_FOUND');
    const joint = SEED.jointChecks.find(j => j.asn === asn);
    // Phiếu đã ký trước khi hết hợp đồng vẫn dùng điều khoản tại ngày nhận, không dùng ngày quét sau đó.
    const line = doc.lines.find(l => l.sku === sku), it = item(sku), recOn = doc.receivedOn || joint?.signedOn || on || SEED.today;
    if (!line) return no('ITEM_NOT_ON_ASN');
    const f = it.uoms[uom];
    if (!f) return no('UOM_UNKNOWN');
    if (!Number.isInteger(qty) || qty <= 0) return no('QTY_NOT_INTEGER');
    const base = qty * f;
    if (base > it.uoms.pallet) return no('LPN_OVER_CAPACITY', { base });
    const owner = ownerOf(doc), open = intoLpn && SEED.openLpns.find(l => l.code === intoLpn);
    if (open && open.owner !== owner) return no('LPN_OWNER_MISMATCH', { base });
    if (open && open.items.some(x => item(x.sku).temp !== it.temp)) return no('LPN_TEMP_MISMATCH', { base });
    const incompatible = open && itemConflict([...open.items, { sku, base }]);
    if (incompatible) return no('LPN_INCOMPATIBLE', { base, ...incompatible });
    if (it.lot && !lot) return no('LOT_REQUIRED', { base });
    if (it.expiry && !expiry) return no('EXPIRY_REQUIRED', { base });
    // Chặn cứng nếu không tìm được hợp đồng hoặc mã hàng tại ngày nhận (tránh lọt hàng cận hạn)
    const ci = contractItem({ supplier: doc.supplier, sku, on: recOn, kind: doc.kind });
    if (!ci.ok) return ci;
    // Chỉ nhận khi xe đã đến và đang trong quá trình nhận; phiếu Nháp/Chốt/Hủy/Không tiếp nhận không được nhận tiếp
    if (!['ARRIVED', 'RECEIVING'].includes(doc.status)) return no('ASN_NOT_RECEIVABLE', { status: doc.status });
    let left = null; const { minDays, contract } = ci, min = it.expiry ? { minDays, contract } : {};
    if (it.expiry) {
      const known = SEED.lots.find(l => (l.owner || 'OWN') === owner && l.sku === sku && l.lot === lot);
      if (known && known.expiry !== expiry) return no('LOT_EXPIRY_CONFLICT', { base, known: known.expiry });
      left = daysLeft(expiry, recOn);
      if (left <= 0) return no('EXPIRED', { base, left });
    }
    if (it.serial) {
      const s = serials || [];
      const usedSerials = new Set([...SEED.serialsInStock, ...SEED.serialRecords.map(x => x.serial), ...SEED.inventory.flatMap(x => x.serials || [])]);
      if (new Set(s).size !== s.length || s.some(x => usedSerials.has(x))) return no('SERIAL_DUPLICATE', { base });
      if (s.length !== base) return no('SERIAL_COUNT_MISMATCH', { base, scanned: s.length });
    }
    if (damaged) return photos < 1 ? no('PHOTO_REQUIRED', { base }) : yes('DAMAGED', { base, left, lpns: [{ status: 'DAMAGED', base }] });
    const tolPct = policyValue(doc.supplier, doc.kind, 'overTolerancePct', recOn);
    let maxAllowed = Math.floor(line.expectedBase * (1 + tolPct / 100)), used = {};
    // Phiếu ngoại lệ cho nhận thêm đúng số ghi trên phiếu, phần vượt nữa vẫn tạm giữ
    if (exception && receivedBase + base > maxAllowed) {
      const ok = RULES.exceptionCheck({ code: exception, kind: 'OVER', doc: asn, sku, qty: 0, on: recOn });
      if (!ok.ok) return ok;
      maxAllowed += ok.left; used = { exception };
    }
    const fit = Math.max(0, Math.min(base, maxAllowed - receivedBase)), over = base - fit;
    // Tách phần vượt trước rồi mới xét hạn dùng, để hàng vừa cận hạn vừa vượt không lọt qua bước duyệt vượt
    if (left !== null && left < minDays) {
      const lpns = [...(fit ? [{ status: 'HOLD', base: fit }] : []), ...(over ? [{ status: 'HOLD', base: over }] : [])];
      return yes('SHORT_SHELF_LIFE', { base, left, ...min, ...(over ? { overBase: over } : {}), lpns });
    }
    // Bước kiểm chất lượng theo hợp đồng: bắt buộc thì mọi mã đều kiểm, không dùng thì bỏ qua; hàng mát luôn theo danh mục SKU
    const qcLevel = stepFor(doc.supplier, doc.kind, 'QC', recOn), good = qcLevel === 'REQUIRED' || (it.qc && (qcLevel !== 'OFF' || it.temp === 'COOL')) ? 'PENDING_QC' : 'RECEIVED';
    // Chỉ hàng tốt cùng trạng thái mới xếp chung; hàng tạm giữ và hàng hỏng luôn sang LPN riêng
    const join = open && open.status === good && fit > 0, full = join ? Math.round(fill([...open.items, { sku, base: fit }]) * 10) / 10 : null;
    if (join && full > 100) return no('LPN_OVER_CAPACITY', { base, fill: full });
    const put = b => ({ status: good, base: b, ...(join ? { add: true } : {}) }), fillObj = join ? { fill: full } : {};
    if (over > 0) return yes('OVER_RECEIPT', { base, left, ...min, ...fillObj, tolerance: tolPct, lpns: [...(fit ? [put(fit)] : []), { status: 'HOLD', base: over }] });
    return yes('OK', { base, left, ...min, ...fillObj, ...used, lpns: [put(base)] });
  }
  // signed: số đạt trong biên bản (không gồm hàng trả theo xe); scanned: số đã quét. Cùng một mã hàng, theo đơn vị gốc
  const finish = ({ openLpns, signed = 0, scanned = 0, diffRecorded, lines }) => {
    if (openLpns > 0) return no('LPN_STILL_OPEN');
    // Nếu có chi tiết từng dòng thì phải khớp từng dòng, không để lệch hai dòng tự triệt tiêu
    const badLine = (lines || []).find(l => l.signed !== l.scanned);
    if (badLine && !diffRecorded) return no('COUNT_DIFFERS_FROM_RECORD', { sku: badLine.sku, diff: badLine.scanned - badLine.signed });
    if (!lines && signed !== scanned && !diffRecorded) return no('COUNT_DIFFERS_FROM_RECORD', { diff: scanned - signed });
    return yes('OK', { status: 'RECEIVED' });
  };
  // IN-06
  // Trần 20 thùng là mức của kho: tỉ lệ ghi trong hợp đồng thì lấy đủ theo tỉ lệ, và luôn đủ mức tối thiểu của luật (floor)
  const sampleSize = (cases, pct = 5, { capped = true, floor = 0 } = {}) => { const by = p => Math.ceil(cases * p / 100), n = Math.max(2, by(pct)); return Math.min(cases, Math.max(capped ? Math.min(n, 20) : n, by(floor))); };
  function qc({ sku, cases, sampled, failed, tempC, supplier, kind = 'BUY', receivedOn, on = SEED.today, role = 'QC', user }) {
    const stop = deny('qc.record', { role, user, on });
    if (stop) return no(stop);
    const it = item(sku);
    if (!it) return no('ITEM_UNKNOWN');
    if (!Number.isInteger(cases) || cases <= 0 || !Number.isInteger(sampled) || sampled < 0 || !Number.isInteger(failed) || failed < 0 || failed > sampled) return no('QTY_NOT_INTEGER');
    if (sampled > cases) return no('QC_SAMPLE_EXCEEDS', { sampled, cases });
    // LPN giữ nguyên mốc ngày nhận; cài đặt/phụ lục sau ngày đó không làm đổi cỡ mẫu của hàng cũ.
    const policyOn = receivedOn || on;
    const p = policyOf(supplier ? termOn(supplier, policyOn, kind) : null, 'qcSamplePct', policyOn, on);
    const need = sampleSize(cases, p.value, { capped: !p.own, floor: legalOn('qcSamplePct', policyOn, on)?.min || 0 });
    if (sampled < need) return no('QC_SAMPLE_INSUFFICIENT', { need });
    if (it.temp === 'COOL') {
      if (typeof tempC !== 'number' || Number.isNaN(tempC)) return no('QC_TEMP_REQUIRED');
      if (tempC < it.tempMin || tempC > it.tempMax) return yes('QC_TEMP_OUT_OF_RANGE', { status: 'HOLD', need });
    }
    return failed > 0 ? yes('QC_FAIL', { status: 'HOLD', need }) : yes('QC_PASS', { status: 'RECEIVED', need });
  }
  // IN-07
  const DECISIONS = {
    SHORT: ['KEEP_PO_OPEN', 'CLOSE_SHORT'], DAMAGED: ['RETURN_SUPPLIER'], OVER_RECEIPT: ['ACCEPT', 'RETURN_SUPPLIER'],
    QC_FAIL: ['RETURN_SUPPLIER', 'RECHECK'], EXPIRED: ['RETURN_SUPPLIER']
  };
  // Hỏng, thiếu hoặc không đạt kiểm phát hiện sau khi ký biên bản thì phải kết luận nguyên nhân.
  // Lỗi do kho: hàng gửi thì bồi thường cho chủ hàng, hàng nội bộ thì công ty ghi hao hụt.
  const needCause = i => i.foundAt === 'AFTER_SIGN' && ['DAMAGED', 'SHORT', 'QC_FAIL'].includes(i.type);
  const isStore = asn => asnOf(asn).kind === 'STORE';
  const options = ({ type, cause, asn = 'ASN-270112-001' }) => cause === 'WAREHOUSE' && ['DAMAGED', 'SHORT', 'QC_FAIL'].includes(type) ? [isStore(asn) ? 'COMPENSATE' : 'WRITE_OFF'] : type === 'SHORT' && isStore(asn) ? ['RECORD_ACTUAL'] : DECISIONS[type] || [];
  const order = po => SEED.purchaseOrders.find(p => p.code === po);
  // Giá chốt theo hợp đồng còn hiệu lực vào ngày đặt mua, không đổi theo ngày giao
  const price = (po, sku) => contractItem({ supplier: order(po).supplier, sku, on: order(po).orderedOn }).price;
  // CT-01: trạng thái tính từ ngày, không lưu riêng. Ngưỡng nhắc gia hạn lấy từ chính sách hợp đồng (mặc định 60 ngày).
  function contractState({ contract, on = SEED.today }) {
    const c = SEED.contracts.find(x => x.contract === contract);
    if (!c) return no('CONTRACT_MISSING');
    if (c.status === 'DRAFT') return yes('CONTRACT_DRAFT');
    if (c.status === 'TERMINATED' && on > (c.terminatedOn || c.to)) return yes('CONTRACT_TERMINATED', { terminatedOn: c.terminatedOn || c.to });
    if (on < c.from) return yes('CONTRACT_SCHEDULED');
    const left = daysLeft(activeEnd(c, on), on), remind = policyOf(c, 'renewRemindDays', on).value;
    return left < 0 ? yes('CONTRACT_EXPIRED', { left }) : left <= remind ? yes('CONTRACT_EXPIRING', { left, remind }) : yes('CONTRACT_ACTIVE', { left, remind });
  }
  // Chấm dứt sớm hợp đồng: bắt buộc file thanh lý đã ký và vai trò Pháp lý
  function terminateContract({ contract, endOn, file, reason, role, createdBy, approvedBy, managerPresent = false, on = SEED.today }) {
    if (deny('contract.activate', { role })) return no('ROLE_NOT_ALLOWED');
    const c = SEED.contracts.find(x => x.contract === contract);
    if (!c || c.status !== 'SIGNED') return no('CONTRACT_NOT_ACTIVE');
    if (!file) return no('CONTRACT_FILE_REQUIRED');
    if (!reason?.trim()) return no('REASON_REQUIRED');
    if (!endOn || endOn < c.from || endOn > activeEnd(c)) return no('ANNEX_OUT_OF_TERM');
    const backdated = endOn < on;
    if (backdated) {
      if (policyOf(c, 'allowBackdatedTermination', on).value === 'DENIED') return no('TERMINATION_BACKDATED');
      if (!createdBy || !validSecondApprover(approvedBy, createdBy, null, managerPresent, 'contract.second')) return no('ANNEX_SECOND_APPROVAL_REQUIRED');
    }
    return yes('OK', { status: 'TERMINATED', terminatedOn: endOn, ...(backdated ? { backdated: true, adjustmentOnly: true } : {}) });
  }
  // Số tiền theo một bản điều khoản. Miễn trừ và trần áp cho tổng số hỏng, nên lấy tổng mới trừ phần đã tính lần trước.
  // Cách riêng (CUSTOM) chia bậc theo số lượng: mỗi bậc đền một tỉ lệ của giá trị khai báo, bậc cuối không giới hạn.
  function compAmount({ term, sku, base, docBase = 0, prior = 0 }) {
    const value = term.items[sku]?.value, free = Math.floor(docBase * (term.freePercent || 0) / 100);
    if (term.method === 'FIXED' ? !term.fixed?.[sku] : !value) return no('TERM_MISSING_ITEM', { contract: term.contract });
    const unit = term.method === 'FIXED' ? term.fixed[sku] : value * (term.method === 'PERCENT' ? term.rate : 100) / 100;
    const raw = n => { if (term.method !== 'CUSTOM') return n * unit; let sum = 0, from = 0; for (const t of term.tiers) { const q = Math.max(0, Math.min(n, t.upTo ?? Infinity) - from); sum += q * value * t.pct / 100; from = t.upTo ?? Infinity; } return sum; };
    const net = n => raw(Math.max(0, n - free)), total = n => Math.min(Math.round(net(n)), term.cap ?? Infinity);
    return yes('OK', { free, unit, amount: total(prior + base) - total(prior), capped: term.cap != null && net(prior + base) > term.cap });
  }
  // Chỉ cho hàng gửi. on là ngày nhận hàng, incidentOn là ngày xảy ra sự cố. Hợp đồng ghi bồi thường theo ngày nào thì lấy điều khoản của ngày đó.
  // docBase: số lượng trên phiếu của mã hàng; prior: số đã bồi thường trước đó của cùng mã hàng, cùng phiếu
  function compensation({ supplier, sku, base, docBase = 0, on = SEED.today, incidentOn = SEED.today, prior = 0, agreed, agreedFile }) {
    const received = termOn(supplier, on, 'STORE');
    if (!received) return no('TERM_NOT_FOUND');
    // Sự cố xảy ra sau khi hết hợp đồng thì vẫn dùng bản điều khoản cuối cùng
    const byIncident = policyOf(received, 'compTermDate', on, incidentOn).value === 'INCIDENT_DATE' && incidentOn > on;
    const raw = byIncident ? termOn(supplier, incidentOn, 'STORE') || received : received, termDate = byIncident ? incidentOn : on;
    const c = termsOn(raw, termDate), own = policyOf(raw, 'damagedOwnership', termDate, incidentOn).value;
    if (c.method === 'MANUAL') return agreed > 0 && agreedFile ? yes('OK', { contract: c.contract, amount: agreed, damagedOwnership: own }) : no('AGREEMENT_REQUIRED', { contract: c.contract });
    const r = compAmount({ term: c, sku, base, docBase, prior });
    return r.ok ? { ...r, contract: c.contract, termDate, damagedOwnership: own } : r;
  }
  // CT-02: thử tính trên bản nháp trước khi kích hoạt
  function compPreview({ contract, sku, base, docBase, ...term }) {
    const merged = { ...SEED.contracts.find(c => c.contract === contract), ...term };
    return validTerm(merged) ? compAmount({ term: merged, sku, base, docBase }) : no('TERM_INVALID');
  }
  // Ngưỡng duyệt lần hai xét theo từng sự cố. incidentAmount là tiền đã lập cho cùng sự cố, để không chia nhỏ mà tránh bước duyệt.
  function needSecond({ supplier, amount, incidentAmount = 0, on, user, receivedBy, secondApprover, managerPresent }) {
    const threshold = policyValue(supplier, 'STORE', 'compApprovalAmount', on), total = amount + incidentAmount;
    if (!(threshold > 0 && total > threshold) || validSecondApprover(secondApprover, user, receivedBy, managerPresent)) return null;
    return no(secondApprover ? 'SECOND_APPROVER_INVALID' : 'SECOND_APPROVAL_REQUIRED', { amount: total, threshold });
  }
  // CT-02
  function validTerm({ method, rate, fixed, tiers, customName, freePercent = 0, cap = null }) {
    const amounts = Object.values(fixed || {});
    const tiersOk = () => !!customName?.trim() && Array.isArray(tiers) && tiers.length > 0 && tiers.every((t, k) => t.pct > 0 && (k === tiers.length - 1 ? t.upTo == null : Number.isInteger(t.upTo) && t.upTo > (tiers[k - 1]?.upTo || 0)));
    const good = { PERCENT: () => rate > 0, FIXED: () => amounts.length > 0 && amounts.every(v => v > 0), MANUAL: () => true, CUSTOM: tiersOk }[method];
    return !!good && good() && freePercent >= 0 && freePercent < 100 && (cap === null || cap > 0);
  }
  // Dùng chung cho hợp đồng mới và phụ lục: kiểm SKU, giá, hạn dùng tối thiểu, đơn giá và phạm vi tính phí
  function validateItems(items, kind) {
    for (const [sku, x] of Object.entries(items || {})) {
      const it = item(sku);
      if (!it) return 'ITEM_UNKNOWN';
      if (!((kind === 'STORE' ? x.value : x.price) > 0)) return 'PRICE_INVALID';
      if (x.minDays != null && !it.expiry) return 'ITEM_NO_EXPIRY';
      if (x.minDays != null && (!Number.isInteger(x.minDays) || x.minDays < 1)) return 'MIN_DAYS_INVALID';
    }
    return null;
  }
  function validateFeeRules(fees, feeScope, rentedM2) {
    if (Object.values(fees || {}).some(v => !(v > 0))) return 'FEE_INVALID';
    if (STORAGE_FEES.filter(f => (fees || {})[f]).length > 1 && !feeScope?.trim()) return 'FEE_SCOPE_REQUIRED';
    // Tính theo m² thì hợp đồng phải ghi diện tích thuê, nếu không cuối kỳ không tính được tiền
    if ((fees || {}).M2_MONTH && !(rentedM2 > 0)) return 'FEE_AREA_REQUIRED';
    return null;
  }
  function activateContract({ supplier, kind, from, to, file, items, fees = {}, policy = {}, role, ...term }) {
    if (deny('contract.activate', { role })) return no('ROLE_NOT_ALLOWED');
    if (!file) return no('CONTRACT_FILE_REQUIRED');
    if (!SEED.suppliers.some(s => s.code === supplier)) return no('SUPPLIER_UNKNOWN');
    if (!items || !Object.keys(items).length) return no('CONTRACT_NO_ITEMS');
    const badItem = validateItems(items, kind);
    if (badItem) return no(badItem);
    if (kind === 'STORE') {
      if (!Object.values(fees).some(v => v > 0)) return no('CONTRACT_NO_FEES');
      const badFee = validateFeeRules(fees, term.feeScope, term.rentedM2);
      if (badFee) return no(badFee);
      const lack = term.method === 'FIXED' && Object.keys(items).find(k => !(term.fixed[k] > 0));
      if (lack) return no('TERM_MISSING_ITEM', { sku: lack });
      if (!validTerm(term)) return no('TERM_INVALID');
    }
    if (badPolicy(policy, kind)) return no('POLICY_VALUE_INVALID');
    if (!(from <= to)) return no('TERM_INVALID');
    const law = legalCheck(policy, from, to);
    if (law.stop) return law.stop;
    const hit = SEED.contracts.find(c => c.supplier === supplier && c.kind === kind && (c.status === 'SIGNED' || c.status === 'TERMINATED') && c.from <= to && from <= activeEnd(c));
    return hit ? no('TERM_OVERLAP', { by: hit.contract }) : yes('OK', law.notice);
  }
  // Phụ lục chỉ ghi phần thay đổi; hỗ trợ gia hạn (extendTo) và nhập trễ theo chính sách allowBackdatedAnnex (cần người thứ hai duyệt).
  function addAnnex({ contract, from, extendTo, file, role, createdBy, approvedBy, managerPresent = false, on = SEED.today, items = {}, fees = {}, policy = {}, ...term }) {
    if (deny('contract.activate', { role })) return no('ROLE_NOT_ALLOWED');
    const c = SEED.contracts.find(x => x.contract === contract);
    if (!c) return no('CONTRACT_MISSING');
    if (!file) return no('CONTRACT_FILE_REQUIRED');
    if (c.status !== 'SIGNED' || from < c.from || from > activeEnd(c)) return no('ANNEX_OUT_OF_TERM');
    if ((c.annexes || []).some(a => a.from === from)) return no('ANNEX_OVERLAP');
    if (extendTo) {
      if (extendTo <= activeEnd(c)) return no('TERM_INVALID');
      const hit = SEED.contracts.find(x => x.contract !== c.contract && x.supplier === c.supplier && x.kind === c.kind && (x.status === 'SIGNED' || x.status === 'TERMINATED') && x.from <= extendTo && c.from <= activeEnd(x));
      if (hit) return no('TERM_OVERLAP', { by: hit.contract });
    }
    const backdated = from <= on;
    if (backdated) {
      const mode = policyOf(c, 'allowBackdatedAnnex', on).value;
      if (mode === 'DENIED') return no('ANNEX_BACKDATED');
      if (!createdBy || !validSecondApprover(approvedBy, createdBy, null, managerPresent, 'contract.second')) return no('ANNEX_SECOND_APPROVAL_REQUIRED');
    }
    const merged = termsOn({ ...c, annexes: [...(c.annexes || []), { from, items, fees, policy, ...term }] }, from);
    const badItem = validateItems(merged.items, c.kind);
    if (badItem) return no(badItem);
    if (c.kind === 'STORE') {
      if (Object.values(fees).some(v => v !== null && !(v > 0))) return no('FEE_INVALID');
      if (!Object.values(merged.fees).some(v => v > 0)) return no('CONTRACT_NO_FEES');
      const badFee = validateFeeRules(merged.fees, merged.feeScope, merged.rentedM2);
      if (badFee) return no(badFee);
      const lack = merged.method === 'FIXED' && Object.keys(merged.items).find(k => !(merged.fixed[k] > 0));
      if (lack) return no('TERM_MISSING_ITEM', { sku: lack });
      if (!validTerm(merged)) return no('TERM_INVALID');
    }
    if (badPolicy(policy, c.kind)) return no('POLICY_VALUE_INVALID');
    const law = legalCheck(policy, from, extendTo || activeEnd(c));
    if (law.stop) return law.stop;
    return yes('OK', { ...law.notice, oldEndsOn: new Date((day(from) - 1) * 864e5).toISOString().slice(0, 10), ...(extendTo ? { extendedTo: extendTo } : {}), ...(backdated ? { backdated: true, adjustmentOnly: true, openDocsNeedReapproval: true } : {}) });
  }
  // Hàng gửi là của đối tác: hợp đồng ghi có phải chờ đồng ý không, và đồng ý bằng cách nào
  function ownerConsent({ supplier, on, consent, consentVia }) {
    if (policyValue(supplier, 'STORE', 'ownerConsentMode', on) === 'NOTIFY_ONLY') return null;
    if (!consent) return 'OWNER_CONSENT_REQUIRED';
    return consentVia !== 'DOC' && policyValue(supplier, 'STORE', 'consentChannel', on) === 'SIGNED_DOC' ? 'OWNER_CONSENT_NOT_SIGNED' : null;
  }
  function decide({ asn = 'ASN-270112-001', type, sku, base, docBase, on, prior = 0, foundAt, cause, photos = 0, decision, reason, role, user, receivedBy, secondApprover, agreed, agreedFile, consent, consentVia = 'EMAIL', incidentOn, incidentAmount, managerPresent = false }) {
    const doc = asnOf(asn), stop = deny(cause === 'WAREHOUSE' ? 'damage.warehouse' : 'discrepancy.decide', { role, managerPresent });
    if (stop) return no(stop);
    if (type === 'SHORT_SHELF_LIFE') return no('SHORT_DATED_FLOW');
    if (type === 'DAMAGED' && foundAt === 'JOINT_CHECK') return no('RETURNED_WITH_TRUCK');
    if (user === receivedBy) return no('SOD_VIOLATION');
    if (needCause({ type, foundAt }) && !cause) return no('CAUSE_REQUIRED');
    if (!options({ type, cause, asn }).includes(decision)) return no('DECISION_INVALID');
    if (!reason || !reason.trim()) return no('REASON_REQUIRED');
    if (needCause({ type, foundAt }) && cause !== 'WAREHOUSE' && photos < 1) return no('EVIDENCE_REQUIRED');
    if (decision === 'COMPENSATE') {
      if (!Number.isInteger(base) || base <= 0) return no('QTY_NOT_INTEGER');
      const effOn = on || doc.receivedOn || SEED.today;
      const c = compensation({ supplier: doc.supplier, sku, base, docBase, on: effOn, incidentOn, prior, agreed, agreedFile });
      if (!c.ok) return c;
      const second = needSecond({ supplier: doc.supplier, amount: c.amount, incidentAmount, on: effOn, user, receivedBy, secondApprover, managerPresent });
      if (second) return second;
      return yes('OK', { compensation: c.amount, contract: c.contract, damagedOwnership: c.damagedOwnership });
    }
    if (decision === 'WRITE_OFF') {
      if (!Number.isInteger(base) || base <= 0) return no('QTY_NOT_INTEGER');
      return yes('OK', { loss: base * price(doc.po, sku) });
    }
    if (decision === 'ACCEPT' && doc.kind === 'STORE') {
      const lack = ownerConsent({ supplier: doc.supplier, on: on || doc.receivedOn || SEED.today, consent, consentVia });
      if (lack) return no(lack);
    }
    // Hàng bắt buộc kiểm được nhận đặc cách vẫn phải qua bước kiểm
    if (decision === 'RECHECK') return yes('OK', { status: 'PENDING_QC' });
    return yes('OK', decision === 'ACCEPT' ? { status: item(sku).qc ? 'PENDING_QC' : 'RECEIVED' } : {});
  }
  // Theo dõi quyền phản đối của chủ hàng với kết luận lỗi của kho (mặc định 3 ngày làm việc)
  function disputeState({ supplier, concludedOn, on = SEED.today, disputed }) {
    if (disputed) return yes('DISPUTE_OPEN');
    const c = termOn(supplier, concludedOn, 'STORE') || latestContract(supplier, concludedOn, 'STORE');
    const limit = policyOf(c, 'disputeDays', concludedOn, on).value;
    const passed = workDays(concludedOn, on, policyOf(c, 'workWeek', concludedOn).value);
    return passed > limit ? yes('DISPUTE_CLOSED', { passed, limit }) : yes('DISPUTE_WINDOW_OPEN', { passed, limit });
  }
  // IN-12: hàng còn hạn ngắn hơn mức trong hợp đồng. extend = đổi ngày xuất chót cho hàng đã nhận.
  function decideShortDated({ asn, consent, consentVia = 'EMAIL', decision, sku, expiry, reasonCode, note, lastShipOn, role, user, receivedBy, extend, recalled = false, on = SEED.today, managerPresent = false }) {
    const stop = deny('shortDated.decide', { role, managerPresent });
    if (stop) return no(stop);
    if (user === receivedBy) return no('SOD_VIOLATION');
    if (!['ACCEPT', 'RETURN_SUPPLIER'].includes(decision)) return no('DECISION_INVALID');
    if (!note || !note.trim()) return no('REASON_REQUIRED');
    // Luôn cho trả bên giao dù hàng đã hết hạn trong lúc chờ duyệt, để phiếu không bị kẹt
    if (decision === 'RETURN_SUPPLIER') return yes('OK', { status: 'HOLD' });
    if (daysLeft(expiry, on) <= 0) return no('EXPIRED');
    // Hợp đồng ghi luôn trả lại thì không được duyệt nhận. Lô đã nhận từ trước vẫn đổi được ngày xuất chót.
    const own = asnOf(asn), at = own.receivedOn || on;
    if (!extend && policyValue(own.supplier, own.kind, 'shortDatedMode', at) === 'REJECT') return no('SHORT_DATED_NOT_ALLOWED');
    if (recalled) return no('LOT_UNDER_RECALL');
    if (!reasonCode) return no('REASON_REQUIRED');
    // Sau hôm nay và trước ngày hết hạn, để còn kịp bán
    if (!lastShipOn || lastShipOn <= on || lastShipOn >= expiry) return no('LAST_SHIP_INVALID');
    const doc = asnOf(asn);
    // Chỉ mở quy trình này khi hạn dùng thực sự dưới mức tối thiểu trong hợp đồng
    const ci = contractItem({ supplier: doc.supplier, sku, on: doc.receivedOn || on, kind: doc.kind });
    if (!ci.ok) return ci;
    if (!extend && daysLeft(expiry, on) >= ci.minDays) return no('NOT_SHORT_DATED', { left: daysLeft(expiry, on), minDays: ci.minDays });
    if (doc.kind === 'STORE') {
      const lack = ownerConsent({ supplier: doc.supplier, on: at, consent, consentVia });
      if (lack) return no(lack);
    }
    return yes('OK', { status: extend ? 'AVAILABLE' : item(sku).qc ? 'PENDING_QC' : 'RECEIVED', nearExpiry: true });
  }
  // Kiểm hạn báo lỗi ẩn theo chính sách hiddenDefectDays của hợp đồng
  function hiddenDefectCheck({ supplier, kind = 'BUY', receivedOn, foundOn = SEED.today, agreed }) {
    const { value: limit, legal } = policyOf(termOn(supplier, receivedOn, kind), 'hiddenDefectDays', receivedOn, foundOn);
    const passed = daysLeft(foundOn, receivedOn);
    const more = { passed, limit, ...(legal ? { legal } : {}) };
    return passed <= limit || agreed ? yes('OK', more) : no('CLAIM_WINDOW_EXPIRED', more);
  }
  // Theo dõi thời hạn chờ chủ hàng đồng ý theo chính sách ownerConsentDays (ngày làm việc)
  function consentState({ supplier, askedOn, on = SEED.today, responded }) {
    if (responded) return yes('OK');
    const c = termOn(supplier, askedOn, 'STORE') || latestContract(supplier, askedOn, 'STORE');
    const limit = policyOf(c, 'ownerConsentDays', askedOn, on).value;
    const waited = workDays(askedOn, on, policyOf(c, 'workWeek', askedOn).value);
    return waited > limit ? yes('CONSENT_TIMED_OUT', { waited, limit, action: policyOf(c, 'consentTimeoutAction', askedOn, on).value }) : yes('CONSENT_WAITING', { waited, limit });
  }
  // Chạy mỗi ngày: quá ngày xuất chót mà còn hàng thì tạm giữ lại
  function shortDatedState({ lastShipOn, remaining, on }) {
    if (remaining === 0) return yes('SHORT_DATED_DONE');
    const left = daysLeft(lastShipOn, on);
    return left < 0 ? yes('LAST_SHIP_PASSED', { left, status: 'HOLD' }) : yes('SHORT_DATED_SELLING', { left });
  }
  // IN-08: nhóm hàng kỵ nhau không nằm chung pallet hoặc ở hai ô liền kề trong cùng dãy, cùng tầng.
  const groupConflict = (a, b) => SEED.incompatibleGroups.find(x => x.groups.includes(a) && x.groups.includes(b) && a !== b);
  const itemConflict = items => {
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      const a = item(items[i].sku), b = item(items[j].sku), rule = groupConflict(a.group, b.group);
      if (rule) return { a: a.sku, b: b.sku, rule: rule.code, reason: rule.reason };
    }
    return null;
  };
  const adjacentLocations = (a, b) => {
    const x = a.split('-'), y = b.split('-');
    return x.length === 4 && y.length === 4 && x[0] === y[0] && x[1] === y[1] && x[2] === y[2] && Math.abs(+x[3] - +y[3]) === 1;
  };
  function locationGroupConflicts({ items, location, currentLpn }) {
    const rows = SEED.inventory.filter(r => r.location !== location && adjacentLocations(r.location, location) && r.lpn !== currentLpn);
    const seen = new Set();
    return rows.filter(r => items.some(x => groupConflict(item(r.sku).group, item(x.sku).group)))
      .filter(r => { const k = `${r.location}|${r.lpn}|${r.sku}`; if (seen.has(k)) return false; seen.add(k); return true; })
      .map(r => ({ location: r.location, lpn: r.lpn, sku: r.sku, group: item(r.sku).group }));
  }
  // IN-08
  // Nhận một dòng (sku, base) hoặc nhiều dòng (items) trên cùng LPN
  const rows = p => p.items || [{ sku: p.sku, base: p.base }];
  function putaway(p) {
    const stop = deny('putaway', { role: p.role || 'FORKLIFT', user: p.user, on: p.on });
    if (stop) return no(stop);
    const { status, location, currentLpn, owner = 'OWN', on } = p, items = rows(p), l = SEED.locations.find(x => x.code === location);
    if (!l) return no('LOCATION_NOT_FOUND');
    if (status === 'PENDING_QC') return no('QC_PENDING');
    const zone = status === 'RECEIVED' ? 'STORAGE' : 'QUARANTINE';
    if (l.zone !== zone) return no('LOCATION_STATUS_MISMATCH');
    if (items.some(x => item(x.sku).temp !== l.temp)) return no('LOCATION_TEMP_MISMATCH');
    const mixed = itemConflict(items);
    if (mixed) return no('LPN_INCOMPATIBLE', mixed);
    if (l.lpn && l.lpn !== currentLpn) return no('LOCATION_OCCUPIED');
    const conflicts = locationGroupConflicts({ items, location, currentLpn });
    if (conflicts.length) return no('LOCATION_INCOMPATIBLE', { conflicts, reason: SEED.incompatibleGroups.find(x => x.groups.includes(item(items[0].sku).group) && x.groups.includes(conflicts[0].group))?.reason });
    // Ô dành riêng cho một đối tác thì chủ khác không dùng; đối tác thuê khu riêng thì chỉ cất trong khu của họ
    if (l.dedicatedTo && l.dedicatedTo !== owner) return no('LOCATION_OWNER_RESERVED', { by: l.dedicatedTo });
    if (zone === 'STORAGE' && owner !== 'OWN' && l.dedicatedTo !== owner && policyValue(owner, 'STORE', 'storageZoneMode', on) === 'DEDICATED') return no('LOCATION_NOT_OWNER_ZONE');
    const kg = weight(items);
    if (kg > l.maxKg) return no('LOCATION_OVER_WEIGHT', { kg });
    return yes('OK', { kg, status: status === 'RECEIVED' ? 'AVAILABLE' : status });
  }
  // Đối tác có khu riêng thì xếp vào khu riêng trước. Hợp đồng cho phép thì phần dư ra kệ chung.
  function suggest(lpn) {
    // Khi kiểm lại một LPN đã nằm trên kệ, giữ đúng ô hiện tại nếu ô đó vẫn hợp lệ.
    const current = SEED.inventory.find(r => r.lpn === lpn.currentLpn)?.location || SEED.locations.find(l => l.lpn === lpn.currentLpn)?.code;
    if (current && putaway({ ...lpn, location: current }).ok) return yes('OK', { location: current });
    const c = SEED.locations.filter(l => !l.pickFace && putaway({ ...lpn, location: l.code }).ok).sort((a, b) => (b.dedicatedTo ? 1 : 0) - (a.dedicatedTo ? 1 : 0) || a.code[5] - b.code[5] || a.code.localeCompare(b.code));
    return c.length ? yes('OK', { location: c[0].code }) : no('NO_LOCATION');
  }
  // IN-09: chặn cả LPN còn Chờ cất (RECEIVED) sau khi duyệt tạm giữ mà chưa cất lại về ô lưu trữ
  // Hợp đồng cho chuyển thẳng (bước cất kệ là khi cần hoặc không dùng) thì pallet nằm ở khu chờ xuất (staged) cũng được chốt
  function close({ status, lpns, openDiscrepancies, supplier, kind = 'STORE', on, role = 'MANAGER', user }) {
    const stop = deny('asn.close', { role, user, on });
    if (stop) return no(stop);
    const b = [], direct = supplier && stepFor(supplier, kind, 'PUTAWAY', on) !== 'REQUIRED';
    if (status !== 'RECEIVED') b.push('ASN_NOT_RECEIVED');
    if (lpns.some(l => l.status === 'PENDING_QC')) b.push('QC_PENDING');
    if (openDiscrepancies > 0) b.push('DISCREPANCY_OPEN');
    if (lpns.some(l => !(direct && l.staged) && (!l.stored || l.status === 'RECEIVED'))) b.push('PUTAWAY_PENDING');
    return b.length ? no('CLOSE_BLOCKED', { blockers: b }) : yes('OK');
  }
  // Hàng nội bộ: số tiền phải trả nhà cung cấp. Hàng kho làm hỏng sau khi ký nhận vẫn phải trả đủ tiền.
  const payable = ({ po, sku, accepted, warehouseDamaged = 0 }) => yes('OK', { pay: (accepted + warehouseDamaged) * price(po, sku) });
  // Cột của file Excel nhập kho theo cài đặt của kho; các cột cần để trả tiền luôn có
  const excelColumns = ({ on } = {}) => yes('OK', { columns: settingOn('excelColumns', on) });
  // direct: số pallet chuyển thẳng, tính phí chuyển thẳng thay cho phí nhập.
  // Chốt phiếu hàng nội bộ ra file trả tiền; hàng gửi ra biên nhận và khối lượng tính phí, không phát sinh tiền hàng
  const closeOutput = ({ asn, pallets, direct = 0 }) => isStore(asn) ? yes('OK', { output: 'STORAGE_RECEIPT', billable: { PALLET_IN: pallets - direct, ...(direct ? { CROSS_DOCK: direct } : {}) } }) : yes('OK', { output: 'PAYMENT_FILE' });
  // Hợp đồng gửi kho hết hạn hoặc chấm dứt sớm mà còn hàng: không nhận thêm, hàng cũ để lại và xuất bình thường tới khi hết
  const leftover = ({ contract, on = SEED.today, palletsLeft }) => ['CONTRACT_EXPIRED', 'CONTRACT_TERMINATED'].includes(contractState({ contract, on }).code) ? (palletsLeft > 0 ? yes('NO_NEW_INBOUND', { palletsLeft }) : yes('STORAGE_ENDED')) : yes('OK');
  // Hai hàm kiểm phụ cho test gộp phụ lục (không làm đổi dữ liệu SEED)
  const termsOnCheck = ({ contract, annex, on, sku }) => { const c = SEED.contracts.find(x => x.contract === contract), t = termsOn({ ...c, annexes: [...(c.annexes || []), annex] }, on); return yes('OK', t.items[sku]); };
  const compWithAnnex = ({ contract, annex, on, sku, base, docBase }) => { const raw = SEED.contracts.find(x => x.contract === contract); return compAmount({ term: termsOn({ ...raw, annexes: [...(raw.annexes || []), annex] }, on), sku, base, docBase }); };
  const contractEndCheck = ({ contract, annex, on }) => { const raw = SEED.contracts.find(x => x.contract === contract); return yes('OK', { end: activeEnd({ ...raw, annexes: [...(raw.annexes || []), annex] }, on) }); };
  return { termOn, latestContract, termsOn, termsOnCheck, compWithAnnex, contractEndCheck, activeEnd, validSecondApprover, policyOf, policyValue, stepDef, stepOf, stepFor, setPolicy, asnOf, storeLine, setFee, feePreview, feeRateTerm, STORAGE_FEES, closeOutput, leftover, contractItem, decideShortDated, shortDatedState, hiddenDefectCheck, consentState, disputeState, setContractItem, compensation, contractState, terminateContract, supplierContract, activateContract, addAnnex, covered, setDuty, importPo, jointLine, jointCheck, needCause, options, price, payable, item, daysLeft, isWorkDay, workDays, addWorkDays, fill, weight, rows, finish, asnLine, dock, checkIn, receive, sampleSize, qc, decide, DECISIONS, putaway, suggest, close, groupConflict, itemConflict, adjacentLocations, locationGroupConflicts, deny, permOf, delegated, policyDef, policyFits, validPolicyValue, settingOn, settingRaw, settingRow, legalOn, legalStart, approvedLimits, legalCode, hasLimit, strictest, withinLegal, legalCheck, showExpected, replay, compAmount, compPreview, needSecond, ownerConsent, validateFeeRules, validateItems, badPolicy, excelColumns, activeContracts, day, rolesOf };
})();
