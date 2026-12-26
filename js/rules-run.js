// Chạy thử một vòng cho một đối tác: gửi hàng, đồng kiểm, nhận, cất, xuất, giao xe, tính phí.
// Không có quy tắc riêng: mỗi bước gọi đúng hàm trong RULES. Trong lúc gọi, SEED tạm thay bằng số liệu của lượt chạy rồi trả lại nguyên vẹn.
const RUN = (() => {
  const IN_ON = '2027-01-12', ASN = 'ASN-270112-901', BILL = 'BP-2701-901', FIRST_LPN = 901, copy = x => JSON.parse(JSON.stringify(x));
  const PARTNERS = ['NCC-001', 'NCC-003', 'NCC-004', 'NCC-005'];
  // Lỗi của riêng trang chạy thử; mọi lỗi nghiệp vụ khác lấy câu trong LABELS
  const TEXT = {
    RUN_STEP: 'Bước này đã qua hoặc chưa tới lượt.', RUN_FULL: 'Kho chạy thử không đủ ô chịu được số pallet này. Giảm số lượng rồi thử lại.',
    RUN_NOTHING_LEFT: 'Toàn bộ hàng phải trả theo xe nên không còn gì để nhận. Sửa số lượng để chạy tiếp.',
    RUN_ALL_RETURNED: 'Toàn bộ hàng đã trả lại chủ hàng nên không còn gì để cất. Bấm Lùi một bước để chọn cách khác.',
    RUN_EXPIRED: 'Hàng đã hết hạn thì phải trả hết theo xe. Nhập hạn dùng còn xa hơn để chạy tiếp.',
    RUN_SHIP_DATE: 'Ngày giao phải từ hôm nay của lượt chạy tới hết kỳ tính phí.', RUN_NOTHING_PICKED: 'Chưa lấy được hàng nào nên không có gì để giao. Bấm Lùi một bước để quét lại.',
    RUN_PALLET_FEW: 'Số pallet lên xe không đủ chở số hàng đã lấy.', RUN_OVER_SIGNED: 'Quét nhiều hơn số đã ký trong biên bản đồng kiểm.', RUN_DECIDE_FIRST: 'Còn pallet tạm giữ. Quyết định xong rồi mới quét tiếp.',
    CANCEL_REVIEW: 'Kiểm tra và quét từng pallet đã lấy về đúng ô trước khi hủy.'
  };
  const no = (code, more) => ({ ok: false, code, ...more });
  const start = () => ({ v: 1, step: 'send', today: IN_ON, supplier: 'NCC-001', lpns: [], ships: [], events: [], log: [], scanned: 0 });

  // Kho chạy thử bắt đầu trống: chỉ có hàng của lượt này, hợp đồng và cài đặt vẫn là dữ liệu mẫu chung
  function inside(s, fn) {
    const stored = s.lpns.filter(l => l.location && l.onHand > 0), contract = s.contract;
    const swap = {
      today: s.today, cycleCounts: [], recalls: [], openLpns: [], lots: [], compensations: [], feeEvents: s.events,
      // Vòng chạy giả định các khoản phí đã được thanh toán, để có thể thử trọn quy trình với mọi hợp đồng mẫu.
      receivables: SEED.receivables.map(d => ({ ...d, paidAmount: d.amount })),
      locations: SEED.locations.map(l => ({ ...l, lpn: stored.find(x => x.location === l.code)?.code || null })),
      asns: [{ code: ASN, kind: 'STORE', supplier: s.supplier, status: 'RECEIVING', receivedOn: IN_ON, lines: [{ sku: s.sku, expectedBase: s.expected }] }],
      jointChecks: s.joint ? [{ asn: ASN, signedOn: IN_ON }] : [],
      inventory: stored.map(l => ({ lpn: l.code, unitType: 'PALLET', owner: s.supplier, sku: s.sku, lot: s.lot, expiry: s.expiry || null, onHand: l.onHand, allocated: s.order?.picks.find(p => p.lpn === l.code)?.qty || 0, blocked: 0, status: 'AVAILABLE', location: l.location, receivedOn: IN_ON, termId: contract, asn: ASN, nearExpiry: !!l.nearExpiry, ...(l.lastShipOn ? { lastShipOn: l.lastShipOn } : {}) })),
      palletStays: s.lpns.filter(l => l.location || l.out).map(l => ({ lpn: l.code, owner: s.supplier, fill: l.fill, in: IN_ON, out: l.out || null })),
      outboundOrders: s.order ? [{ order: s.order.code, owner: s.supplier, status: s.step === 'pick' ? 'PICKING' : 'PACKED', lines: [{ sku: s.sku, base: s.order.qty }], allocations: s.order.picks.map(p => ({ lpn: p.lpn, sku: s.sku, lot: s.lot, qty: p.qty, picked: p.picked || 0 })) }] : [],
      bills: s.bill ? [{ code: BILL, supplier: s.supplier, ...s.bill }] : []
    }, keep = {};
    for (const k in swap) { keep[k] = SEED[k]; SEED[k] = swap[k]; }
    try { return fn(); } finally { Object.assign(SEED, keep); }
  }

  const item = s => RULES.item(s.sku), kgOf = (s, base) => RULES.weight([{ sku: s.sku, base }]);
  const skuOf = supplier => Object.keys((RULES.termOn(supplier, IN_ON, 'STORE') || RULES.latestContract(supplier, IN_ON)).items)[0];
  const period = s => inside(s, () => RULES.billPeriod({ supplier: s.supplier, on: IN_ON }));
  const setting = (s, key) => RULES.policyOf(RULES.termOn(s.supplier, IN_ON, 'STORE'), key, IN_ON);
  const suggest = (s, l) => inside(s, () => RULES.suggest({ sku: s.sku, base: l.base, status: 'RECEIVED', owner: s.supplier, on: s.today }));
  // Có xếp hết các pallet vào ô trống được không: pallet nặng chọn trước, lấy ô vừa đủ tải
  const roomFor = (s, lpns) => { const free = inside(s, () => SEED.locations.filter(l => !l.pickFace && RULES.putaway({ sku: s.sku, base: 1, status: 'RECEIVED', owner: s.supplier, location: l.code, on: s.today }).ok).map(l => l.maxKg)).sort((a, b) => a - b);
    return [...lpns].sort((a, b) => b.base - a.base).every(l => { const k = free.findIndex(m => m >= kgOf(s, l.base)); return k >= 0 && free.splice(k, 1); }); };

  const DO = {
    // 1. Chủ hàng gửi yêu cầu nhập
    send(s, { supplier, qty }) {
      if (!PARTNERS.includes(supplier)) return no('CONTRACT_MISSING');
      const sku = skuOf(supplier), r = RULES.storeLine({ supplier, sku, uom: RULES.item(sku).base, qty, on: IN_ON });
      if (!r.ok) return r;
      const pal = RULES.item(sku).uoms.pallet, n = Math.ceil(qty / pal);
      if (n > SEED.locations.length || !roomFor({ ...s, supplier, sku }, Array.from({ length: n }, (_, k) => ({ base: Math.min(pal, qty - k * pal) })))) return no('RUN_FULL');
      Object.assign(s, { supplier, sku, expected: qty, contract: r.contract, step: 'count' });
      return { ...r, log: ['IN-02', 'Ngọc Lan', `Tạo phiếu nhập ${ASN}, dự kiến ${qty} ${item(s).base}`] };
    },
    // 2. Đồng kiểm và ký với người giao
    count(s, { delivered, damaged = 0, photo, manager, lot, expiry, receiverSigned, delivererSigned }) {
      const it = item(s), code = lot?.trim().toUpperCase(), line = { sku: s.sku, uom: it.base, delivered, damaged, photos: photo ? 1 : 0, lot: code, ...(it.expiry ? { expiry } : {}) };
      const r = inside(s, () => RULES.jointCheck({ asn: ASN, lines: [line], conditionBy: manager ? 'tri.mgr' : undefined, receiverSigned: !!receiverSigned, delivererSigned: !!delivererSigned, managerPresent: true }));
      if (!r.ok) return r.code === 'EXPIRED_RETURN_REQUIRED' ? no('RUN_EXPIRED') : r;
      if (!r.lines[0].good) return no('RUN_NOTHING_LEFT');
      const next = { ...s, joint: r.lines[0], lot: code }, pal = it.uoms.pallet, n = Math.ceil(r.lines[0].good / pal);
      if (n > SEED.locations.length || !roomFor(next, Array.from({ length: n }, (_, k) => ({ base: Math.min(pal, r.lines[0].good - k * pal) })))) return no('RUN_FULL');
      Object.assign(s, { joint: r.lines[0], lot: code, expiry: it.expiry ? expiry : null, step: 'receive' });
      return { ...r, log: ['IN-11', 'Văn Hải', `Ký biên bản đồng kiểm: nhận ${s.joint.good} ${it.base}${damaged ? `, ${damaged} hỏng trả theo xe` : ''}`] };
    },
    // 3. Quét từng pallet
    receive(s, { qty }) {
      if (s.lpns.some(l => l.hold)) return no('RUN_DECIDE_FIRST');
      if (s.scanned + qty > s.joint.good) return no('RUN_OVER_SIGNED');
      const it = item(s), r = inside(s, () => RULES.receive({ asn: ASN, sku: s.sku, uom: it.base, qty, lot: s.lot, expiry: s.expiry, receivedBase: s.scanned }));
      if (!r.ok) return r;
      const made = r.lpns.map((l, k) => ({ code: `LPN-00000${FIRST_LPN + (s.made || 0) + k}`, base: l.base, onHand: l.base, fill: RULES.fill([{ sku: s.sku, base: l.base }]), ...(l.status === 'HOLD' ? { hold: r.code } : {}) }));
      if (!roomFor(s, [...s.lpns, ...made])) return no('RUN_FULL');
      s.lpns.push(...made); s.made = (s.made || 0) + made.length; s.scanned += qty;
      nextAfterReceive(s);
      return { ...r, log: ['IN-04', 'Văn Hải', made.map(l => `${l.code}: ${l.base} ${it.base}${l.hold ? ', tạm giữ' : ''}`).join('; ')] };
    },
    // 3b. Pallet tạm giữ vì giao dư hoặc cận hạn: Quản lý kho quyết định
    decide(s, { code, accept }) {
      const l = s.lpns.find(x => x.code === code && x.hold);
      if (!l) return no('RUN_STEP');
      const ask = { asn: ASN, sku: s.sku, base: l.base, decision: accept ? 'ACCEPT' : 'RETURN_SUPPLIER', role: 'MANAGER', user: 'tri.mgr', receivedBy: 'hai.rcv', consent: !!accept }, short = l.hold === 'SHORT_SHELF_LIFE';
      const last = short ? RULES.addDays(s.expiry, -setting(s, 'minOutDays').value) : null;
      const r = inside(s, () => short ? RULES.decideShortDated({ ...ask, expiry: s.expiry, reasonCode: 'CUSTOMER_WAITING', note: 'Quyết định trong lượt chạy thử', lastShipOn: last, managerPresent: true }) : RULES.decide({ ...ask, type: 'OVER_RECEIPT', reason: 'Quyết định trong lượt chạy thử', managerPresent: true }));
      if (!r.ok) return r;
      if (accept) { delete l.hold; if (short) Object.assign(l, { nearExpiry: true, lastShipOn: last }); }
      else { if (s.lpns.length === 1 && s.scanned === s.joint.good) return no('RUN_ALL_RETURNED'); s.lpns = s.lpns.filter(x => x !== l); }
      nextAfterReceive(s);
      return { ...r, log: [short ? 'IN-12' : 'IN-07', 'Minh Trí', `${l.code}: ${accept ? 'nhận vào kho' : 'trả lại chủ hàng'}`] };
    },
    // 4. Cất từng pallet, xong thì chốt phiếu nhập
    store(s, { code, location }) {
      const l = s.lpns.find(x => x.code === code && !x.location);
      if (!l) return no('RUN_STEP');
      const r = inside(s, () => RULES.putaway({ sku: s.sku, base: l.base, status: 'RECEIVED', owner: s.supplier, location, on: s.today }));
      if (!r.ok) return r;
      l.location = location;
      return { ...r, log: ['IN-08', 'Quốc Bảo', `${l.code} vào ô ${location}`] };
    },
    close(s) {
      const r = inside(s, () => RULES.close({ status: 'RECEIVED', openDiscrepancies: 0, lpns: s.lpns.map(l => ({ status: l.location ? 'AVAILABLE' : 'RECEIVED', stored: !!l.location })) }));
      if (!r.ok) return r.blockers.includes('PUTAWAY_PENDING') ? no('PUTAWAY_PENDING') : r;
      const n = inside(s, () => RULES.closeOutput({ asn: ASN, pallets: s.lpns.length })).billable.PALLET_IN;
      s.events.push({ owner: s.supplier, fee: 'PALLET_IN', on: IN_ON, qty: n, doc: ASN }); s.step = 'order';
      return { ...r, log: ['IN-09', 'Minh Trí', `Chốt phiếu nhập, ${n} pallet tính phí nhập`] };
    },
    // 5. Lệnh xuất và giữ hàng
    order(s, { qty, shipOn, customer, lot }) {
      if (!shipOn || shipOn < s.today || shipOn > period(s).to) return no('RUN_SHIP_DATE');
      const it = item(s), next = { ...s, today: shipOn }, c = inside(next, () => RULES.createOutbound({ owner: s.supplier, lines: [{ sku: s.sku, uom: it.base, qty }], role: 'PLANNER' }));
      if (!c.ok) return c;
      if (!customer?.trim()) return no('SHIP_TO_REQUIRED');
      const r = inside(next, () => RULES.allocateOrder({ owner: s.supplier, sku: s.sku, qty, shipBy: shipOn, lots: lot ? [lot] : undefined }));
      if (!r.ok) return r;
      s.today = shipOn; s.step = 'pick';
      s.order = { code: `SO-2701-${FIRST_LPN + s.ships.length}`, customer: customer.trim(), qty, allocated: r.allocated, short: r.short, rule: r.order, picks: r.picks.map(p => ({ lpn: p.lpn, qty: p.qty })) };
      return { ...r, log: ['OU-02', 'Ngọc Lan', `${s.order.code}: giữ ${r.allocated} ${it.base} trên ${r.picks.length} pallet`] };
    },
    // 6. Quét lấy hàng tại kệ
    pick(s, { lpn, qty, reason }) {
      const p = s.order.picks.find(x => x.picked === undefined);
      if (!p) return no('RUN_STEP');
      const r = inside(s, () => RULES.pickScan({ owner: s.supplier, expectedLpn: p.lpn, scannedLpn: lpn, sku: s.sku, lot: s.lot, allocatedQty: p.qty, qty, shortReason: reason, user: 'viet.pck' }));
      if (!r.ok) return r;
      p.picked = r.picked;
      if (s.order.picks.every(x => x.picked !== undefined)) s.step = 'ship';
      return { ...r, log: ['OU-03', 'Quốc Việt', `Lấy ${r.picked} ${item(s).base} từ ${lpn}`] };
    },
    // 7. Đóng gói, ký giao xe, trừ tồn
    ship(s, { pallets, driver, plate, pickerSigned, driverSigned }) {
      const o = s.order, it = item(s), picked = o.picks.reduce((a, p) => a + p.picked, 0);
      if (!picked) return no('RUN_NOTHING_PICKED');
      const k = inside(s, () => RULES.packOrder({ owner: s.supplier, sku: s.sku, allocatedQty: o.allocated, pickedQty: picked, shortClosed: picked < o.allocated, palletsOut: pallets, on: s.today }));
      if (!k.ok) return k;
      if (picked > pallets * it.uoms.pallet) return no('RUN_PALLET_FEW');
      const signatureFiles = [
        { id: 'SIG-RUN-PICK', status: 'SIGNED', signedBy: 'viet.pck', signedAt: `${s.today}T10:20:00+07:00` },
        { id: 'SIG-RUN-DRIVER', status: 'SIGNED', signedBy: driver, signedAt: `${s.today}T10:21:00+07:00` }
      ];
      const r = inside(s, () => RULES.handoverOutbound({ owner: s.supplier, orderNo: o.code, pickerSignatureFileId: pickerSigned ? 'SIG-RUN-PICK' : null, driverSignatureFileId: driverSigned ? 'SIG-RUN-DRIVER' : null, signatureFiles, driverName: driver, vehiclePlate: plate, palletsOut: pallets, palletDates: [{ receivedOn: IN_ON, pallets }] }));
      if (!r.ok) return r;
      o.picks.forEach(p => { const l = s.lpns.find(x => x.code === p.lpn); l.onHand -= p.picked; if (!l.onHand) { l.out = s.today; l.location = null; } });
      s.events.push({ owner: s.supplier, fee: 'PALLET_OUT', on: s.today, receivedOn: IN_ON, qty: pallets, doc: o.code });
      s.ships.push({ code: o.code, on: s.today, customer: o.customer, qty: picked, pallets }); s.order = null; s.step = 'order';
      return { ...r, log: ['OU-05', 'Quốc Việt', `Giao ${picked} ${it.base} cho ${o.customer}, ${pallets} pallet tính phí xuất`] };
    },
    cancelStart(s) {
      if (!s.order) return no('RUN_STEP');
      s.cancelFrom = s.step; s.step = 'cancel';
      return { ok: true, code: 'CANCEL_REVIEW', log: ['OU-01', 'Ngọc Lan', 'Mở danh sách cần quét trả kệ trước khi hủy'] };
    },
    // Hủy đơn chưa giao: nhả giữ và chỉ ghi những lần quét trả kệ có trong dữ liệu gửi lên.
    cancel(s, { reason, restockScans = [] }) {
      const o = s.order, r = inside(s, () => RULES.cancelOutbound({ orderNo: o.code, reason, restockScans, role: 'PLANNER', user: 'lan.pln', on: s.today }));
      if (!r.ok) return r;
      if (r.billable) s.events.push({ owner: s.supplier, fee: 'ORDER_CANCEL', on: s.today, qty: 1, doc: o.code });
      s.order = null; s.step = 'order';
      return { ...r, log: ['OU-01', 'Ngọc Lan', `Hủy ${o.code}: ${r.released.length} pallet nhả giữ, ${r.movements.length} pallet quét về kệ`] };
    },
    // 8. Tính phí: lập, duyệt, chủ hàng xác nhận, chốt kỳ
    bill(s) {
      const p = period(s), next = { ...s, today: RULES.addDays(p.to, 1) }, r = inside(next, () => RULES.submitBill({ supplier: s.supplier, period: IN_ON, user: 'mai.acc' }));
      if (!r.ok) return r;
      Object.assign(s, { today: next.today, bill: { period: p.to, status: 'SUBMITTED', by: 'mai.acc' }, step: 'bill' });
      return { ...r, log: ['BI-03', 'Thanh Mai', `Lập ${BILL}, trình Kế toán trưởng`] };
    },
    approve(s) {
      const r = inside(s, () => RULES.reviewBill({ bill: BILL, user: 'thu.acc' }));
      if (r.ok) Object.assign(s.bill, { status: r.status, approvedBy: 'thu.acc', sentOn: s.today, answerBy: r.answerBy });
      return r.ok ? { ...r, log: ['BI-03', 'Anh Thư', 'Duyệt bảng phí và gửi chủ hàng'] } : r;
    },
    confirm(s) {
      const r = inside(s, () => RULES.recordAnswer({ bill: BILL, user: 'mai.acc', evidence: 'Chủ hàng đồng ý trong lượt chạy thử' }));
      if (r.ok) Object.assign(s.bill, { status: 'CONFIRMED', answeredOn: s.today });
      return r.ok ? { ...r, log: ['BI-04', 'Thanh Mai', 'Ghi nhận chủ hàng đồng ý'] } : r;
    },
    finish(s) {
      const r = inside(s, () => RULES.closeBill({ bill: BILL, user: 'thu.acc' }));
      if (r.ok) Object.assign(s.bill, { status: 'CLOSED', closedOn: s.today, dueOn: r.dueOn, file: r.file });
      return r.ok ? { ...r, log: ['BI-05', 'Anh Thư', 'Chốt kỳ, khóa bảng phí'] } : r;
    }
  };
  const nextAfterReceive = s => { if (s.scanned === s.joint.good && !s.lpns.some(l => l.hold)) s.step = 'store'; };
  const AT = { send: ['send'], count: ['count'], receive: ['receive', 'decide'], store: ['store', 'close'], order: ['order', 'bill'], pick: ['pick', 'cancelStart'], ship: ['ship', 'cancelStart', 'cancel'], cancel: ['cancel'], bill: ['approve', 'confirm', 'finish'] };

  // Làm một việc trên bản sao: được thì trả trạng thái mới, bị chặn thì trạng thái cũ giữ nguyên
  function act(state, name, data = {}) {
    if (!AT[state.step]?.includes(name)) return { state, result: no('RUN_STEP') };
    const s = copy(state), result = DO[name](s, data);
    if (!result.ok) return { state, result };
    s.log.push([s.today, ...result.log]);
    return { state: s, result };
  }
  const billOf = s => inside(s, () => RULES.billAmount({ bill: BILL }));
  // Cùng số pallet và ngày này, hợp đồng của đối tác khác ra bao nhiêu
  const compare = s => { const p = period(s), stays = inside(s, () => SEED.palletStays);
    return PARTNERS.filter(c => RULES.termOn(c, IN_ON, 'STORE')).map(c => ({ supplier: c, ...inside(s, () => { const q = RULES.billPeriod({ supplier: c, on: IN_ON }); return RULES.buildBill({ supplier: c, from: q.from, to: q.to, stays: stays.map(x => ({ ...x, owner: c })), events: s.events.map(e => ({ ...e, owner: c })), comps: [] }); }) })); };
  // Từng ngày trong kỳ của một pallet: chưa có, miễn phí, tính tiền, đã xuất
  const days = (s, l) => { const p = period(s), stay = { in: IN_ON, out: l.out || null }, out = [];
    for (let d = p.from; d <= p.to; d = RULES.addDays(d, 1)) out.push({ d, kind: d < IN_ON ? 'none' : l.out && d >= l.out ? 'gone' : inside(s, () => RULES.storageDays({ supplier: s.supplier, stay, from: d, to: d })).days ? 'paid' : 'free' });
    return out; };
  return { start, act, inside, suggest, period, setting, skuOf, billOf, compare, days, item, kgOf, PARTNERS, TEXT, IN_ON, ASN, BILL };
})();
