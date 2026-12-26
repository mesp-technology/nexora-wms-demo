// Kiểm hai trang chạy thử: Chạy thử một vòng và Thử một đối tác mới. So tổng tiền với số tính tay từ hợp đồng. check.cjs gọi file này.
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
  // Thử một đối tác mới. Hàng mẫu 180 can mỗi pallet, xe đến 12/01/2027, tính tới hết tháng 01
  const TRIAL = X.TRIAL, trial = (type, vol = {}, edit = () => {}) => { const t = TRIAL.from(type); edit(t); return TRIAL.run(t, { ...TRIAL.volume(type), ...vol }); }, hold = t => { t.policy.overdueDebtMode = 'HOLD'; };
  const TOTALS = [
    // Pallet xuất 17/01 tính 5 ngày, pallet ở lại 20 ngày: 25 × 6.500 + 2 × 40.000 + 40.000
    ['gửi theo pallet', ['PALLET'], 282500],
    // 80 m² × 120.000 + 3 giờ × 90.000
    ['thuê diện tích', ['AREA'], 9870000],
    ['trọn gói', ['ALL_IN'], 15000000],
    // 2 pallet × 20 ngày × 6.500 + 20 đơn × 9.000 + 60 món × 1.200 + 1 phiếu trả × 15.000
    ['giao hàng lẻ', ['RETAIL'], 527000],
    // 2 pallet × 55.000 + phụ phí xe đến lúc 19 giờ 150.000
    ['trung chuyển', ['XDOCK'], 260000],
    ['trung chuyển, xe đến ban ngày', ['XDOCK', { hour: 9 }], 110000],
    // Chờ quá 24 giờ nên lên kệ từ 13/01, giao 15/01: phí chuyển thẳng 110.000 + 2 pallet × 2 ngày × 8.000
    ['trung chuyển, chờ 3 ngày', ['XDOCK', { days: 3, hour: 9 }], 142000],
    // Phụ phí xe đêm vẫn thu khi hàng nằm lại
    ['trung chuyển, xe đêm, chờ 3 ngày', ['XDOCK', { days: 3 }], 292000],
    // Giao một pallet, pallet kia lên kệ từ 13/01 tới hết tháng: 110.000 + 19 ngày × 8.000
    ['trung chuyển, còn một pallet chưa giao', ['XDOCK', { items: 180, hour: 9 }], 262000],
    // Bỏ hết phí chuyển thẳng thì thu theo pallet nằm kệ như thường, không có phí nhập trong hợp đồng
    ['trung chuyển, không khai phí chuyển thẳng', ['XDOCK', { days: 3 }, t => { t.otherFees = []; }], 32000],
    // Đơn đã có sẵn: chuyển thẳng một pallet, pallet còn lại lên kệ và thu phí nhập như thường: 40.000 + 19 ngày × 6.500
    ['gửi theo pallet, chuyển thẳng một nửa', ['PALLET', { days: 0 }, t => { t.steps.PUTAWAY = 'ON_DEMAND'; }], 163500],
    // 80 m² có 64 ô nên 5 pallet vẫn vừa: 9.600.000 + 3 × 90.000
    ['thuê diện tích, 5 pallet', ['AREA', { pallets: 5 }], 9870000],
    // 4 m² được 3 ô, 5 pallet: hai pallet dư ra kệ chung. Pallet xuất trước nằm trong khu thuê: 480.000 + 2 × 20 ngày × 6.500 + 270.000
    ['thuê diện tích, phần dư ra kệ chung', ['AREA', { pallets: 5 }, t => { t.rentedM2 = 4; t.policy.storageZoneMode = 'OVERFLOW'; t.fees.PALLET_DAY = 6500; }], 1010000],
    // Có phí chuyển thẳng thì không thu thêm phí nhập, phí xuất
    ['trung chuyển, có cả phí nhập và xuất', ['XDOCK', { hour: 9 }, t => { t.fees.PALLET_IN = 40000; t.fees.PALLET_OUT = 40000; }], 110000],
    // Kiểm chất lượng có phí thì thu: 282.500 + 2 pallet × 30.000
    ['gửi theo pallet, thu phí kiểm chất lượng', ['PALLET', {}, t => { t.steps.QC = 'REQUIRED'; t.otherFees = [{ code: 'EXTRA_1', name: 'Kiểm', event: 'QC', per: 'PALLET', rate: 30000 }]; }], 342500],
    ['còn nợ, có phiếu ngoại lệ đủ số', ['PALLET', { debt: true, items: 50, pass: 50 }, hold], 380000],
    ['còn nợ, hợp đồng vẫn cho xuất', ['RETAIL', { debt: true }], 527000]
  ];
  for (const [name, args, want] of TOTALS) { const r = trial(...args); must(r.ok && r.total === want, `Thử đối tác ${name}: ra ${r.total} ${r.code}, đúng phải là ${want}`); }
  // 2 pallet × 180 can × 119.000
  must(trial('SELL').pay === 42840000 && trial('SELL').total === 0, 'Thử đối tác bán hàng: sai tiền hàng hoặc có phí kho');
  const HALTS = [
    [['PALLET', { unsigned: true }], 'SIGNATURE_MISSING'], [['PALLET', { debt: true }, hold], 'OUTBOUND_DEBT_HOLD'], [['PALLET', { debt: true, pass: 50 }, hold], 'EXCEPTION_OVER_MAX'], [['XDOCK', { items: 90 }], 'STEP_WHOLE_PALLET_ONLY'],
    // Thuê 4 m² chỉ được 3 ô
    [['AREA', { pallets: 5 }, t => { t.rentedM2 = 4; }], 'NO_LOCATION'],
    [['PALLET', { pallets: 0 }], 'TRIAL_RANGE'], [['PALLET', { days: NaN }], 'TRIAL_RANGE'], [['PALLET', { items: 361 }], 'TRIAL_TOO_MANY'], [['RETAIL', { returns: 61 }], 'TRIAL_RETURN'],
    [['PALLET', {}, t => { t.steps.JOINT = 'OFF'; }], 'STEP_LOCKED'], [['PALLET', {}, t => { t.fees.PALLET_DAY = 0; }], 'FEE_INVALID']
  ];
  for (const [args, code] of HALTS) { const r = trial(...args); must(!r.ok && r.code === code, `Thử đối tác ${args[0]}: phải bị chặn ${code}, đang ra ${r.code}`); }
  // Bước và phí lệch nhau thì báo; mẫu gốc thì không báo gì
  const gaps = (type, steps = {}) => { const t = TRIAL.from(type); Object.assign(t.steps, steps); return TRIAL.gaps(t).map(g => `${g.code} ${g.step || g.fee}`).join(', '); };
  X.SEED.partnerTypes.forEach(t => must(gaps(t.code) === '', `Mẫu ${t.name}: đang báo lệch ${gaps(t.code)}`));
  const GAPS = [['XDOCK', { PUTAWAY: 'REQUIRED' }, 'STEP_NO_FEE PUTAWAY, FEE_NO_WORK XD_PALLET, FEE_NO_WORK XD_NIGHT'], ['RETAIL', { PACK: 'OFF' }, 'FEE_PART_WORK ITEM_OUT'], ['RETAIL', { PACK: 'OFF', PICK: 'OFF' }, 'FEE_NO_WORK ITEM_OUT'], ['PALLET', { QC: 'REQUIRED', COUNT: 'REQUIRED' }, 'STEP_NO_FEE QC, STEP_NO_FEE COUNT'], ['XDOCK', { PUTAWAY: 'ON_DEMAND' }, 'STEP_NO_FEE PUTAWAY'], ['PALLET', { PUTAWAY: 'ON_DEMAND' }, 'STEP_NO_FEE PUTAWAY'], ['PALLET', { QC: 'OFF' }, ''], ['ALL_IN', { PUTAWAY: 'OFF' }, ''], ['AREA', { SERVICE: 'OFF' }, 'FEE_NO_WORK LABOR']];
  for (const [type, steps, want] of GAPS) must(gaps(type, steps) === want, `Lệch bước và phí ${type}: ra "${gaps(type, steps)}", đúng phải là "${want}"`);
  // Để lâu hơn hoặc gửi nhiều pallet hơn thì tiền không được giảm, với mọi mẫu và mọi mức của từng bước. Có giảm thì phải kèm lời nhắc bước và phí lệch nhau.
  let grid = 0;
  for (const p of X.SEED.partnerTypes.filter(x => x.kind === 'STORE')) for (const s of X.SEED.flowSteps.filter(x => !x.locked)) for (const lv of ['REQUIRED', 'ON_DEMAND', 'OFF']) {
    const t = TRIAL.from(p.code); t.steps[s.key] = lv;
    for (const [key, list] of [['days', [0, 1, 2, 5, 18]], ['pallets', [2, 3, 5]]]) { let was = 0;
      for (const v of list) { const r = TRIAL.run(t, { ...TRIAL.volume(p.code), pallets: 2, [key]: v }); grid++; if (!r.ok) continue; must(r.total >= was || TRIAL.gaps(t).length, `${p.name}, ${s.name} ${lv}, ${key} ${v}: tiền giảm từ ${was} còn ${r.total} mà không có lời nhắc`); was = r.total; } }
  }
  const e = TRIAL.breakEven(); must(e.areaFrom === 48 && e.flatFrom === 75 && e.cells === 64, `Số pallet có lợi: ra ${e.areaFrom}, ${e.flatFrom}, ${e.cells} ô`);
  must(JSON.stringify(X.SEED) === before, 'Chạy thử làm thay đổi dữ liệu mẫu');
  return `Chạy thử một vòng: ${LOOPS.length} vòng tới chốt kỳ, ${STOPS.length} chỗ phải bị chặn. Thử một đối tác mới: ${TOTALS.length + 1} lượt ra đúng tiền, ${HALTS.length} chỗ phải bị chặn, ${grid} lượt dò tiền không giảm vô lý`;
};
