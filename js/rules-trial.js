// Thử một đối tác mới: chọn mẫu, sửa vài chỗ rồi chạy một chuyến hàng tới bảng phí tháng 01/2027.
// Mỗi bước gọi đúng hàm trong RULES. Trong lúc chạy, SEED tạm thay bằng một kho trống có hợp đồng vừa chọn rồi trả lại nguyên vẹn.
const TRIAL = (() => {
  const SUP = 'NCC-901', NO = 'HD-THU-01', ASN = 'ASN-270112-951', ORDER = 'SO-2701-951', PASS = 'EX-THU-01', RET = 'RT-THU-01', IN_ON = '2027-01-12', SKU = 'DET-3K8', LOT = 'THU-01', MAX_DAYS = 18, MAX_PALLETS = 5;
  const copy = x => JSON.parse(JSON.stringify(x));
  // Điều khoản khởi đầu của một đối tác mới, chép nguyên từ mẫu
  const from = type => { const t = RULES.typeOf(type); return copy({ type, kind: t.kind, version: t.version, fees: t.fees, otherFees: t.otherFees, policy: t.policy, steps: t.steps, rentedM2: t.fees.M2_MONTH ? 80 : 0 }); };
  const USUAL = { pallets: 2, days: 5, orders: 1, items: 180, hour: 9, late: 0, returns: 0, broken: 0, hours: 0, unsigned: false, debt: false, pass: 0 };
  const START = { PALLET: {}, AREA: { hours: 3 }, ALL_IN: { returns: 4 }, RETAIL: { orders: 20, items: 3, returns: 2, broken: 2 }, XDOCK: { days: 0, items: 360, hour: 19 }, SELL: {} };
  const volume = type => ({ ...USUAL, ...(START[type] || {}) });

  const contractRow = t => ({ supplier: SUP, contract: NO, kind: t.kind, basis: { type: t.type, version: t.version }, items: { [SKU]: t.kind === 'STORE' ? { value: 120000 } : { price: 119000 } }, fees: t.fees, otherFees: t.otherFees, policy: t.policy, steps: t.steps, rentedM2: t.rentedM2 || undefined, feeScope: 'Theo thỏa thuận', status: 'SIGNED', signedOn: '2026-12-28', from: '2027-01-01', to: '2027-12-31', file: 'thu.pdf', method: 'PERCENT', rate: 100, freePercent: 0, cap: null });
  function inside(t, w, fn) {
    const stored = w.lpns.filter(l => l.location && l.left > 0), out = RULES.addDays(IN_ON, w.days || 0);
    // Đối tác chọn khu riêng thì dành cho họ một dãy ô. Thuê theo m² thì số ô đi theo số m², không thì đủ cho chuyến hàng này.
    const own = ['DEDICATED', 'OVERFLOW'].includes(t.policy.storageZoneMode) ? Math.min(MAX_PALLETS, t.fees.M2_MONTH ? cellsOf(t) : MAX_PALLETS) : 0;
    const zone = Array.from({ length: own }, (_, k) => ({ code: `T-01-1-0${k + 1}`, zone: 'STORAGE', temp: 'AMBIENT', maxKg: 1000, dedicatedTo: SUP }));
    const swap = {
      today: w.today, cycleCounts: [], recalls: [], openLpns: [], lots: [], compensations: [], bills: [], transfers: [], feeEvents: w.events,
      suppliers: [...SEED.suppliers, { code: SUP, name: 'Đối tác mới' }], contracts: [...SEED.contracts, contractRow(t)],
      locations: [...SEED.locations, ...zone].map(l => ({ ...l, lpn: stored.find(x => x.location === l.code)?.code || null })),
      asns: [{ code: ASN, kind: t.kind, supplier: SUP, status: 'RECEIVING', receivedOn: IN_ON, lines: [{ sku: SKU, expectedBase: w.qty }] }], jointChecks: w.joint ? [{ asn: ASN, signedOn: IN_ON }] : [],
      inventory: stored.map(l => ({ lpn: l.code, unitType: 'PALLET', owner: SUP, sku: SKU, lot: LOT, expiry: null, onHand: l.left, allocated: 0, blocked: 0, status: 'AVAILABLE', location: l.location, receivedOn: IN_ON, termId: NO, asn: ASN })),
      palletStays: w.lpns.filter(l => l.since).map(l => ({ lpn: l.code, owner: SUP, fill: 100, in: l.since, out: l.out || null, ...(l.priceOn ? { priceOn: l.priceOn } : {}), ...(t.fees.M2_MONTH && l.own ? { rented: true } : {}) })),
      outboundOrders: w.order ? [w.order] : [], shippedRefs: w.shipped ? [{ order: ORDER, owner: SUP, sku: SKU, lot: LOT, qty: w.shipped, receivedOn: IN_ON, shippedOn: w.today }] : [], returns: w.ret ? [w.ret] : [],
      receivables: w.debt ? [{ owner: SUP, bill: 'BP-THU', amount: 2500000, paidAmount: 0, dueOn: '2027-01-05' }] : [],
      exceptions: w.pass ? [{ code: PASS, kind: 'DEBT', owner: SUP, doc: 'YCX-THU', sku: SKU, max: w.pass, from: out, until: out, reason: 'Chạy thử', status: 'APPROVED', by: 'lan.pln', on: out, approvals: [{ key: 'exception.approve', by: 'tri.mgr' }, { key: 'exception.debt', by: 'thu.acc' }], used: [] }] : []
    }, keep = {};
    for (const k in swap) { keep[k] = SEED[k]; SEED[k] = swap[k]; }
    try { return fn(); } finally { Object.assign(SEED, keep); }
  }

  const cellsOf = t => RULES.rentedCells({ terms: t }).cells || 0;
  // Điều khoản có chạy được không, xét như lúc kích hoạt hợp đồng
  function problem(t) {
    const steps = RULES.stepsProblem(t.steps, t.kind, { [SKU]: {} });
    if (steps) return steps;
    if (t.kind !== 'STORE') return null;
    if (![...Object.values(t.fees), ...t.otherFees.map(f => f.rate)].every(v => v > 0)) return { ok: false, code: 'FEE_INVALID' };
    const fee = RULES.validateFeeRules(t.fees, 'Theo thỏa thuận', t.rentedM2);
    return fee ? { ok: false, code: fee } : null;
  }
  const whole = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
  function badVolume(t, v) {
    if (!whole(v.pallets, 1, MAX_PALLETS) || !whole(v.days, 0, MAX_DAYS) || !whole(v.hour, 0, 23) || !whole(v.late, 0, 600)) return 'TRIAL_RANGE';
    if (t.kind === 'BUY') return null;
    if (!whole(v.orders, 1, 200) || !whole(v.items, 1, 900) || !whole(v.returns, 0, 900) || !whole(v.hours, 0, 200) || !whole(v.pass, 0, 900)) return 'TRIAL_RANGE';
    if (v.orders * v.items > v.pallets * RULES.item(SKU).uoms.pallet) return 'TRIAL_TOO_MANY';
    return v.returns > v.orders * v.items || !whole(v.broken, 0, v.returns) ? 'TRIAL_RETURN' : null;
  }

  // Chạy hết một lượt. Mỗi dòng: bước nào, hợp đồng để mức gì, đã làm hay bỏ qua, và dữ liệu để màn hình viết thành câu.
  function run(t, vol) {
    const v = { ...USUAL, ...vol }, bad = problem(t), wrong = bad ? null : badVolume(t, v);
    if (bad) return { ...bad, rows: [], lines: [], total: 0 };
    if (wrong) return { ok: false, code: wrong, rows: [], lines: [], total: 0 };
    const it = RULES.item(SKU), per = it.uoms.pallet, qty = v.pallets * per, units = v.orders * v.items, store = t.kind === 'STORE', rows = [], level = key => { const s = RULES.stepDef(key); return s.locked ? 'REQUIRED' : t.steps[key] || s.def; };
    const w = { today: IN_ON, days: v.days, qty, lpns: [], events: [], debt: v.debt, pass: v.pass }, call = fn => inside(t, w, fn);
    const add = (key, did, code, more = {}) => rows.push({ key, level: level(key), did, code, ...more });
    const stop = (key, r) => { add(key, 'STOP', r.code, { r }); return finish(false, r.code); };
    const charge = (event, work, on) => call(() => RULES.eventFees({ supplier: SUP, event, work, on })).forEach(l => w.events.push({ owner: SUP, fee: l.code, on, qty: l.qty, doc: event }));
    const finish = (ok, code) => {
      const b = store ? call(() => RULES.buildBill({ supplier: SUP, from: '2027-01-01', to: '2027-01-31', comps: [] })) : { lines: [], total: 0 };
      // Những bước kho đã làm mà hợp đồng không thu riêng
      const free = store ? rows.filter(r => r.did === 'DONE' && !RULES.stepDef(r.key).locked && r.key !== 'BOOK' && RULES.stepUnpaid(t, r.key)).map(r => r.key) : [];
      return { ok, code, rows, free, lines: b.lines, total: b.total, missing: b.missing || [], ...(store ? {} : { pay: ok ? qty * 119000 : 0 }) };
    };

    // Xe đến
    const c = call(() => RULES.checkIn({ slotStart: '08:00', slotDate: IN_ON, arrivedAt: `${String(8 + Math.floor(v.late / 60)).padStart(2, '0')}:${String(v.late % 60).padStart(2, '0')}`, supplier: SUP, kind: t.kind, on: IN_ON, asn: ASN }));
    if (!c.ok) return stop('BOOK', c);
    add('BOOK', c.noSlot ? 'SKIP' : c.code === 'LATE' ? 'WARN' : 'DONE', c.noSlot ? 'NO_SLOT' : c.code, { late: c.late, limit: c.limit });
    // Đồng kiểm: đủ hai chữ ký mới đi tiếp
    const j = call(() => RULES.jointCheck({ asn: ASN, lines: [{ sku: SKU, uom: it.base, delivered: qty, damaged: 0, lot: LOT }], receiverSigned: true, delivererSigned: !v.unsigned }));
    if (!j.ok) return stop('JOINT', j);
    w.joint = true; add('JOINT', 'DONE', 'SIGNED', { qty });
    // Nhận từng pallet, kiểm chất lượng nếu hợp đồng yêu cầu
    let checked = 0;
    for (let k = 0; k < v.pallets; k++) {
      const r = call(() => RULES.receive({ asn: ASN, sku: SKU, uom: it.base, qty: per, lot: LOT, receivedBase: k * per }));
      if (!r.ok) return stop('JOINT', r);
      if (r.lpns[0].status === 'PENDING_QC') {
        const cases = per / it.uoms['thùng'], n = RULES.sampleSize(cases, 5), q = call(() => RULES.qc({ sku: SKU, cases, sampled: n, failed: 0, supplier: SUP, kind: t.kind, receivedOn: IN_ON }));
        if (!q.ok) return stop('QC', q);
        checked += n;
      }
      w.lpns.push({ code: `LPN-00000${951 + k}`, left: per });
    }
    if (checked) charge('QC', { PALLET: v.pallets, DOC: 1, hour: v.hour }, IN_ON);
    add('QC', checked ? 'DONE' : 'SKIP', checked ? 'QC_DONE' : level('QC') === 'OFF' ? 'QC_OFF' : 'QC_NOT_NEEDED', { cases: checked });
    charge('RECEIVE', { PALLET: v.pallets, TRIP: 1, DOC: 1, KG: RULES.weight([{ sku: SKU, base: qty }]), hour: v.hour }, IN_ON);
    // Cất kệ hoặc để ở khu chờ chuyển thẳng. Khi cần: đã có đơn trong ngày thì chuyển thẳng, chưa có thì cất.
    const wait = v.days * 24, direct = store && level('PUTAWAY') !== 'REQUIRED' && (level('PUTAWAY') === 'OFF' || v.days === 0), x = direct ? call(() => RULES.crossDock({ supplier: SUP, hours: wait })) : null;
    const toRack = on => { for (const l of w.lpns.filter(y => y.left > 0)) { const s = call(() => RULES.suggest({ sku: SKU, base: l.left, status: 'RECEIVED', owner: store ? SUP : 'OWN', on })); if (!s.ok) return s; l.location = s.location; l.since = on; l.own = t.policy.storageZoneMode !== 'OVERFLOW' || s.location.startsWith('T-'); } return null; };
    if (direct) w.lpns.forEach(l => { l.staged = true; });
    // Hàng đã vào khu chờ thì phí chuyển thẳng và phụ phí đã phát sinh, giao kịp hay không cũng thu. Phí này thay cho phí nhập, phí xuất.
    const crossed = direct && x.code === 'XD_STAGED', crossFee = direct && t.otherFees.some(f => f.event === 'CROSS_DOCK'), moveIn = (on, n) => { if (!crossFee) w.events.push({ owner: SUP, fee: 'PALLET_IN', on, qty: n, doc: ASN }); };
    if (crossFee) charge('CROSS_DOCK', { PALLET: v.pallets, TRIP: 1, hour: v.hour }, IN_ON);
    const rackOn = direct ? RULES.addDays(IN_ON, Math.ceil((x.limit ?? RULES.policyOf(contractRow(t), 'crossDockHours', IN_ON).value) / 24)) : IN_ON;
    if (!crossed) {
      const on = rackOn, full = toRack(on);
      if (full) return stop('PUTAWAY', full);
      if (store) moveIn(on, v.pallets);
      add('PUTAWAY', direct ? 'WARN' : 'DONE', direct ? 'XD_TO_RACK' : 'STORED', { pallets: v.pallets, limit: x?.limit, on, kept: crossFee, cells: w.lpns.map(l => l.location) });
    } else add('PUTAWAY', 'SKIP', 'XD_STAGED', { pallets: v.pallets, left: x.left });
    const done = call(() => RULES.close({ status: 'RECEIVED', openDiscrepancies: 0, supplier: SUP, kind: t.kind, on: IN_ON, lpns: w.lpns.map(l => ({ status: l.location ? 'AVAILABLE' : 'RECEIVED', stored: !!l.location, staged: l.staged })) }));
    if (!done.ok) return stop('PUTAWAY', done);
    if (!store) return finish(true, 'TRIAL_DONE');
    if (level('COUNT') === 'REQUIRED') charge('COUNT', { DOC: 1, PALLET: v.pallets, hour: v.hour }, IN_ON);
    add('COUNT', level('COUNT') === 'REQUIRED' ? 'DONE' : 'SKIP', level('COUNT') === 'REQUIRED' ? 'COUNT_MONTHLY' : level('COUNT') === 'OFF' ? 'COUNT_OFF' : 'COUNT_ASK');
    // Làm thêm theo giờ công
    if (v.hours && level('SERVICE') === 'OFF') add('SERVICE', 'WARN', 'STEP_NOT_USED');
    else if (v.hours) { charge('SERVICE', { HOUR: v.hours, hour: v.hour }, IN_ON); add('SERVICE', 'DONE', 'SERVICE_DONE', { hours: v.hours, priced: t.otherFees.some(f => f.event === 'SERVICE' && f.per === 'HOUR') }); }
    else add('SERVICE', 'SKIP', 'SERVICE_NONE');

    // Xuất hàng
    w.today = RULES.addDays(IN_ON, v.days);
    const pass = v.pass ? PASS : undefined, o = call(() => RULES.createOutbound({ owner: SUP, lines: [{ sku: SKU, uom: it.base, qty: units }], role: 'PLANNER', exception: pass, requestDoc: 'YCX-THU' }));
    if (!o.ok) return stop('PICK', o);
    if (level('PICK') === 'OFF' && units % per) return stop('PICK', { ok: false, code: 'STEP_WHOLE_PALLET_ONLY' });
    let need = units; const picks = [];
    if (crossed) for (const l of w.lpns) { const n = Math.min(need, l.left); if (n > 0) { picks.push({ lpn: l.code, sku: SKU, qty: n, picked: n }); need -= n; } }
    else {
      const a = call(() => RULES.allocateOrder({ owner: SUP, sku: SKU, qty: units, on: w.today, lots: [LOT], exception: pass }));
      if (!a.ok) return stop('PICK', a);
      for (const p of a.picks) { const r = call(() => RULES.pickScan({ owner: SUP, expectedLpn: p.lpn, scannedLpn: p.lpn, sku: SKU, lot: LOT, allocatedQty: p.qty, qty: p.qty, on: w.today, user: 'viet.pck', exception: pass })); if (!r.ok) return stop('PICK', r); picks.push({ lpn: p.lpn, sku: SKU, qty: p.qty, picked: p.qty }); }
    }
    const lone = picks.every(p => p.qty === per);
    add('PICK', crossed || lone ? 'SKIP' : 'DONE', crossed ? 'PICK_DIRECT' : lone ? 'PICK_WHOLE' : 'PICK_LOOSE', { units, orders: v.orders });
    const pack = level('PACK') === 'REQUIRED', truck = Math.ceil(units / per);
    if (pack) { const r = call(() => RULES.packOrder({ owner: SUP, sku: SKU, allocatedQty: units, pickedQty: units, palletsOut: truck, on: w.today, exception: pass })); if (!r.ok) return stop('PACK', r); }
    add('PACK', pack ? 'DONE' : 'SKIP', pack ? 'PACKED' : 'PACK_NOT_NEEDED', { orders: v.orders });
    w.order = { order: ORDER, owner: SUP, status: pack ? 'PACKED' : 'PICKING', lines: [{ sku: SKU, base: units }], allocations: picks, ...(pass ? { exception: PASS } : {}) };
    const work = { ORDER: v.orders, ITEM: units, PALLET: truck, TRIP: 1, KG: RULES.weight([{ sku: SKU, base: units }]), hour: v.hour };
    const signatureFiles = [
      { id: 'SIG-TRIAL-PICK', status: 'SIGNED', signedBy: 'viet.pck', signedAt: `${w.today}T10:20:00+07:00` },
      { id: 'SIG-TRIAL-DRIVER', status: 'SIGNED', signedBy: 'Tài xế mẫu', signedAt: `${w.today}T10:21:00+07:00` }
    ];
    const h = call(() => RULES.handoverOutbound({ owner: SUP, orderNo: ORDER, pickerSignatureFileId: 'SIG-TRIAL-PICK', driverSignatureFileId: 'SIG-TRIAL-DRIVER', signatureFiles, driverName: 'Tài xế mẫu', vehiclePlate: '51C-000.01', palletsOut: truck, palletDates: [{ receivedOn: IN_ON, pallets: truck }], on: w.today, work, direct: direct && crossFee }));
    if (!h.ok) return stop('HANDOVER', h);
    if (!crossed && !crossFee) w.events.push({ owner: SUP, fee: 'PALLET_OUT', on: w.today, receivedOn: IN_ON, qty: truck, doc: ORDER });
    (h.billable.extra || []).forEach(l => w.events.push({ owner: SUP, fee: l.code, on: w.today, qty: l.qty, doc: ORDER }));
    picks.forEach(p => { const l = w.lpns.find(y => y.code === p.lpn); l.left -= p.qty; if (!l.left) { l.out = w.today; l.location = null; } });
    w.shipped = units; w.order = null;
    add('HANDOVER', 'DONE', 'HANDED', { units, pallets: truck, left: w.lpns.reduce((a, l) => a + l.left, 0), pass: v.debt && v.pass > 0 });

    // Khách trả hàng
    if (!v.returns) add('RETURN', 'SKIP', level('RETURN') === 'OFF' ? 'RETURN_OFF' : 'RETURN_NONE');
    else {
      const r = call(() => RULES.createReturn({ type: 'OWNER_RETURN', owner: SUP, refOrder: ORDER, sku: SKU, lot: LOT, qtyBase: v.returns, reason: 'Chạy thử', role: 'PLANNER', user: 'lan.pln', on: w.today }));
      if (r.code === 'STEP_NOT_USED') add('RETURN', 'WARN', 'RETURN_OFF');
      else if (!r.ok) return stop('RETURN', r);
      else {
        w.ret = { code: RET, type: 'OWNER_RETURN', owner: SUP, refOrder: ORDER, sku: SKU, lot: LOT, qtyBase: v.returns, status: 'PENDING_QC', qcStatus: 'PENDING', inspectDueOn: r.inspectDueOn, createdBy: 'lan.pln', receivedOn: w.today };
        const good = v.returns - v.broken, k = call(() => RULES.classifyReturn({ returnCode: RET, goodBase: good, damagedBase: v.broken, photos: v.broken ? 1 : 0, role: 'QC', user: 'ha.qc', on: w.today }));
        if (!k.ok) return stop('RETURN', k);
        Object.assign(w.ret, { status: 'CLASSIFIED', qcStatus: 'DONE', classifiedBy: 'ha.qc', goodBase: good, damagedBase: v.broken });
        // Còn pallet của đối tác trên kệ thì đặt hàng trả lên đó. Không còn thì hàng trả thành một pallet mới, tính lưu kho theo hợp đồng.
        const home = w.lpns.find(l => l.left > 0 && l.location && l.left + good <= per);
        const back = good ? call(() => RULES.approveReturn({ returnCode: RET, ontoLpn: home?.code, role: 'MANAGER', user: 'tri.mgr', on: w.today })) : null;
        if (back && !back.ok) return stop('RETURN', back);
        if (home) home.left += good;
        else if (good) { const p = { code: 'LPN-00000961', left: good }, spot = call(() => RULES.suggest({ sku: SKU, base: good, status: 'RECEIVED', owner: SUP, on: w.today })); if (!spot.ok) return stop('RETURN', spot); Object.assign(p, { location: spot.location, own: t.policy.storageZoneMode !== 'OVERFLOW' || spot.location.startsWith('T-'), since: back.storage?.in || w.today, priceOn: back.storage?.priceOn, returned: true }); w.lpns.push(p); }
        [r, k, back].forEach(y => { if (y?.billable) w.events.push({ owner: SUP, fee: 'RETURN_IN', on: w.today, qty: y.billable.RETURN_IN, doc: RET }); });
        add('RETURN', 'DONE', 'RETURN_DONE', { good, broken: v.broken, due: r.inspectDueOn, onto: home ? home.code : null, storage: !home && good ? back.storage || null : null });
      }
    }
    // Pallet chưa giao hết vẫn nằm ở khu chờ: hết giờ thì lên kệ và tính tiền lưu kho như mọi pallet khác
    const rest = crossed ? w.lpns.filter(l => l.left > 0) : [];
    if (rest.length) {
      const full = toRack(rackOn);
      if (full) return stop('PUTAWAY', full);
      moveIn(rackOn, rest.length);
      add('PUTAWAY', 'WARN', 'XD_REST_TO_RACK', { pallets: rest.length, on: rackOn, cells: rest.map(l => l.location) });
    }
    return finish(true, 'TRIAL_DONE');
  }
  // Cùng khối lượng này, các mẫu gửi kho khác ra bao nhiêu. Mẫu nào không chạy được thì nêu lý do.
  const compare = vol => SEED.partnerTypes.filter(t => t.kind === 'STORE').map(t => { const r = run(from(t.code), vol); return { type: t.code, name: t.name, ok: r.ok, code: r.code, total: r.total }; });
  // Đang khác mẫu ở đâu, và đổi như vậy thì bước với phí có lệch nhau không
  const baseOf = t => RULES.typeOf(t.type, t.version), changed = t => RULES.termDiff(baseOf(t), t, t.kind, IN_ON), gaps = t => t.kind === 'STORE' ? RULES.gapsOf(t, baseOf(t)) : [];
  // Từ bao nhiêu pallet nằm cả tháng thì thuê diện tích, trọn gói rẻ hơn gửi theo pallet. Chỉ so tiền chỗ để, theo giá mẫu gốc.
  function breakEven() {
    const month = from('PALLET').fees.PALLET_DAY * 31, a = from('AREA'), area = a.fees.M2_MONTH * a.rentedM2, flat = from('ALL_IN').fees.MONTH_FLAT;
    return { month, m2: a.rentedM2, cells: cellsOf(a), area, areaFrom: Math.ceil(area / month), flat, flatFrom: Math.ceil(flat / month) };
  }
  return { from, volume, run, compare, changed, gaps, breakEven, cellsOf, problem, SKU, IN_ON, MAX_DAYS, MAX_PALLETS, USUAL };
})();
