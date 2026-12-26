// Quy tắc nghiệp vụ module Xuất kho (OU-01 đến OU-05), hàm thuần không sửa SEED.
Object.assign(RULES, (() => {
  const no = (code, more) => ({ ok: false, code, ...more });
  const yes = (code, more) => ({ ok: true, code, ...more });

  // Nợ quá hạn lấy từ bản đồng bộ kế toán. Chỉ hợp đồng chọn HOLD mới chặn; đã trả đủ thì không chặn.
  // exception: mã phiếu ngoại lệ đã duyệt, chỉ mở đúng mã hàng và số lượng ghi trên phiếu. lines: hàng của lần xuất này.
  function debtHold({ owner, on = SEED.today, debts = SEED.receivables, exception, lines = [], doc, order }) {
    if (owner === 'OWN') return null;
    const c = RULES.termOn(owner, on, 'STORE') || RULES.latestContract(owner, on);
    if (!c || RULES.policyOf(c, 'overdueDebtMode', on).value !== 'HOLD') return null;
    const due = (debts || []).filter(d => d.owner === owner && d.dueOn < on && d.amount - (d.paidAmount || 0) > 0);
    const amount = due.reduce((a, d) => a + d.amount - (d.paidAmount || 0), 0);
    if (!(amount > 0)) return null;
    const pass = exception || SEED.outboundOrders.find(o => o.order === order)?.exception;
    if (pass) {
      const other = lines.find(l => l.sku !== lines[0].sku), r = other ? no('EXCEPTION_WRONG_DOC', { sku: other.sku }) : RULES.exceptionCheck({ code: pass, kind: 'DEBT', owner, doc, sku: lines[0]?.sku, qty: lines.reduce((a, l) => a + (l.qty || 0), 0), order, on });
      return r.ok ? null : r;
    }
    return no('OUTBOUND_DEBT_HOLD', { owner, amount, bills: due.map(d => d.bill), source: 'ACCOUNTING_SYNC' });
  }

  // OU-01: tạo đơn xuất nội bộ (OWN) hoặc lệnh xuất hàng gửi (STORE, cho phép cả khi hợp đồng đã hết hạn)
  function createOutbound({ owner, lines, role, managerPresent = false, on = SEED.today, debts = SEED.receivables, exception, requestDoc }) {
    const stop = RULES.deny('order.create', { role, managerPresent });
    if (stop) return no(stop);
    if (!owner || (owner !== 'OWN' && !SEED.suppliers.some(s => s.code === owner))) return no('OWNER_UNKNOWN');
    if (owner !== 'OWN' && !RULES.latestContract(owner, on, 'STORE')) return no('CONTRACT_MISSING');
    const held = debtHold({ owner, on, debts, exception, doc: requestDoc, lines: (lines || []).map(l => ({ sku: l.sku, qty: (RULES.item(l.sku)?.uoms[l.uom] || 0) * l.qty })) });
    if (held) return held;
    if (!lines || !lines.length) return no('ORDER_NO_LINES');
    const out = [];
    for (const l of lines) {
      if (l.owner && l.owner !== owner) return no('MIXED_OWNER_ORDER');
      const it = RULES.item(l.sku);
      if (!it) return no('ITEM_UNKNOWN');
      const f = it.uoms[l.uom];
      if (!f) return no('UOM_UNKNOWN');
      if (!Number.isInteger(l.qty) || l.qty <= 0) return no('QTY_NOT_INTEGER');
      out.push({ sku: l.sku, base: l.qty * f });
    }
    const contractExpired = owner !== 'OWN' && !RULES.termOn(owner, on, 'STORE');
    return yes('OK', { kind: owner === 'OWN' ? 'BUY' : 'STORE', owner, lines: out, ...(exception ? { exception } : {}), ...(contractExpired ? { contractExpired: true } : {}) });
  }

  // OU-01: nạp đơn xuất từ Excel. Một dòng sai thì chưa ghi đơn nào, giống nạp PO
  function importOrders({ rows, role, user, managerPresent = false, on = SEED.today, debts = SEED.receivables }) {
    const stop = RULES.deny('order.create', { role, user, managerPresent });
    if (stop) return no(stop);
    if (!rows?.length) return no('IG_FILE_EMPTY');
    const errors = [], seen = new Set();
    rows.forEach((x, k) => {
      const it = RULES.item(x.sku), same = rows.filter(y => y.order === x.order), first = same[0], key = `${x.order}|${x.sku}|${x.uom}`;
      const storeContract = x.owner !== 'OWN' && RULES.latestContract(x.owner, on, 'STORE'), held = storeContract && debtHold({ owner: x.owner, on, debts });
      const code = !x.order ? 'ORDER_NO_REQUIRED' : SEED.outboundOrders.some(o => o.order === x.order) || SEED.shippedRefs.some(o => o.order === x.order) ? 'ORDER_NO_EXISTS'
        : x.owner !== 'OWN' && !SEED.suppliers.some(s => s.code === x.owner) ? 'OWNER_UNKNOWN' : x.owner !== first.owner ? 'MIXED_OWNER_ORDER'
        : x.owner !== 'OWN' && !storeContract ? 'CONTRACT_MISSING' : held ? held.code
        : !x.customer?.trim() ? 'SHIP_TO_REQUIRED' : x.customer !== first.customer || x.shipBy !== first.shipBy ? 'ORDER_HEADER_MISMATCH' : !x.shipBy || x.shipBy < on ? 'SHIP_DATE_INVALID'
        : !it ? 'ITEM_UNKNOWN' : !it.uoms[x.uom] ? 'UOM_UNKNOWN' : !Number.isInteger(x.qty) || x.qty <= 0 ? 'QTY_NOT_INTEGER' : seen.has(key) ? 'ROW_DUPLICATED' : null;
      seen.add(key); if (code) errors.push({ row: k + 2, code });
    });
    return errors.length ? no('IMPORT_HAS_ERRORS', { errors }) : yes('OK', { orders: new Set(rows.map(x => x.order)).size, lines: rows.length });
  }

  const lotRecalled = (owner, sku, lot, recalledLots = [], recalls = SEED.recalls) => recalledLots.includes(`${owner}|${sku}|${lot}`) || RULES.recallKeys(recalls).includes(`${owner}|${sku}|${lot}`);

  // Thứ tự lấy hàng. Ngày trống xếp sau cùng; cùng hạng thì theo mã LPN để kết quả luôn như nhau.
  const FAR = '9999-12-31', by = (...keys) => (a, b) => { for (const k of keys) { const c = String(k(a)).localeCompare(String(k(b))); if (c) return c; } return a.lpn.localeCompare(b.lpn); };
  const expiryOf = r => r.expiry || FAR;
  const PICK_ORDER = {
    NEAR_FIRST_FEFO: by(r => r.nearExpiry ? 0 : 1, r => r.lastShipOn || FAR, expiryOf),
    FEFO: by(expiryOf), FIFO: by(r => r.receivedOn, expiryOf), OWNER_LOT: by(expiryOf)
  };
  // OU-02: phân bổ tách theo chủ hàng. Thứ tự lấy và hạn dùng còn lại vào ngày giao theo hợp đồng của chủ hàng; hàng nội bộ theo mức chung của kho.
  function allocateOrder({ owner, sku, qty, minOutDays = 0, lots, recalledLots = [], recalls = SEED.recalls, on = SEED.today, shipBy = on, fullLpnCode, role = 'PLANNER', managerPresent = false, debts = SEED.receivables, exception, orderNo }) {
    const stop = RULES.deny('order.allocate', { role, managerPresent, on });
    if (stop) return no(stop);
    if (owner !== 'OWN' && !RULES.latestContract(owner, on, 'STORE')) return no('CONTRACT_MISSING');
    const held = debtHold({ owner, on, debts, exception, order: orderNo, lines: [{ sku, qty }] });
    if (held) return held;
    // Đối tác đã hết hợp đồng vẫn xuất hàng theo điều khoản của hợp đồng cuối
    const c = owner === 'OWN' ? null : RULES.termOn(owner, on, 'STORE') || RULES.latestContract(owner, on), order = RULES.policyOf(c, 'pickOrder', on), days = Math.max(minOutDays, RULES.policyOf(c, 'minOutDays', on).value);
    if (order.value === 'OWNER_LOT' && !lots?.length) return no('OWNER_LOT_REQUIRED');
    if (!Number.isInteger(qty) || qty <= 0) return no('QTY_NOT_INTEGER');
    // Chặn xuất nguyên pallet hỗn hợp nếu đơn không lấy hết mọi dòng trên LPN, hoặc sai chủ hàng
    if (fullLpnCode) {
      const allLines = SEED.inventory.filter(x => x.lpn === fullLpnCode);
      if (!allLines.length) return no('LPN_NOT_FOUND');
      if (allLines.some(l => l.owner !== owner)) return no('LPN_OWNER_MISMATCH');
      const totalOnLpn = allLines.reduce((a, l) => a + l.onHand, 0);
      const takesAll = allLines.every(l => l.sku === sku && l.allocated === 0 && l.blocked === 0) && totalOnLpn <= qty;
      if (allLines.length > 1 && !takesAll) return no('MIXED_LPN_PARTIAL_PICK', { lineCount: allLines.length });
      if (allLines.some(l => l.sku !== sku)) return no('MIXED_LPN_PARTIAL_PICK', { lineCount: allLines.length });
    }
    const pool = SEED.inventory
      .filter(r => r.owner === owner && r.sku === sku && RULES.availOf(r, on, recalls) > 0)
      .filter(r => order.value !== 'OWNER_LOT' || lots.includes(r.lot))
      .filter(r => !fullLpnCode || r.lpn === fullLpnCode)
      .filter(r => !lotRecalled(r.owner, r.sku, r.lot, recalledLots, recalls))
      // Tính theo ngày giao: hàng phải còn hạn và chưa quá ngày xuất chót vào hôm đó
      .filter(r => !r.expiry || RULES.daysLeft(r.expiry, shipBy) >= days)
      .filter(r => !r.lastShipOn || shipBy <= r.lastShipOn)
      .sort(PICK_ORDER[order.value]);
    let need = qty;
    const picks = [];
    for (const r of pool) {
      if (need <= 0) break;
      const take = Math.min(need, RULES.availOf(r, on, recalls));
      const lpnLineCount = SEED.inventory.filter(x => x.lpn === r.lpn).length;
      const pickMode = lpnLineCount === 1 && take === r.onHand ? 'FULL_LPN' : 'PARTIAL';
      picks.push({ lpn: r.lpn, lot: r.lot, expiry: r.expiry, qty: take, nearExpiry: !!r.nearExpiry, lastShipOn: r.lastShipOn || null, pickMode, receivedOn: r.receivedOn });
      need -= take;
    }
    if (!picks.length) return no('NO_AVAILABLE_STOCK', { owner, sku, short: qty });
    const broken = c && RULES.stepOf(c, 'PICK', on) === 'OFF' && picks.find(p => p.pickMode !== 'FULL_LPN');
    if (broken) return no('STEP_WHOLE_PALLET_ONLY', { contract: c.contract, lpn: broken.lpn });
    if (need > 0) return yes('PARTIAL_ALLOCATION', { allocated: qty - need, short: need, picks, order: order.value, source: order.source });
    return yes('OK', { allocated: qty, short: 0, picks, order: order.value, source: order.source });
  }

  // OU-03: quét lấy hàng tại kệ (kiểm đúng chủ, LPN, lô, trạng thái Khả dụng, hạn dùng, thu hồi và serial)
  function pickScan({ owner, expectedLpn, scannedLpn, sku, lot, allocatedQty, qty, serials, shortReason, scanId, seenScanIds = [], sameBody, scanAgeHours, recalledLots = [], recalls = SEED.recalls, on = SEED.today, role = 'PICKER', user, managerPresent = false, debts = SEED.receivables, exception, orderNo, storedResponse }) {
    const stop = RULES.deny('pick', { role, user, managerPresent, on });
    if (stop) return no(stop);
    const held = debtHold({ owner, on, debts, exception, order: orderNo, lines: [{ sku, qty }] });
    if (held) return held;
    const again = RULES.replay({ scanId, seenScanIds, sameBody, scanAgeHours, on, response: storedResponse });
    if (again) return again;
    const it = RULES.item(sku);
    if (it.lot && !lot) return no('LOT_REQUIRED');
    const row = SEED.inventory.find(r => r.lpn === scannedLpn && r.sku === sku && (lot === undefined || r.lot === lot));
    if (!row) return no('LPN_LINE_NOT_FOUND');
    if (row.owner !== owner) return no('LPN_OWNER_MISMATCH');
    if (expectedLpn && scannedLpn !== expectedLpn) return no('WRONG_ALLOCATED_LPN');
    if (row.status !== 'AVAILABLE') return no('STOCK_NOT_AVAILABLE');
    if (row.expiry && RULES.daysLeft(row.expiry, on) <= 0) return no('EXPIRED');
    if (row.lastShipOn && on > row.lastShipOn) return no('LAST_SHIP_PASSED');
    if (lotRecalled(row.owner, row.sku, row.lot, recalledLots, recalls)) return no('LOT_UNDER_RECALL');
    if (!Number.isInteger(qty) || qty < 0 || !Number.isInteger(allocatedQty) || allocatedQty < 0) return no('QTY_NOT_INTEGER');
    if (qty > row.onHand - row.blocked || allocatedQty > row.onHand - row.blocked) return no('PICK_EXCEEDS_STOCK', { onHand: row.onHand, blocked: row.blocked });
    if (qty > allocatedQty) return no('PICK_EXCEEDS_ALLOCATED', { allocated: allocatedQty });
    const by = RULES.countingAt(row.location);
    if (by) return no('LOCATION_COUNTING', { by });
    if (qty < allocatedQty && !shortReason?.trim()) return no('REASON_REQUIRED');
    if (it.serial) {
      const s = serials || [];
      if (s.length !== qty || new Set(s).size !== s.length) return no('SERIAL_COUNT_MISMATCH', { expected: qty, scanned: s.length });
      if (s.some(x => !(row.serials || []).includes(x))) return no('SERIAL_NOT_ON_LPN');
    }
    return yes(qty < allocatedQty ? 'SHORT_PICK' : 'OK', { picked: qty, short: allocatedQty - qty });
  }

  // OU-04: đóng gói & kiểm đếm cuối trước khi bàn giao xe
  function packOrder({ owner, sku, allocatedQty, pickedQty, shortClosed = false, tempC, palletsOut = 1, role = 'PICKER', managerPresent = false, on = SEED.today, debts = SEED.receivables, exception, orderNo }) {
    const stop = RULES.deny('pack', { role, managerPresent, on });
    if (stop) return no(stop);
    const held = owner ? debtHold({ owner, on, debts, exception, order: orderNo, lines: [{ sku, qty: pickedQty }] }) : null;
    if (held) return held;
    const it = RULES.item(sku);
    if (!it) return no('ITEM_UNKNOWN');
    if (!Number.isInteger(allocatedQty) || allocatedQty <= 0 || !Number.isInteger(pickedQty) || pickedQty < 0) return no('QTY_NOT_INTEGER');
    if (pickedQty > allocatedQty) return no('PICK_EXCEEDS_ALLOCATED', { allocated: allocatedQty, picked: pickedQty });
    if (pickedQty !== allocatedQty && !shortClosed) return no('PACK_QTY_MISMATCH', { diff: pickedQty - allocatedQty });
    if (it.temp === 'COOL') {
      if (typeof tempC !== 'number' || Number.isNaN(tempC)) return no('QC_TEMP_REQUIRED');
      if (tempC < it.tempMin || tempC > it.tempMax) return no('QC_TEMP_OUT_OF_RANGE', { tempC });
    }
    if (!Number.isInteger(palletsOut) || palletsOut < 0 || (pickedQty > 0 && palletsOut < 1)) return no('QTY_NOT_INTEGER');
    return yes('OK', { packed: pickedQty, palletsOut });
  }

  // Hủy đơn chưa giao xe: nhả phân bổ; phần đã lấy phải quét xác nhận đưa về kệ, không cộng tồn lần nữa.
  function cancelOutbound({ orderNo, reason, restockScans = [], role, user, managerPresent = false, on = SEED.today, order: orderOverride, inventory = SEED.inventory }) {
    const stop = RULES.deny('order.cancel', { role, user, managerPresent, on });
    if (stop) return no(stop);
    const order = orderOverride || SEED.outboundOrders.find(o => o.order === orderNo);
    if (!order) return no('ORDER_NOT_FOUND');
    if (order.status === 'SHIPPED') return no('ORDER_ALREADY_SHIPPED');
    if (!['OPEN', 'ALLOCATED', 'PICKING', 'PACKED'].includes(order.status)) return no('ORDER_NOT_CANCELLABLE', { status: order.status });
    if (!reason?.trim()) return no('REASON_REQUIRED');
    if (!Array.isArray(restockScans) || restockScans.some(s => !s?.lpn)) return no('RESTOCK_SCAN_INVALID');
    // Một serial chỉ được xuất hiện trong một lần quét trả kệ, kể cả khi có nhiều dòng quét.
    const scannedSerials = new Set();
    for (const scan of restockScans) for (const sn of scan.serials || []) {
      if (scannedSerials.has(sn)) return no('RESTOCK_SERIAL_MISMATCH', { serial: sn, reason: 'DUPLICATE_SCAN' });
      scannedSerials.add(sn);
    }
    const allocations = order.allocations || [], totals = new Map();
    // Cộng trước theo dòng tồn để hai dòng phân bổ trùng không thể nhả vượt số đang giữ.
    for (const a of allocations) {
      if (!Number.isInteger(a.qty) || a.qty <= 0 || !Number.isInteger(a.picked || 0) || (a.picked || 0) > a.qty) return no('CANCEL_ALLOCATION_MISMATCH', { lpn: a.lpn });
      const k = `${a.lpn}|${a.sku}|${a.lot || ''}`, t = totals.get(k) || { qty: 0, picked: 0 };
      t.qty += a.qty; t.picked += a.picked || 0; totals.set(k, t);
    }
    for (const [k, t] of totals) {
      const [lpn, sku, lot] = k.split('|'), row = inventory.find(r => r.lpn === lpn && r.sku === sku && (r.lot || '') === lot && r.owner === order.owner);
      if (!row || row.allocated < t.qty) return no('CANCEL_ALLOCATION_MISMATCH', { lpn, allocated: row?.allocated || 0, need: t.qty });
    }
    const released = [], movements = [], remainingScans = [...restockScans];
    const sameSerials = (a, b) => a.length === b.length && new Set(a).size === a.length && a.every(x => b.includes(x));
    for (const a of allocations) {
      const row = inventory.find(r => r.lpn === a.lpn && r.sku === a.sku && (r.lot || null) === (a.lot || null) && r.owner === order.owner);
      released.push({ lpn: a.lpn, sku: a.sku, lot: a.lot, qty: a.qty, status: 'RELEASED', ...(a.serials ? { serials: a.serials, serialStatus: 'IN_STOCK' } : {}) });
      if (a.picked > 0) {
        const serialItem = RULES.item(a.sku).serial, expectedSerials = a.serials || [];
        const scanIndex = remainingScans.findIndex(s => s?.lpn === a.lpn && (!serialItem || sameSerials(expectedSerials, s.serials || [])));
        if (scanIndex < 0) {
          const wrongSerial = serialItem && remainingScans.some(s => s?.lpn === a.lpn);
          return no(wrongSerial ? 'RESTOCK_SERIAL_MISMATCH' : 'RESTOCK_SCAN_REQUIRED', { lpn: a.lpn, qty: a.picked, ...(wrongSerial ? { expected: expectedSerials } : {}) });
        }
        const scan = remainingScans.splice(scanIndex, 1)[0];
        // Hàng chuyển thẳng chưa có ô kệ: hủy đơn thì đưa lại khu chờ, số giờ chờ tính tiếp từ lúc nhận
        const back = row.staged ? 'STAGING' : row.location;
        if (scan.location !== back) return no('RESTOCK_LOCATION_MISMATCH', { lpn: a.lpn, expected: back, scanned: scan.location || null });
        if (!scan.by || !scan.at) return no('RESTOCK_EVIDENCE_REQUIRED', { lpn: a.lpn });
        const counting = !row.staged && RULES.countingAt(row.location);
        if (counting) return no('LOCATION_COUNTING', { by: counting });
        if (RULES.item(a.sku).serial) {
          const expected = a.serials || [], got = scan.serials || [];
          if (expected.length !== a.picked || got.length !== expected.length || new Set(got).size !== got.length || expected.some(sn => !got.includes(sn) || !(row.serials || []).includes(sn))) return no('RESTOCK_SERIAL_MISMATCH', { lpn: a.lpn, expected });
        }
        const put = row.staged ? yes('OK') : RULES.putaway({ status: 'RECEIVED', location: row.location, currentLpn: a.lpn, owner: order.owner, items: [{ sku: a.sku, base: a.picked }], on });
        if (!put.ok) return put;
        movements.push({ type: 'MOVE', lpn: a.lpn, sku: a.sku, lot: a.lot, qty: a.picked, from: 'PICKING_AREA', to: back, reason: 'ORDER_CANCELLED', scannedBy: scan.by, scannedAt: scan.at });
      }
    }
    let billable = null;
    const c = order.owner === 'OWN' ? null : RULES.termOn(order.owner, on, 'STORE') || RULES.latestContract(order.owner, on);
    const mode = c ? RULES.policyOf(c, 'ouCancelFeeMode', on).value : 'NONE';
    if (mode === 'AFTER_PICK' && allocations.some(a => a.picked > 0)) {
      const rate = RULES.feeRateTerm({ supplier: order.owner, receivedOn: on, on, feeType: 'ORDER_CANCEL' });
      if (!rate.ok) return no('CANCEL_FEE_MISSING', { contract: rate.contract });
      billable = { ORDER_CANCEL: 1, rate: rate.rate, amount: rate.rate, contract: rate.contract, doc: orderNo };
    }
    return yes('ORDER_CANCELLED', { status: 'CANCELLED', orderNo, released, movements, billable, reason: reason.trim(), cancelledBy: user || null, cancelledOn: on });
  }

  // OU-05: bàn giao vận chuyển & chốt xuất — đủ hai chữ ký mới được trừ tồn và xuất biên bản/tính phí xuất
  // Đơn lấy từ nhiều ngày nhập khác nhau -> tính PALLET_OUT theo từng pallet/ngày nhập rồi cộng lại
  function handoverOutbound({ owner, driverName, vehiclePlate, palletsOut, receivedOn, palletDates, orderNo, order, on = SEED.today, locked = false, role = 'PICKER', managerPresent = false, debts = SEED.receivables, exception, shipped, work, direct = false, pickerSignatureFileId, driverSignatureFileId, signatureFiles = [] } = {}) {
    const stop = RULES.deny('handover', { role, managerPresent, on });
    if (stop) return no(stop);
    if (locked) return no('RECORD_LOCKED');
    const validDate = s => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return false; const d = new Date(`${s}T00:00:00Z`); return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s; };
    const hasDates = Array.isArray(palletDates) && palletDates.length > 0;
    const buckets = hasDates ? palletDates.map(x => ({ receivedOn: x.receivedOn, pallets: x.pallets })) : [{ receivedOn: receivedOn || on, pallets: palletsOut ?? 1 }];
    if (buckets.some(b => !Number.isInteger(b.pallets) || b.pallets < 0 || !validDate(b.receivedOn) || b.receivedOn > on)) return no('PALLET_DATE_INVALID');
    const total = buckets.reduce((a, b) => a + b.pallets, 0);
    if (hasDates && palletsOut != null && palletsOut !== total) return no('PALLET_DATE_MISMATCH', { total, palletsOut });
    const pallets = hasDates ? total : (palletsOut ?? 1);
    if (!Number.isInteger(pallets) || pallets < 0) return no('QTY_NOT_INTEGER');
    if (!driverName?.trim() || !vehiclePlate?.trim()) return no('TRANSPORT_INFO_REQUIRED');
    const hasSignature = fileId => !!fileId && signatureFiles.some(f => f.id === fileId && f.status === 'SIGNED' && f.signedBy && f.signedAt);
    if (!hasSignature(pickerSignatureFileId) || !hasSignature(driverSignatureFileId)) return no('SIGNATURE_MISSING');
    if (owner !== 'OWN' && !SEED.suppliers.some(s => s.code === owner)) return no('OWNER_UNKNOWN');
    if (owner !== 'OWN' && !RULES.latestContract(owner, on, 'STORE')) return no('CONTRACT_MISSING');
    const orderRow = order || (orderNo && SEED.outboundOrders.find(x => x.order === orderNo)), picked = orderRow ? (orderRow.allocations || []).map(a => ({ sku: a.sku, qty: a.picked || 0 })) : [];
    const debt = debtHold({ owner, on, debts, exception, order: orderNo, lines: shipped || picked });
    if (debt) return debt;
    // Khi có orderNo, phải đối chiếu đơn: đúng chủ hàng và đã đóng gói xong mới được bàn giao
    if (orderNo) {
      const o = orderRow;
      if (!o) return no('ORDER_NOT_FOUND');
      if (o.owner !== owner) return no('LPN_OWNER_MISMATCH');
      // Hợp đồng không bắt buộc đóng gói thì lấy đủ hàng là giao được
      const loose = owner !== 'OWN' && RULES.stepFor(owner, 'STORE', 'PACK', on) !== 'REQUIRED' && o.status === 'PICKING' && o.allocations?.length && o.allocations.every(a => a.picked === a.qty);
      if (o.status !== 'PACKED' && !loose) return no('ORDER_NOT_PACKED', { status: o.status });
    }
    if (owner === 'OWN') return yes('OK', { output: 'DELIVERY_NOTE', locked: true });
    // Phí theo đơn, theo món, theo chuyến: hợp đồng khai trong phí riêng, gắn với việc giao đơn
    const billable = shipFee({ owner, buckets, on, direct, extra: work ? RULES.eventFees({ supplier: owner, event: 'SHIP', work, on }) : [] });
    return billable.blockedBy ? no('FEE_RATE_MISSING', { contract: billable.blockedBy }) : yes('OK', { output: 'OUTBOUND_RECEIPT', locked: true, billable });
  }
  // Phí xuất theo pallet của một chủ hàng, cộng các khoản phí riêng đã tính sẵn
  function shipFee({ owner, buckets, on, direct = false, extra = [] }) {
    const pallets = buckets.reduce((a, b) => a + b.pallets, 0), fees = buckets.map(b => RULES.feeRateTerm({ supplier: owner, receivedOn: b.receivedOn, on, feeType: 'PALLET_OUT' }));
    // Hợp đồng ghi chặn thì phải có đơn giá mới chốt được; mặc định vẫn cho xuất và báo kế toán bổ sung
    const blocked = fees.find(f => !f.ok && f.mode === 'BLOCK');
    if (blocked) return { blockedBy: blocked.contract };
    // Hàng chuyển thẳng đã thu phí chuyển thẳng lúc nhận thì không thu thêm phí xuất
    const paid = direct && (RULES.termsOn(RULES.termOn(owner, on, 'STORE') || RULES.latestContract(owner, on), on).otherFees || []).some(f => f.event === 'CROSS_DOCK');
    const lines = buckets.map((b, k) => { const fee = fees[k], row = { receivedOn: b.receivedOn, pallets: b.pallets };
      if (paid) return { ...row, amount: 0, direct: true };
      if (fee.code === 'FEE_INCLUDED') return { ...row, amount: 0, contract: fee.contract, included: true };
      return fee.ok ? { ...row, rate: fee.rate, amount: fee.rate * b.pallets, contract: fee.contract, basis: fee.basis } : { ...row, amount: 0, feeMissing: true };
    });
    const amount = lines.reduce((a, l) => a + l.amount, 0) + extra.reduce((a, l) => a + l.amount, 0), missing = lines.some(l => l.feeMissing), single = lines.length === 1 ? lines[0] : null;
    return { PALLET_OUT: pallets, amount, lines, ...(extra.length ? { extra } : {}), ...(lines.every(l => l.included) ? { included: true } : {}), ...(single && single.rate ? { rate: single.rate, contract: single.contract, basis: single.basis } : {}), ...(missing ? { feeMissing: true } : {}) };
  }

  return { shipFee, createOutbound, importOrders, allocateOrder, pickScan, packOrder, cancelOutbound, handoverOutbound, debtHold };
})());
