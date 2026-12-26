// Quy tắc nghiệp vụ vận hành: Điều chuyển & bổ sung (TR-01..03) và Hàng trả (RT-01..03), hàm thuần.
Object.assign(RULES, (() => {
  const no = (code, more) => ({ ok: false, code, ...more });
  const yes = (code, more) => ({ ok: true, code, ...more });
  const transferOf = code => SEED.transfers.find(x => x.code === code);
  const returnOf = code => SEED.returns.find(x => x.code === code);

  const countingAt = RULES.countingAt;
  const levelOf = code => +code.split('-')[2];
  // Một phần hàng chỉ nằm trong một lệnh chưa xong; lệnh đang vận chuyển đã trừ tồn kho nguồn nên không tính lại
  const heldBy = r => SEED.transfers.filter(t => ['OPEN', 'IN_PROGRESS', 'PENDING_APPROVAL'].includes(t.status) && t.lpn === r.lpn && t.sku === r.sku && t.lot === r.lot && t.owner === r.owner);
  const freeOf = r => r.onHand - r.allocated - r.blocked - heldBy(r).reduce((a, t) => a + t.qtyBase, 0);
  // Chuyển một phần, hoặc trên pallet còn hàng khác, thì phải tách pallet
  const mustSplit = (r, qty) => qty < r.onHand || SEED.inventory.some(x => x.lpn === r.lpn && x !== r);

  function stockLine({ lpn, sku, owner, lot }) {
    const it = RULES.item(sku);
    if (!it) return { error: no('ITEM_UNKNOWN') };
    let rows = SEED.inventory.filter(r => r.lpn === lpn && r.sku === sku);
    if (owner) rows = rows.filter(r => r.owner === owner);
    if (lot) rows = rows.filter(r => r.lot === lot);
    if (!rows.length) return { error: no('LPN_NOT_FOUND') };
    if (rows.length > 1) return { error: no(it.lot ? 'TR_LOT_REQUIRED' : 'TR_LINE_AMBIGUOUS') };
    return { row: rows[0], it };
  }

  // TR-01: tạo lệnh chuyển kho / chuyển ô / bổ sung ô lấy hàng
  function createTransfer({ type, owner, lpn, sku, lot, serials = [], qtyBase, fromLoc, toLoc, fromWh, toWh, role, user, managerPresent = false, on = SEED.today }) {
    const stop = RULES.deny('tr.plan', { role, user, managerPresent });
    if (stop) return no(stop);
    if (!['BIN_MOVE', 'REPLENISH', 'INTER_WH'].includes(type)) return no('TR_TYPE_INVALID');
    if (!Number.isInteger(qtyBase) || qtyBase <= 0) return no('TR_QTY_INVALID');
    const found = stockLine({ lpn, sku, owner, lot });
    if (found.error) return found.error;
    const { row, it } = found;
    if (owner && row.owner !== owner) return no('OWNER_MISMATCH');
    if (row.blocked > 0 || row.status !== 'AVAILABLE') return no('TR_STOCK_NOT_AVAILABLE');
    if (qtyBase > row.onHand - row.allocated - row.blocked) return no('TR_EXCEEDS_AVAILABLE');
    if (it.serial && (serials.length !== qtyBase || new Set(serials).size !== serials.length || serials.some(s => !(row.serials || []).includes(s)))) return no('TR_SERIAL_MISMATCH');
    if (qtyBase > freeOf(row)) return no('TR_EXCEEDS_AVAILABLE', { free: Math.max(0, freeOf(row)), heldBy: heldBy(row).map(t => t.code) });
    const splitLpn = mustSplit(row, qtyBase);
    if (type === 'INTER_WH') {
      const whs = SEED.warehouses.map(w => w.code);
      if (!whs.includes(fromWh) || !whs.includes(toWh) || fromWh === toWh) return no('TR_WH_INVALID');
      if (fromWh !== SEED.warehouse.code) return no('TR_SOURCE_WAREHOUSE_MISMATCH');
      const needApprove = RULES.settingOn('trCrossWarehouseApproval') === 'REQUIRED';
      return yes(needApprove ? 'TR_PENDING_APPROVAL' : 'TR_CREATED', { fromWh, toWh, status: needApprove ? 'PENDING_APPROVAL' : 'OPEN', splitLpn });
    }
    const src = SEED.locations.find(l => l.code === fromLoc);
    if (!src) return no('LO_NOT_FOUND');
    if (fromLoc !== row.location) return no('TR_SOURCE_LOCATION_MISMATCH', { actual: row.location });
    if (fromLoc === toLoc) return no('TR_SAME_LOCATION');
    if (type === 'REPLENISH' && levelOf(toLoc) >= levelOf(fromLoc)) return no('TR_REPLENISH_DIRECTION');
    const dst = RULES.putaway({ status: 'RECEIVED', location: toLoc, currentLpn: lpn, owner: row.owner, items: [{ sku, base: qtyBase }], on });
    if (!dst.ok) {
      const map = { LOCATION_TEMP_MISMATCH: 'LOC_TEMP_MISMATCH', LOCATION_OWNER_RESERVED: 'TR_DEDICATED_MISMATCH', LOCATION_NOT_OWNER_ZONE: 'TR_DEDICATED_MISMATCH' };
      const code = map[dst.code] || dst.code;
      return no(code, Object.fromEntries(Object.entries(dst).filter(([k]) => k !== 'code')));
    }
    return yes('TR_CREATED', { fromLoc, toLoc, status: 'OPEN', splitLpn, kg: dst.kg });
  }

  // TR-03: đơn sắp giao mà hàng ở tầng 1 không đủ thì đề xuất đưa hàng từ tầng trên xuống ô tầng 1 còn trống
  function replenishPlan({ role, user, on = SEED.today }) {
    const stop = RULES.deny('tr.plan', { role, user });
    if (stop) return no(stop);
    const items = [], waiting = [], slots = new Set(), taken = {};
    const left = r => Math.min(RULES.availOf(r, on), freeOf(r)) - (taken[r.lpn + r.sku + r.lot] || 0);
    const take = (r, q) => { taken[r.lpn + r.sku + r.lot] = (taken[r.lpn + r.sku + r.lot] || 0) + q; };
    for (const o of SEED.outboundOrders.filter(o => o.status === 'OPEN').sort((a, b) => a.shipBy.localeCompare(b.shipBy) || a.order.localeCompare(b.order))) for (const l of o.lines) {
      let need = l.base;
      const rows = SEED.inventory.filter(r => r.owner === o.owner && r.sku === l.sku && left(r) > 0)
        .sort((a, b) => (levelOf(a.location) > 1) - (levelOf(b.location) > 1) || (a.expiry || '9').localeCompare(b.expiry || '9') || a.receivedOn.localeCompare(b.receivedOn) || a.lpn.localeCompare(b.lpn));
      for (const r of rows) {
        if (need <= 0) break;
        const q = Math.min(need, left(r)), base = { order: o.order, shipBy: o.shipBy, owner: o.owner, lpn: r.lpn, sku: r.sku, lot: r.lot, fromLoc: r.location, qtyBase: q };
        need -= q; take(r, q);
        if (levelOf(r.location) === 1) continue;
        const by = countingAt(r.location);
        if (by) { waiting.push({ ...base, reason: 'COUNTING', by }); continue; }
        const slot = SEED.locations.find(x => !slots.has(x.code) && levelOf(x.code) === 1 && RULES.putaway({ status: 'RECEIVED', location: x.code, currentLpn: r.lpn, owner: r.owner, items: [{ sku: r.sku, base: q }], on }).ok);
        if (!slot) { waiting.push({ ...base, reason: 'NO_SLOT' }); continue; }
        slots.add(slot.code); items.push({ ...base, toLoc: slot.code });
      }
    }
    return yes('OK', { items, waiting });
  }

  // TR-01: tách quyền tạo và duyệt; người tạo không tự duyệt lệnh liên kho
  function approveTransfer({ code, role, user, managerPresent = false }) {
    const stop = RULES.deny('tr.approve', { role, user, managerPresent });
    if (stop) return no(stop);
    const tr = transferOf(code);
    if (!tr) return no('TR_NOT_FOUND');
    if (tr.type !== 'INTER_WH' || tr.status !== 'PENDING_APPROVAL') return no('TR_NOT_PENDING_APPROVAL');
    if (tr.by === user) return no('SOD_VIOLATION');
    return yes('TR_APPROVED', { status: 'OPEN', approvedBy: user });
  }

  // TR-02: kiểm quyền trước replay; kiểm lại tồn trong cùng transaction khi triển khai thật
  function executeTransferScan({ code, scannedLpn, scannedTo, scannedSerials = [], qtyBase, role, user, clientScanId, seenScanIds = [], sameBody = true, scanAgeHours = 0, on = SEED.today, storedResponse }) {
    const stop = RULES.deny('tr.move', { role, user });
    if (stop) return no(stop);
    if (!clientScanId) return no('SCAN_ID_REQUIRED');
    const tr = transferOf(code);
    if (!tr) return no('TR_NOT_FOUND');
    const again = RULES.replay({ scanId: clientScanId, seenScanIds, sameBody, scanAgeHours, on, response: storedResponse });
    if (again) return again.ok ? { ...again, duplicate: true } : again;
    if (tr.status === 'PENDING_APPROVAL') return no('TR_NEEDS_APPROVAL');
    if (['DONE', 'CANCELLED'].includes(tr.status)) return no('TR_ALREADY_DONE');
    if (!['OPEN', 'IN_PROGRESS'].includes(tr.status)) return no('TR_STATUS_INVALID');
    if (tr.lpn !== scannedLpn) return no('TR_WRONG_LPN');
    if (tr.toLoc && tr.toLoc !== scannedTo) return no('TR_WRONG_LOCATION');
    if (qtyBase !== tr.qtyBase) return no('TR_QTY_MISMATCH');
    const found = stockLine({ lpn: tr.lpn, sku: tr.sku, owner: tr.owner, lot: tr.lot });
    if (found.error) return found.error;
    const { row } = found;
    if (RULES.item(tr.sku).serial) {
      const expected = tr.serials || [];
      if (scannedSerials.length !== qtyBase || new Set(scannedSerials).size !== scannedSerials.length || scannedSerials.length !== expected.length || scannedSerials.some(s => !expected.includes(s))) return no('TR_SERIAL_MISMATCH');
    }
    if (row.status !== 'AVAILABLE' || row.blocked > 0 || qtyBase > row.onHand - row.allocated - row.blocked) return no('TR_STOCK_NOT_AVAILABLE');
    if (countingAt(row.location)) return no('LOCATION_COUNTING', { by: countingAt(row.location) });
    if (tr.type === 'INTER_WH') return yes('TR_IN_TRANSIT', { movement: 'TRANSFER_OUT', status: 'IN_TRANSIT', qtyBase, toWh: tr.toWh, splitLpn: mustSplit(row, qtyBase) });
    if (row.location !== tr.fromLoc) return no('TR_SOURCE_LOCATION_MISMATCH', { actual: row.location });
    return yes('TR_MOVED', { movement: 'MOVE', status: 'DONE', qtyBase, to: scannedTo, splitLpn: mustSplit(row, qtyBase) });
  }

  // TR-02: hàng liên kho chỉ về tồn kho đích sau khi bên nhận quét xác nhận
  function receiveTransfer({ code, scannedToWh, role, user, clientScanId, seenScanIds = [], sameBody = true, scanAgeHours = 0, on = SEED.today, storedResponse }) {
    const stop = RULES.deny('tr.move', { role, user });
    if (stop) return no(stop);
    if (!clientScanId) return no('SCAN_ID_REQUIRED');
    const tr = transferOf(code);
    if (!tr) return no('TR_NOT_FOUND');
    const again = RULES.replay({ scanId: clientScanId, seenScanIds, sameBody, scanAgeHours, on, response: storedResponse });
    if (again) return again.ok ? { ...again, duplicate: true } : again;
    if (tr.type !== 'INTER_WH' || tr.status !== 'IN_TRANSIT') return no('TR_NOT_IN_TRANSIT');
    if (tr.toWh !== scannedToWh) return no('TR_WRONG_WAREHOUSE');
    return yes('TR_RECEIVED', { movement: 'TRANSFER_IN', status: 'DONE', warehouse: scannedToWh, qtyBase: tr.qtyBase });
  }

  function createReturn({ type, owner, supplier, refOrder, refDoc, sku, lot, serials = [], qtyBase, reason, role, user, managerPresent = false, on = SEED.today }) {
    const stop = RULES.deny('rt.request', { role, user, managerPresent });
    if (stop) return no(stop);
    if (!['CUSTOMER_RETURN', 'SUPPLIER_RETURN', 'OWNER_RETURN'].includes(type)) return no('RT_TYPE_INVALID');
    const it = RULES.item(sku);
    if (!it) return no('ITEM_UNKNOWN');
    if (!Number.isInteger(qtyBase) || qtyBase <= 0) return no('RT_QTY_INVALID');
    if (!reason?.trim()) return no('REASON_REQUIRED');
    if (type === 'SUPPLIER_RETURN' && !SEED.suppliers.some(s => s.code === supplier)) return no('SUPPLIER_UNKNOWN');
    if (owner !== 'OWN' && !SEED.suppliers.some(s => s.code === owner)) return no('OWNER_UNKNOWN');
    if (it.serial && serials.length !== qtyBase) return no('RT_SERIAL_MISMATCH');
    if (['CUSTOMER_RETURN', 'OWNER_RETURN'].includes(type)) {
      const ref = SEED.shippedRefs.find(s => s.order === refOrder && s.owner === owner && s.sku === sku && (!it.lot || s.lot === lot));
      if (!ref) return no('RT_REF_ORDER_INVALID');
      const returned = SEED.returns.filter(r => r.refOrder === refOrder && r.sku === sku && r.status !== 'CANCELLED').reduce((a, r) => a + r.qtyBase, 0);
      if (returned + qtyBase > ref.qty) return no('RT_EXCEEDS_ORIGINAL', { shipped: ref.qty, returned });
      if (it.serial && serials.some(sn => !SEED.serialRecords.some(s => s.serial === sn && s.order === refOrder && s.owner === owner))) return no('RT_SERIAL_MISMATCH');
    } else {
      const ref = SEED.discrepancies.find(d => d.code === refDoc);
      if (!ref || ref.type !== 'DAMAGED' || ref.foundAt !== 'AFTER_SIGN' || ref.decision === 'RETURN_TRUCK') return no('RT_REF_DOC_INVALID');
      const returned = SEED.returns.filter(r => r.refDoc === refDoc && r.sku === sku && r.status !== 'CANCELLED').reduce((a, r) => a + r.qtyBase, 0);
      if (ref.sku !== sku || returned + qtyBase > ref.base) return no('RT_EXCEEDS_ORIGINAL', { documented: ref.base, returned });
    }
    const c = owner !== 'OWN' ? RULES.termOn(owner, on, 'STORE') || RULES.latestContract(owner, on) : null;
    if (c && type === 'OWNER_RETURN' && RULES.stepOf(c, 'RETURN', on) === 'OFF') return no('STEP_NOT_USED', { step: 'RETURN', contract: c.contract });
    const setting = key => c ? RULES.policyOf(c, key, on).value : RULES.settingOn(key, on);
    const fee = c && type === 'OWNER_RETURN' ? returnFee({ supplier: owner, stage: 'ON_RECEIVE', qtyBase, on }) : null;
    if (fee && !fee.ok) return fee;
    return yes('RT_CREATED', { type, status: 'PENDING_QC', inspectDueOn: RULES.addWorkDays(on, setting('rtInspectDays'), setting('workWeek')), createdBy: user || null, ...(fee?.billable ? { billable: fee.billable } : {}) });
  }

  // Phí hàng trả thu đúng một lần, vào lúc hợp đồng chọn: khi nhận, khi phân loại xong hoặc khi nhập lại. mode/per: thử với cấu hình khác.
  function returnFee({ supplier, stage, mode, per, qtyBase = 1, doc, on = SEED.today }) {
    const c = RULES.termOn(supplier, on, 'STORE') || RULES.latestContract(supplier, on);
    if (!c) return no('CONTRACT_MISSING');
    if ((mode || RULES.policyOf(c, 'rtFeeMode', on).value) !== stage) return yes('OK', { billable: null });
    const fee = RULES.feeRateTerm({ supplier, receivedOn: on, on, feeType: 'RETURN_IN' });
    if (!fee.ok || !fee.rate) return no('RETURN_FEE_MISSING', { contract: c.contract });
    const qty = (per || RULES.termsOn(c, on).otherFees.find(f => f.code === 'RETURN_IN')?.per) === 'ITEM' ? qtyBase : 1;
    return yes('OK', { billable: { RETURN_IN: qty, rate: fee.rate, amount: fee.rate * qty, contract: fee.contract, ...(doc ? { doc } : {}) } });
  }

  const isoDay = n => new Date(n * 864e5).toISOString().slice(0, 10);
  const validDate = s => /^\d{4}-\d\d-\d\d$/.test(s || '') && isoDay(RULES.day(s)) === s;
  const addDays = (d, n) => isoDay(RULES.day(d) + n);
  const roundFill = n => Math.round(n * 10) / 10;

  // Gộp hàng trả là thao tác trên pallet thật, không phải một cờ tự khai để miễn phí.
  // target cho phép kiểm thử tổng hợp; mặc định đọc tồn và stay từ SEED.
  function returnMerge({ supplier, contract, restockedOn, ontoLpn, target, qtyBase, sku, countMode }) {
    const lpn = ontoLpn || target?.lpn;
    if (!lpn || (ontoLpn && target?.lpn && ontoLpn !== target.lpn)) return no('LPN_NOT_FOUND');
    const source = target ? (target.rows || target.inventory || target.items || (target.sku ? [target] : [])) : SEED.inventory.filter(r => r.lpn === lpn);
    const rows = source.map(r => ({
      ...r, lpn: r.lpn || lpn, onHand: r.onHand ?? r.base ?? r.qtyBase,
      owner: r.owner || target?.owner, status: r.status || target?.status,
      location: r.location || target?.location, termId: r.termId || target?.termId || target?.contract
    }));
    if (!rows.length || rows.some(r => r.lpn !== lpn)) return no('LPN_NOT_FOUND');
    if (rows.some(r => r.owner !== supplier)) return no('LPN_OWNER_MISMATCH', { lpn });
    const stay = target?.stay || target?.palletStay || (target?.fill != null ? { lpn, owner: supplier, fill: target.fill, in: target.in, out: target.out || null } : SEED.palletStays.find(s => s.lpn === lpn));
    const location = rows[0].location, loc = SEED.locations.find(l => l.code === location), zone = target?.zone || rows[0].zone || loc?.zone;
    const activeStay = stay && stay.lpn === lpn && stay.owner === supplier && validDate(stay.in) && stay.in <= restockedOn && (!stay.out || (validDate(stay.out) && stay.out > restockedOn));
    if (!activeStay || rows.some(r => r.status !== 'AVAILABLE' || r.blocked > 0 || (r.unitType && r.unitType !== 'PALLET') || !Number.isInteger(r.onHand) || r.onHand < 0) || !zone || zone === 'QUARANTINE') return no('RT_MERGE_NOT_AVAILABLE', { lpn });
    if (rows.some(r => r.termId !== contract.contract)) return no('RT_MERGE_CONTRACT_MISMATCH', { lpn, contract: contract.contract });
    if (rows.some(r => !RULES.item(r.sku))) return no('ITEM_UNKNOWN');
    const items = rows.map(r => ({ sku: r.sku, base: r.onHand }));
    if (rows.some(r => RULES.item(r.sku).temp !== RULES.item(sku).temp)) return no('LPN_TEMP_MISMATCH', { lpn });
    const incompatible = RULES.itemConflict([...items, { sku, base: qtyBase }]);
    if (incompatible) return no('LPN_INCOMPATIBLE', { lpn, ...incompatible });
    const rawBefore = RULES.fill(items), rawAfter = rawBefore + RULES.fill([{ sku, base: qtyBase }]);
    const fillBefore = roundFill(rawBefore), fillAfter = roundFill(rawAfter), fillDelta = roundFill(rawAfter - rawBefore);
    if (rawAfter > 100.0001) return no('LPN_OVER_CAPACITY', { lpn, fill: fillAfter, fillBefore, fillAfter, fillDelta });
    // Mức đầy mới chỉ có hiệu lực từ ngày gộp; lịch sử ngăn tính ngược fill mới vào các ngày trước.
    const fillHistory = [...(stay.fillHistory?.length ? stay.fillHistory : [{ from: stay.in, fill: fillBefore }]), { from: restockedOn, fill: fillAfter }];
    const mergedStay = { ...stay, lpn, owner: supplier, fill: fillAfter, fillHistory, out: stay.out || null };
    return yes('RT_STORAGE_MERGED', {
      lpn, stay: mergedStay, fillBefore, fillAfter, fillDelta, palletCountMode: countMode,
      newPallet: false, addedPallets: 0,
      billing: countMode === 'BY_FILL' ? 'BUILD_BILL_ON_UPDATED_FILL' : 'EXISTING_STAY_NO_NEW_PALLET'
    });
  }

  // Hàng trả nhập lại: pallet mới tính fill từ lượng đạt; pallet gộp phải qua toàn bộ kiểm tra tương thích.
  function returnStorage({ supplier, originalOn, returnedOn, restockedOn, until, mode, ontoLpn, target, qtyBase, sku, freeDaysMode, delayFeeMode, mergeMode, palletCountMode, inspectDueOn, warehouseDelay = false, delayResponsible }) {
    if (!restockedOn) return no('RT_STORAGE_DATE_MISSING');
    if (!validDate(restockedOn) || (until && !validDate(until)) || (inspectDueOn && !validDate(inspectDueOn))) return no('RT_STORAGE_DATE_INVALID');
    if (!Number.isInteger(qtyBase) || qtyBase <= 0) return no('RT_QTY_INVALID');
    if (!RULES.item(sku)) return no('ITEM_UNKNOWN');
    const c = RULES.termOn(supplier, restockedOn, 'STORE') || RULES.latestContract(supplier, restockedOn);
    if (!c) return no('CONTRACT_MISSING');
    const policy = (key, override) => override || RULES.policyOf(c, key, restockedOn).value;
    const from = policy('rtStorageFrom', mode), freeMode = policy('rtFreeDaysMode', freeDaysMode), delayMode = policy('rtDelayFeeMode', delayFeeMode), countMode = policy('palletCountMode', palletCountMode);
    if (!['RESTOCK_DATE', 'RETURN_DATE', 'ORIGINAL_DATE'].includes(from) || !['RESET', 'KEEP_ORIGINAL'].includes(freeMode) || !['CHARGE', 'WAIVE_AFTER_DUE'].includes(delayMode)) return no('RT_STORAGE_MODE_INVALID');
    if (ontoLpn || target) {
      if (policy('rtMergeMode', mergeMode) !== 'ALLOW_COMPATIBLE') return no('RT_MERGE_NOT_ALLOWED', { lpn: ontoLpn || target?.lpn });
      return returnMerge({ supplier, contract: c, restockedOn, ontoLpn, target, qtyBase, sku, countMode });
    }
    if (!RULES.termsOn(c, restockedOn).fees.PALLET_DAY) return yes('RT_STORAGE_NONE', { why: 'NOT_BY_PALLET' });
    if ((from === 'RETURN_DATE' && !returnedOn) || ((from === 'ORIGINAL_DATE' || freeMode === 'KEEP_ORIGINAL') && !originalOn)) return no('RT_STORAGE_DATE_MISSING');
    if ((returnedOn && !validDate(returnedOn)) || (originalOn && !validDate(originalOn)) || (returnedOn && returnedOn > restockedOn) || (originalOn && originalOn > restockedOn)) return no('RT_STORAGE_DATE_INVALID');
    const rawFill = RULES.fill([{ sku, base: qtyBase }]), fill = roundFill(rawFill);
    if (rawFill > 100.0001) return no('LPN_OVER_CAPACITY', { fill, fillAfter: fill, fillDelta: fill });
    const inOn = from === 'RETURN_DATE' ? returnedOn : restockedOn;
    // rules-billing.js cần đọc freeOn và freeFrom/freeTo khi ghi bảng phí thật; phần tạm tính dưới đây đã áp dụng đủ.
    const stay = {
      owner: supplier, fill, in: inOn, out: null,
      freeOn: from === 'ORIGINAL_DATE' || freeMode === 'KEEP_ORIGINAL' ? originalOn : inOn,
      ...(from === 'ORIGINAL_DATE' ? { priceOn: originalOn } : {})
    };
    const warehouseLate = delayResponsible ? delayResponsible === 'WAREHOUSE' : warehouseDelay === true;
    if (delayMode === 'WAIVE_AFTER_DUE' && from === 'RETURN_DATE' && warehouseLate && !inspectDueOn) return no('RT_STORAGE_DATE_MISSING');
    if (delayMode === 'WAIVE_AFTER_DUE' && from === 'RETURN_DATE' && warehouseLate && restockedOn > inspectDueOn) Object.assign(stay, { freeFrom: addDays(inspectDueOn, 1), freeTo: restockedOn });
    const base = { mode: from, stay, palletCountMode: countMode, newPallet: true, addedPallets: 1, fillBefore: 0, fillAfter: fill, fillDelta: fill };
    if (!until) return yes('RT_STORAGE', base);
    // KEEP_ORIGINAL chỉ giữ mốc miễn, không tự đổi giá; priceOn trên bản sao này chỉ phục vụ RULES.chargeable hiện có.
    const dayStay = freeMode === 'KEEP_ORIGINAL' && from !== 'ORIGINAL_DATE' ? { ...stay, priceOn: originalOn } : stay;
    const charged = RULES.storageDays({ supplier, stay: dayStay, from: stay.in, to: until });
    if (!charged.ok) return charged;
    const days = charged.days;
    let waivedDays = 0;
    if (stay.freeFrom && until >= stay.freeFrom) {
      // chargeable đã bỏ khoảng miễn; waivedDays chỉ để trình bày, không trừ lần nữa.
      const from = stay.freeFrom > stay.in ? stay.freeFrom : stay.in, to = stay.freeTo < until ? stay.freeTo : until;
      waivedDays = to >= from ? RULES.day(to) - RULES.day(from) + 1 : 0;
    }
    const rate = RULES.feeRateTerm({ supplier, receivedOn: stay.priceOn || stay.in, on: until, feeType: 'PALLET_DAY' });
    if (!rate.ok) return rate;
    return yes('RT_STORAGE', { ...base, days, ...(stay.freeFrom ? { waivedDays } : {}), rate: rate.rate, amount: days * rate.rate });
  }
  // Hàng trả đạt nhưng hạn còn lại ngắn hơn mức giao tối thiểu của chủ hàng thì không nhập lại; làm gì tiếp theo mục rtShortLifeMode
  function returnShelf({ owner, expiry, on = SEED.today }) {
    if (!expiry) return yes('OK');
    const c = owner !== 'OWN' ? RULES.termOn(owner, on, 'STORE') || RULES.latestContract(owner, on) : null, get = key => c ? RULES.policyOf(c, key, on).value : RULES.settingOn(key, on);
    const left = RULES.daysLeft(expiry, on), need = get('minOutDays');
    return left < 0 ? no('EXPIRED') : left < need ? no('RT_SHORT_LIFE', { left, need, next: get('rtShortLifeMode') }) : yes('OK', { left, need });
  }

  // RT-02: phân loại xong mới được duyệt; ảnh là mảng ID ở API, số lượng ảnh chỉ dùng cho test gọn
  function classifyReturn({ returnCode, goodBase = 0, damagedBase = 0, photos = 0, role, user, on = SEED.today }) {
    const stop = RULES.deny('rt.inspect', { role, user });
    if (stop) return no(stop);
    const rt = returnOf(returnCode);
    if (!rt) return no('RT_NOT_FOUND');
    if (!['PENDING_QC', 'RECEIVED'].includes(rt.status)) return no('RT_ALREADY_CLASSIFIED');
    if (![goodBase, damagedBase].every(x => Number.isInteger(x) && x >= 0) || goodBase + damagedBase !== rt.qtyBase) return no('RT_QTY_MISMATCH');
    const photoCount = Array.isArray(photos) ? photos.length : photos;
    if (damagedBase > 0 && !(photoCount > 0)) return no('PHOTO_REQUIRED');
    const fee = rt.type === 'OWNER_RETURN' && rt.owner !== 'OWN' ? returnFee({ supplier: rt.owner, stage: 'ON_CLASSIFY', qtyBase: rt.qtyBase, doc: returnCode, on }) : null;
    if (fee && !fee.ok) return fee;
    return yes('RT_CLASSIFIED', { ...(fee?.billable ? { billable: fee.billable } : {}), status: 'CLASSIFIED', qcStatus: 'DONE', classifiedBy: user || null, restockCandidate: goodBase, quarantineDamaged: damagedBase, directToAvailable: false, overdue: !!(rt.inspectDueOn && on > rt.inspectDueOn) });
  }

  // RT-03: qcStatus và kết quả phân loại đọc từ bản ghi máy chủ, không nhận boolean do request tự khai
  function approveReturn({ returnCode, decision = 'RESTOCK', ontoLpn, role, user, managerPresent = false, on = SEED.today }) {
    const stop = RULES.deny('rt.approve', { role, user, managerPresent });
    if (stop) return no(stop);
    const rt = returnOf(returnCode);
    if (!rt) return no('RT_NOT_FOUND');
    if (['PENDING_QC', 'RECEIVED'].includes(rt.status)) return no('RT_CLASSIFY_REQUIRED');
    if (rt.status !== 'CLASSIFIED') return no('RT_ALREADY_CLOSED');
    if ([rt.createdBy, rt.classifiedBy].includes(user)) return no('SOD_VIOLATION');
    if (rt.qcStatus !== 'DONE') return no('RT_QC_REQUIRED');
    const c = rt.owner !== 'OWN' ? RULES.termOn(rt.owner, on, 'STORE') || RULES.latestContract(rt.owner, on) : null;
    const mode = c ? RULES.policyOf(c, 'rtRestockMode', on).value : RULES.settingOn('rtRestockMode', on);
    if (decision === 'RESTOCK') {
      if (rt.type === 'SUPPLIER_RETURN') return no('RT_DECISION_INVALID');
      const shelf = returnShelf({ owner: rt.owner, expiry: rt.expiry, on });
      if (!shelf.ok) return shelf;
      if (mode === 'QC_REQUIRED' && !RULES.rolesOf(rt.classifiedBy).includes('QC')) return no('RT_QC_REQUIRED');
      if (!(rt.goodBase > 0)) return no('RT_NOTHING_TO_RESTOCK');
      const fee = c ? returnFee({ supplier: rt.owner, stage: 'ON_RESTOCK', qtyBase: rt.goodBase, doc: returnCode, on }) : null;
      if (fee && !fee.ok) return fee;
      const billable = fee?.billable, ref = SEED.shippedRefs.find(s => s.order === rt.refOrder && s.sku === rt.sku && s.owner === rt.owner), storage = c ? returnStorage({ supplier: rt.owner, originalOn: ref?.receivedOn, returnedOn: rt.receivedOn, restockedOn: on, ontoLpn, qtyBase: rt.goodBase, sku: rt.sku, inspectDueOn: rt.inspectDueOn, warehouseDelay: rt.warehouseDelay, delayResponsible: rt.delayResponsible }) : null;
      if (storage && !storage.ok) return storage;
      return yes('RT_RESTOCKED', { status: 'RESTOCKED', stockStatus: 'AVAILABLE', movement: 'RETURN_IN', qtyBase: rt.goodBase, damagedKept: rt.damagedBase, ...(storage?.stay ? { storage: storage.stay } : {}), ...(billable ? { billable } : {}) });
    }
    if (decision === 'RETURN_SUPPLIER') {
      if (rt.type !== 'SUPPLIER_RETURN') return no('RT_DECISION_INVALID');
      if (!(rt.damagedBase > 0)) return no('RT_NOTHING_TO_RETURN');
      return yes('RT_RETURNED_OUT', { status: 'SHIPPED_BACK', movement: 'RETURN_OUT', qtyBase: rt.damagedBase });
    }
    return no('RT_DECISION_INVALID');
  }

  return { createTransfer, replenishPlan, approveTransfer, executeTransferScan, receiveTransfer, createReturn, returnFee, returnStorage, returnShelf, classifyReturn, approveReturn };
})());
