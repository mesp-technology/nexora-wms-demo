// Quy tắc nghiệp vụ module Tồn kho (IV-01 đến IV-04), hàm thuần không sửa SEED.
Object.assign(RULES, (() => {
  const no = (code, more) => ({ ok: false, code, ...more });
  const yes = (code, more) => ({ ok: true, code, ...more });
  const lpnLines = code => SEED.inventory.filter(x => x.lpn === code);
  // Lệnh thu hồi lô được đọc từ SEED.recalls, không phụ thuộc caller tự truyền cờ
  const recallKeys = (recalls = SEED.recalls) => recalls.filter(r => r.status === 'OPEN').map(r => `${r.owner}|${r.sku}|${r.lot}`);
  const availOf = (row, on = SEED.today, recalls = SEED.recalls) => {
    if (row.status !== 'AVAILABLE') return 0;
    // Lô bị thu hồi khóa ngay theo từng dòng hàng, không đợi tách pallet
    if (recallKeys(recalls).includes(`${row.owner}|${row.sku}|${row.lot}`)) return 0;
    if (row.expiry && RULES.daysLeft(row.expiry, on) <= 0) return 0;
    if (row.lastShipOn && on > row.lastShipOn) return 0;
    return Math.max(0, row.onHand - row.allocated - row.blocked);
  };
  const contractExpired = (owner, on = SEED.today) => owner !== 'OWN' && !RULES.termOn(owner, on, 'STORE');

  // Ô đang kiểm kê ở chế độ khóa thì chưa lấy hoặc chuyển hàng ra cho tới khi chốt đợt. Trả về mã đợt đang khóa
  const countingAt = code => SEED.cycleCounts.find(c => c.freeze && ['PLANNED', 'COUNTING', 'REVIEWING', 'APPROVED'].includes(c.status) && c.locations.includes(code))?.code;
  // Cộng tồn theo từng mã hàng: hộp, hũ, bao không cộng chung một số. Khóa gồm cả hàng hết hạn hoặc quá ngày xuất chót
  const bySku = (rows, on = SEED.today) => SEED.items.map(it => {
    const rs = rows.filter(r => r.sku === it.sku), sum = f => rs.reduce((a, r) => a + f(r), 0);
    const onHand = sum(r => r.onHand), allocated = sum(r => r.allocated), available = sum(r => availOf(r, on));
    return rs.length ? { sku: it.sku, base: it.base, onHand, allocated, blocked: onHand - allocated - available, available } : null;
  }).filter(Boolean);

  // IV-01: tra cứu tồn tách bạch theo chủ hàng, tính đủ 4 chỉ tiêu và cờ hợp đồng hết hạn
  function invQuery({ owner, sku, lot, status, nearExpiry, expiredContractOnly, on = SEED.today } = {}) {
    const rows = SEED.inventory
      .filter(r => (!owner || r.owner === owner)
        && (!sku || r.sku === sku)
        && (!lot || r.lot === lot)
        && (!status || r.status === status)
        && (nearExpiry == null || !!r.nearExpiry === nearExpiry)
        && (!expiredContractOnly || contractExpired(r.owner, on)))
      .map(r => ({
        ...r,
        available: availOf(r, on),
        contractExpired: contractExpired(r.owner, on),
        overdueLastShip: !!(r.lastShipOn && on > r.lastShipOn)
      }));
    return yes('OK', { count: rows.length, lpns: new Set(rows.map(r => r.lpn)).size, rows, totals: bySku(rows, on) });
  }

  // IV-02: tách một phần số lượng (hoặc serial) sang LPN mới, giữ nguyên owner / receivedOn / termId / cờ cận hạn
  function splitLpn({ lpn, sku, lot, qty, targetStatus = null, photos = 0, serials, role, managerPresent = false, on = SEED.today, reason, cause, prior = 0, docBase, secondApprover, agreed, agreedFile, incidentAmount, user }) {
    // Báo hỏng do kho là việc của người đủ thẩm quyền, kể cả khi làm bằng thao tác tách pallet
    const stop = RULES.deny(targetStatus === 'DAMAGED' && cause === 'WAREHOUSE' ? 'damage.warehouse' : 'lpn.edit', { role, user, managerPresent, on });
    if (stop) return no(stop);
    const row = SEED.inventory.find(r => r.lpn === lpn && r.sku === sku && (lot === undefined || r.lot === lot));
    if (!row) return no('LPN_LINE_NOT_FOUND');
    const it = RULES.item(sku);
    if (it.lot && !lot) return no('LOT_REQUIRED');
    if (!Number.isInteger(qty) || qty <= 0) return no('QTY_NOT_INTEGER');
    const movable = row.onHand - row.allocated - row.blocked;
    if (qty > row.onHand) return no('SPLIT_EXCEEDS_QTY', { onHand: row.onHand });
    if (qty > row.onHand - row.allocated) return no('STOCK_ALLOCATED', { allocated: row.allocated, movable: row.onHand - row.allocated });
    if (it.serial) {
      const s = serials || [];
      if (s.length !== qty || new Set(s).size !== s.length) return no('SERIAL_COUNT_MISMATCH', { expected: qty, scanned: s.length });
      if (s.some(x => !(row.serials || []).includes(x))) return no('SERIAL_NOT_ON_LPN');
    }
    const nextStatus = targetStatus || row.status;
    if (!['RECEIVED', 'PENDING_QC', 'AVAILABLE', 'HOLD', 'DAMAGED'].includes(nextStatus)) return no('STATUS_INVALID');
    // Tách pallet chỉ giữ nguyên trạng thái hoặc chuyển phần tách sang Hỏng; không dùng tách để hồi sinh hàng khóa/hỏng
    if (nextStatus !== row.status && nextStatus !== 'DAMAGED') return no('INVALID_STATUS_TRANSITION');
    if (row.status === 'DAMAGED' && nextStatus !== 'DAMAGED') return no('DAMAGED_CANNOT_RESTORE');
    if (nextStatus === 'AVAILABLE') {
      if (row.expiry && RULES.daysLeft(row.expiry, on) <= 0) return no('EXPIRED');
      if (row.lastShipOn && on > row.lastShipOn) return no('LAST_SHIP_PASSED');
    }
    // Phần đang bị khóa không được tách tự do; nếu chỉ tách phần chưa khóa thì phải đủ số lượng
    if (qty > movable) return no('STOCK_BLOCKED', { blocked: row.blocked, movable });
    let damage = {};
    if (nextStatus === 'DAMAGED') {
      if (photos < 1) return no('PHOTO_REQUIRED');
      if (!reason?.trim()) return no('REASON_REQUIRED');
      if (!cause) return no('CAUSE_REQUIRED');
      damage = { discrepancyRequired: true, cause };
      if (cause === 'WAREHOUSE' && row.owner !== 'OWN') {
        const comp = RULES.compensation({ supplier: row.owner, sku: row.sku, base: qty, docBase: docBase ?? row.onHand, prior, agreed, agreedFile, on: row.receivedOn, incidentOn: on });
        if (!comp.ok) return comp;
        const second = RULES.needSecond({ supplier: row.owner, amount: comp.amount, incidentAmount, on: row.receivedOn, user, secondApprover, managerPresent });
        if (second) return second;
        damage = { ...damage, compensation: comp.amount, contract: comp.contract, damagedOwnership: comp.damagedOwnership };
      }
    }
    return yes('OK', {
      sourceRemaining: row.onHand - qty,
      ...(it.serial ? { sourceSerials: (row.serials || []).filter(x => !serials.includes(x)) } : {}),
      ...damage,
      newLpn: {
        owner: row.owner,
        sku: row.sku,
        lot: row.lot,
        qty,
        status: nextStatus,
        receivedOn: row.receivedOn,
        termId: row.termId,
        nearExpiry: row.nearExpiry,
        expiry: row.expiry || null,
        lastShipOn: row.lastShipOn || null,
        blocked: ['HOLD', 'DAMAGED'].includes(nextStatus) ? qty : 0,
        ...(it.serial ? { serials } : {}),
        zone: nextStatus === 'DAMAGED' || nextStatus === 'HOLD' ? 'QUARANTINE' : 'STORAGE'
      }
    });
  }

  // IV-02: gộp hai LPN — bắt buộc cùng chủ hàng, trạng thái, nhiệt độ, ngày nhập/mã hợp đồng, cờ cận hạn, không đang giữ đơn/hết hạn và <= 100%
  // Pallet cùng chủ chỉ được khác ngày xuất chót (khi cùng cận hạn); ngày nhập và mã hợp đồng phải trùng
  function mergeLpn({ fromLpn, intoLpn, role, user, on = SEED.today, managerPresent = false }) {
    const stop = RULES.deny('lpn.edit', { role, user, managerPresent, on });
    if (stop) return no(stop);
    if (fromLpn === intoLpn) return no('MERGE_SAME_LPN');
    const a = lpnLines(fromLpn), b = lpnLines(intoLpn);
    if (!a.length || !b.length) return no('LPN_NOT_FOUND');
    const all = [...a, ...b];
    if (all.some(x => x.owner !== all[0].owner)) return no('LPN_OWNER_MISMATCH');
    if (all.some(x => x.status !== all[0].status)) return no('LPN_STATUS_MISMATCH');
    if (all.some(x => RULES.item(x.sku).temp !== RULES.item(all[0].sku).temp)) return no('LPN_TEMP_MISMATCH');
    const incompatible = RULES.itemConflict(all.map(x => ({ sku: x.sku, base: x.onHand })));
    if (incompatible) return no('LPN_INCOMPATIBLE', incompatible);
    if (all.some(x => x.receivedOn !== all[0].receivedOn || x.termId !== all[0].termId)) return no('MERGE_RECEIPT_DATE_MISMATCH');
    if (all.some(x => Boolean(x.nearExpiry) !== Boolean(all[0].nearExpiry))) return no('NEAR_EXPIRY_MIX_FORBIDDEN');
    if (all.some(x => x.allocated > 0)) return no('STOCK_ALLOCATED');
    if (all.some(x => x.blocked > 0)) return no('STOCK_BLOCKED');
    if (all.some(x => x.expiry && RULES.daysLeft(x.expiry, on) <= 0)) return no('EXPIRED');
    if (all.some(x => x.lastShipOn && on > x.lastShipOn)) return no('LAST_SHIP_PASSED');
    const combined = all.map(x => ({ sku: x.sku, base: x.onHand }));
    const rawFill = RULES.fill(combined), fill = Math.round(rawFill * 10) / 10;
    if (rawFill > 100.0001) return no('LPN_OVER_CAPACITY', { fill });
    return yes('OK', { intoLpn, fill, lineCount: combined.length });
  }

  // IV-03: truy xuất lô theo bộ khóa (owner, sku, lot) — không lẫn hai chủ hàng trùng số lô
  function traceLot({ owner, sku, lot }) {
    if (!owner || !sku || !lot) return no('LOT_KEY_REQUIRED');
    const inStock = SEED.inventory.filter(r => r.owner === owner && r.sku === sku && r.lot === lot);
    const movements = SEED.invMovements.filter(m => m.owner === owner && m.sku === sku && m.lot === lot);
    const shipped = SEED.shippedRefs.filter(s => s.owner === owner && s.sku === sku && s.lot === lot);
    if (!inStock.length && !shipped.length && !movements.length) return no('LOT_NOT_FOUND');
    return yes('OK', {
      owner, sku, lot,
      onHand: inStock.reduce((a, r) => a + r.onHand, 0),
      lpns: inStock.map(r => r.lpn),
      shippedOrders: shipped.map(s => s.order),
      movementCount: movements.length
    });
  }

  // IV-03: thu hồi cả lô trong đúng phạm vi chủ hàng (bỏ qua LPN đã Hỏng). Dòng hàng khóa ngay, pallet nhiều loại hàng thì tách sau.
  function recallLot({ owner, sku, lot, reason, role, managerPresent = false, on = SEED.today }) {
    const stop = RULES.deny('lot.recall', { role, managerPresent, on });
    if (stop) return no(stop);
    if (!reason?.trim()) return no('REASON_REQUIRED');
    const tr = traceLot({ owner, sku, lot });
    if (!tr.ok) return tr;
    const rows = SEED.inventory.filter(r => r.owner === owner && r.sku === sku && r.lot === lot && r.status !== 'DAMAGED' && r.status !== 'SCRAPPED');
    const mixedLpns = rows.filter(r => lpnLines(r.lpn).length > 1).map(r => r.lpn);
    const allocatedOrders = rows.some(r => r.allocated > 0) ? SEED.outboundOrders.filter(o => !['SHIPPED', 'CANCELLED'].includes(o.status) && o.owner === owner && o.lines.some(l => l.sku === sku)).map(o => o.order) : [];
    const held = rows.filter(r => r.allocated > 0).map(r => r.lpn);
    return yes('LOT_RECALLED', {
      owner, sku, lot, status: 'HOLD',
      // Pallet chỉ chứa đúng lô này thì khóa cả pallet; pallet hỗn hợp chỉ khóa dòng hàng, việc tách làm sau
      lockedLpns: rows.filter(r => lpnLines(r.lpn).length === 1).map(r => r.lpn),
      lockedItems: rows.map(r => ({ lpn: r.lpn, sku: r.sku, lot: r.lot, qty: r.onHand })),
      requiresSplit: mixedLpns,
      // Kho chọn tự gỡ khỏi đơn (released) hay chờ người phụ trách gỡ (requiresRelease)
      ...(RULES.settingOn('recallReleaseMode', on) === 'AUTO_RELEASE' ? { released: held, requiresRelease: [] } : { released: [], requiresRelease: held }),
      mixedLpns,
      affectedOrders: [...new Set([...tr.shippedOrders, ...allocatedOrders])]
    });
  }

  // IV-03: truy xuất serial
  function traceSerial({ serial }) {
    const rec = SEED.serialRecords.find(s => s.serial === serial);
    if (!rec) return no('SERIAL_NOT_FOUND');
    return yes('OK', { ...rec });
  }

  // IV-04: đổi trạng thái & khóa/mở hàng — khóa ma trận chuyển trạng thái và đồng bộ kiểm soát bồi thường với IN-07
  const ALLOWED_TRANSITIONS = { AVAILABLE: ['HOLD', 'DAMAGED', 'SCRAPPED'], HOLD: ['AVAILABLE', 'DAMAGED', 'SCRAPPED'], DAMAGED: ['SCRAPPED'], PENDING_QC: ['HOLD', 'DAMAGED'], RECEIVED: ['HOLD', 'DAMAGED'] };
  function changeStatus({ lpn, sku, lot, toStatus, qty, reason, cause, photos = 0, consent, recalled = false, prior = 0, docBase, secondApprover, agreed, agreedFile, incidentAmount, user, role, on = SEED.today, managerPresent = false, serials, recalls = SEED.recalls }) {
    if (!['AVAILABLE', 'HOLD', 'DAMAGED', 'SCRAPPED'].includes(toStatus)) return no('STATUS_INVALID');
    const stop = RULES.deny(toStatus === 'SCRAPPED' ? 'stock.scrap' : toStatus === 'DAMAGED' && cause === 'WAREHOUSE' ? 'damage.warehouse' : 'stock.status', { role, user, managerPresent, on });
    if (stop) return no(stop);
    const row = SEED.inventory.find(r => r.lpn === lpn && r.sku === sku && (lot === undefined || r.lot === lot));
    if (!row) return no('LPN_LINE_NOT_FOUND');
    const it = RULES.item(sku);
    if (it.lot && !lot) return no('LOT_REQUIRED');
    const moveQty = qty ?? row.onHand;
    if (!Number.isInteger(moveQty) || moveQty <= 0 || moveQty > row.onHand) return no('QTY_NOT_INTEGER');
    if (!reason?.trim()) return no('REASON_REQUIRED');
    if (moveQty > row.onHand - row.allocated) return no('STOCK_ALLOCATED', { allocated: row.allocated });
    if (it.serial) {
      const s = serials || [];
      if (s.length !== moveQty || new Set(s).size !== s.length) return no('SERIAL_COUNT_MISMATCH', { expected: moveQty, scanned: s.length });
      if (s.some(x => !(row.serials || []).includes(x))) return no('SERIAL_NOT_ON_LPN');
    }
    if (row.status === toStatus) return no('STATUS_UNCHANGED');
    // Hàng đã xác nhận Hỏng không được khôi phục về Khả dụng hay Tạm giữ để lách quy tắc
    if (row.status === 'DAMAGED' && (toStatus === 'AVAILABLE' || toStatus === 'HOLD')) return no('DAMAGED_CANNOT_RESTORE');
    if (!(ALLOWED_TRANSITIONS[row.status] || []).includes(toStatus)) return no('INVALID_STATUS_TRANSITION');
    // Chặn mở khóa về Khả dụng nếu hết hạn, quá ngày xuất chót hoặc đang bị thu hồi lô
    if (toStatus === 'AVAILABLE') {
      if (row.expiry && RULES.daysLeft(row.expiry, on) <= 0) return no('EXPIRED');
      if (row.lastShipOn && on > row.lastShipOn) return no('LAST_SHIP_PASSED');
      if (recalled || recallKeys(recalls).includes(`${row.owner}|${row.sku}|${row.lot}`)) return no('LOT_UNDER_RECALL');
    }
    // Báo hỏng trong kho: bắt buộc nguyên nhân; lỗi do kho với hàng gửi cần quyền MANAGER/DEPUTY và kiểm soát bồi thường như IN-07
    if (toStatus === 'DAMAGED') {
      if (!cause) return no('CAUSE_REQUIRED');
      if (cause !== 'WAREHOUSE' && photos < 1) return no('EVIDENCE_REQUIRED');
      if (cause === 'WAREHOUSE' && row.owner !== 'OWN') {
        const asnDoc = RULES.asnOf(row.asn), asnLine = asnDoc?.lines.find(x => x.sku === row.sku);
        const effDocBase = docBase ?? asnLine?.expectedBase ?? row.onHand;
        const comp = RULES.compensation({ supplier: row.owner, sku: row.sku, base: moveQty, docBase: effDocBase, prior, agreed, agreedFile, on: row.receivedOn, incidentOn: on });
        if (!comp.ok) return comp;
        const second = RULES.needSecond({ supplier: row.owner, amount: comp.amount, incidentAmount, on: row.receivedOn, user, secondApprover, managerPresent });
        if (second) return second;
        return yes('OK', { from: row.status, to: toStatus, qty: moveQty, sourceRemaining: row.onHand - moveQty, blockedAfter: moveQty, compensation: comp.amount, contract: comp.contract, damagedOwnership: comp.damagedOwnership });
      }
    }
    // Hủy hàng gửi bắt buộc có văn bản đồng ý của chủ hàng
    if (toStatus === 'SCRAPPED' && row.owner !== 'OWN' && !consent) return no('OWNER_CONSENT_REQUIRED');
    // Chỉ đổi một phần thì hệ thống tự tách dòng, ghi SPLIT và STATUS_CHANGE trong cùng một lần
    return yes('OK', { from: row.status, to: toStatus, qty: moveQty, sourceRemaining: row.onHand - moveQty, autoSplit: moveQty < row.onHand, blockedAfter: ['HOLD', 'DAMAGED', 'SCRAPPED'].includes(toStatus) ? moveQty : 0 });
  }

  return { invQuery, bySku, countingAt, splitLpn, mergeLpn, traceLot, recallLot, traceSerial, changeStatus, availOf, contractExpired, recallKeys };
})());
