// Kiểm trang Chạy thử một vòng: đi hết từ gửi hàng tới chốt kỳ, so tổng tiền với số tính tay từ hợp đồng. check.cjs gọi file này.
module.exports = (X, must) => {
  const RUN = X.RUN, before = JSON.stringify(X.SEED), signed = { lot: 'THU-01', expiry: '2027-10-20', receiverSigned: true, delivererSigned: true };
  const loop = ({ supplier, qty, count, accept = true, ship, cancel }) => {
    let s = RUN.start(); const go = (name, data) => { const r = RUN.act(s, name, data); if (!r.result.ok) throw Error(`${name}: ${r.result.code}`); s = r.state; };
    go('send', { supplier, qty }); go('count', { ...signed, delivered: qty, ...count });
    while (s.step === 'receive') { const h = s.lpns.find(l => l.hold); h ? go('decide', { code: h.code, accept }) : go('receive', { qty: Math.min(RUN.item(s).uoms.pallet, s.joint.good - s.scanned) }); }
    for (let l; (l = s.lpns.find(l => !l.location));) go('store', { code: l.code, location: RUN.suggest(s, l).location });
    go('close');
    if (ship) {
      go('order', { qty: ship, shipOn: '2027-01-20', customer: 'Đại lý mẫu', lot: supplier === 'NCC-003' ? s.lot : undefined });
      while (s.step === 'pick') { const p = s.order.picks.find(p => p.picked === undefined); go('pick', { lpn: p.lpn, qty: p.qty }); }
      if (cancel) go('cancel', { reason: 'Khách báo hủy sau khi đã lấy hàng', restockScans: s.order.picks.filter(p => p.picked > 0).map(p => { const l = s.lpns.find(x => x.code === p.lpn); return { lpn: p.lpn, location: l.location, serials: p.serials || [], by: 'viet.pck', at: `${s.today} 17:00` }; }) });
      else go('ship', { pallets: 1, driver: 'Tài xế mẫu', plate: '51C-000.01', pickerSigned: true, driverSigned: true });
    }
    ['bill', 'approve', 'confirm', 'finish'].forEach(x => go(x));
    const sum = (a, f) => a.reduce((n, x) => n + f(x), 0), got = sum(s.lpns, l => l.base), left = sum(s.lpns, l => l.onHand), out = sum(s.ships, x => x.qty);
    must(left + out === got, `Chạy thử ${supplier}: nhập ${got} khác còn ${left} cộng xuất ${out}`); must(s.bill.status === 'CLOSED', `Chạy thử ${supplier}: chưa chốt được kỳ`);
    return RUN.billOf(s).total;
  };
  const rice = { supplier: 'NCC-001', qty: 400 };
  const LOOPS = [
    // Miễn 3 ngày đầu: pallet xuất 20/01 tính 5 ngày, pallet ở lại tính 17 ngày. 22 × 6.000 + 2 × 40.000 + 40.000
    ['theo pallet', { ...rice, ship: 200 }, 252000],
    // 2 × 17 × 6.000 + 2 × 40.000
    ['không xuất', rice, 284000],
    // Giao dư 4 bao, chủ hàng đồng ý thì thành pallet thứ ba: (5 + 17 + 17) × 6.000 + 3 × 40.000 + 40.000
    ['giao dư, nhận', { ...rice, count: { delivered: 404 }, ship: 200 }, 394000],
    ['giao dư, trả', { ...rice, count: { delivered: 404 }, accept: false, ship: 200 }, 252000],
    ['cận hạn, nhận', { ...rice, count: { expiry: '2027-06-01' }, ship: 200 }, 252000],
    // Hủy sau khi đã lấy một pallet: hàng vẫn ở kho, không có phí xuất; Minh Phát không có phí hủy.
    ['hủy sau khi lấy hàng', { ...rice, ship: 200, cancel: true }, 284000],
    // 80 m² × 120.000 + 2 × 40.000 + 40.000
    ['theo diện tích', { supplier: 'NCC-003', qty: 360, ship: 180 }, 9720000],
    ['trọn gói', { supplier: 'NCC-004', qty: 360, ship: 180 }, 15000000]
  ];
  for (const [name, input, want] of LOOPS) try { const got = loop(input); must(got === want, `Chạy thử ${name}: ra ${got}, đúng phải là ${want}`); } catch (e) { must(false, `Chạy thử ${name}: ${e.message}`); }

  // Mỗi dãy bước dưới đây phải bị chặn ở bước cuối, đúng lý do
  const send = ['send', rice], count = more => ['count', { ...signed, delivered: 400, ...more }], store = (code, location) => ['store', { code, location }], order = more => ['order', { qty: 200, shipOn: '2027-01-20', customer: 'Đại lý mẫu', ...more }];
  const A = 'LPN-00000901', B = 'LPN-00000902', toShelf = [send, count(), ['receive', { qty: 200 }], ['receive', { qty: 200 }]], stored = [...toShelf, store(A, 'A-01-1-01'), store(B, 'A-01-1-02'), ['close']], held = [...stored, order()];
  const STOPS = [
    [[['send', { supplier: 'NCC-005', qty: 180 }]], 'CONTRACT_MISSING'], [[['send', { ...rice, qty: 5000 }]], 'RUN_FULL'], [[['close']], 'RUN_STEP'],
    [[send, count({ delivererSigned: false })], 'SIGNATURE_MISSING'], [[send, count({ damaged: 4 })], 'PHOTO_REQUIRED'], [[send, count({ damaged: 4, photo: true })], 'CONDITION_NOT_CONFIRMED'], [[send, count({ expiry: '2027-01-01' })], 'RUN_EXPIRED'], [[send, count({ lot: ' ' })], 'LOT_REQUIRED'],
    [[send, count(), ['receive', { qty: 201 }]], 'LPN_OVER_CAPACITY'], [[send, count(), ['receive', { qty: NaN }]], 'QTY_NOT_INTEGER'],
    [[...toShelf, store(A, 'C-01-1-03')], 'LOCATION_TEMP_MISMATCH'], [[...toShelf, store(A, 'A-01-3-01')], 'LOCATION_OVER_WEIGHT'], [[...toShelf, store(A, 'A-01-2-03')], 'LOCATION_OWNER_RESERVED'], [[...toShelf, store(A, 'A-01-1-01'), store(B, 'A-01-1-01')], 'LOCATION_OCCUPIED'], [[...toShelf, ['close']], 'PUTAWAY_PENDING'],
    [[...stored, order({ shipOn: '2027-02-02' })], 'RUN_SHIP_DATE'], [[...stored, order({ customer: '' })], 'SHIP_TO_REQUIRED'],
    [[...held, ['pick', { lpn: B, qty: 200 }]], 'WRONG_ALLOCATED_LPN'], [[...held, ['pick', { lpn: A, qty: 190 }]], 'REASON_REQUIRED'], [[...held, ['pick', { lpn: A, qty: 0, reason: 'Không thấy hàng' }], ['ship', { pallets: 0 }]], 'RUN_NOTHING_PICKED'],
    [[...held, ['pick', { lpn: A, qty: 200 }], ['ship', { pallets: 1, driver: 'Tài xế mẫu', plate: '51C-000.01', pickerSigned: true }]], 'SIGNATURE_MISSING'],
    [[...held, ['pick', { lpn: A, qty: 200 }], ['cancel', { reason: 'Khách hủy nhưng chưa quét trả kệ', restockScans: [] }]], 'RESTOCK_SCAN_REQUIRED']
  ];
  for (const [steps, code] of STOPS) {
    let s = RUN.start(), r;
    steps.forEach(([name, data], k) => { r = RUN.act(s, name, data); s = r.state; must(k === steps.length - 1 || r.result.ok, `Chạy thử, trước khi thử ${code}: ${name} bị chặn ${r.result.code}`); });
    must(!r.result.ok && r.result.code === code, `Chạy thử: ${steps.at(-1)[0]} phải bị chặn ${code}, đang ra ${r.result.code}`); must(X.LABELS[code] || RUN.TEXT[code], `Chạy thử: ${code} chưa có câu thông báo`);
  }
  must(JSON.stringify(X.SEED) === before, 'Chạy thử làm thay đổi dữ liệu mẫu');
  return `Chạy thử một vòng: ${LOOPS.length} vòng tới chốt kỳ, ${STOPS.length} chỗ phải bị chặn`;
};
