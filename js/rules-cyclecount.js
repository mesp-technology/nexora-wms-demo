// Quy tắc nghiệp vụ module Kiểm kê & điều chỉnh (CC-01 đến CC-04), hàm thuần không sửa SEED.
Object.assign(RULES, (() => {
  const no = (code, more) => ({ ok: false, code, ...more });
  const yes = (code, more) => ({ ok: true, code, ...more });
  const countOf = code => SEED.cycleCounts.find(c => c.code === code);
  const lineOf = (cc, id) => cc?.lines.find(l => l.id === id);

  // Đơn giá dùng để định giá phần lệch (hàng nội bộ lấy giá mua; hàng gửi lấy giá trị khai báo trong hợp đồng)
  function unitValueOf({ owner, sku, on = SEED.today }) {
    if (owner === 'OWN') {
      const row = SEED.inventory.find(r => r.owner === 'OWN' && r.sku === sku);
      const c = row?.termId ? SEED.contracts.find(x => x.contract === row.termId) : RULES.termOn('NCC-001', on, 'BUY');
      return c ? (RULES.termsOn(c, on).items?.[sku]?.price || 0) : 0;
    }
    const c = RULES.termOn(owner, on, 'STORE') || RULES.latestContract(owner, on, 'STORE');
    return c ? (RULES.termsOn(c, on).items?.[sku]?.value || 0) : 0;
  }

  // CC-01: danh sách ô thuộc phạm vi kiểm kê theo ZONE, LOCATION, SKU hoặc OWNER
  function ccScopeLocations({ scope, target }) {
    if (scope === 'LOCATION') return SEED.locations.filter(l => l.code === target).map(l => l.code);
    if (scope === 'ZONE') return SEED.locations.filter(l => l.code.startsWith(target)).map(l => l.code);
    if (scope === 'SKU') return [...new Set(SEED.inventory.filter(r => r.sku === target).map(r => r.location))];
    if (scope === 'OWNER') return [...new Set(SEED.inventory.filter(r => r.owner === target).map(r => r.location))];
    return [];
  }

  // CC-01: tạo đợt kiểm kê mới
  function createCount({ scope, target, blind, role, user, managerPresent = false, on = SEED.today, busyLocations }) {
    const stop = RULES.deny('cc.plan', { role, user, managerPresent, on });
    if (stop) return no(stop);
    if (!['ZONE', 'LOCATION', 'SKU', 'OWNER'].includes(scope)) return no('CC_SCOPE_INVALID');
    if (!target?.trim()) return no('CC_TARGET_REQUIRED');
    if (scope === 'OWNER' && target !== 'OWN' && !SEED.suppliers.some(s => s.code === target)) return no('OWNER_UNKNOWN');
    if (scope === 'SKU' && !RULES.item(target)) return no('ITEM_UNKNOWN');
    // Hợp đồng không dùng bước kiểm kê riêng thì không lập đợt theo chủ hàng; ô của họ vẫn được kiểm khi kho kiểm theo dãy
    if (scope === 'OWNER' && target !== 'OWN' && RULES.stepFor(target, 'STORE', 'COUNT', on) === 'OFF') return no('STEP_NOT_USED', { step: 'COUNT' });
    const locs = ccScopeLocations({ scope, target });
    if (!locs.length) return no('CC_SCOPE_EMPTY');
    const busy = busyLocations ?? SEED.cycleCounts.filter(c => ['PLANNED', 'COUNTING', 'REVIEWING', 'APPROVED'].includes(c.status)).flatMap(c => c.locations);
    const conflict = locs.filter(l => busy.includes(l));
    if (conflict.length) return no('CC_LOCATION_BUSY', { locations: conflict });
    const useBlind = blind ?? (RULES.settingOn('ccBlindMode', on) === 'BLIND');
    return yes('CC_CREATED', { scope, target, locations: locs, freeze: true, blind: useBlind, showBook: !useBlind });
  }

  // CC-01: hủy đợt kiểm kê khi chưa chốt điều chỉnh
  function cancelCount({ countCode, reason, role, user, managerPresent = false, on = SEED.today }) {
    const stop = RULES.deny('cc.plan', { role, user, managerPresent, on });
    if (stop) return no(stop);
    const cc = countOf(countCode);
    if (!cc) return no('CC_NOT_FOUND');
    if (['APPROVED', 'CLOSED'].includes(cc.status)) return no('CC_ALREADY_LOCKED');
    if (!reason?.trim()) return no('REASON_REQUIRED');
    return yes('CC_CANCELLED', { countCode, releasedLocations: cc.freeze ? cc.locations : [] });
  }

  // CC-02: ghi nhận một lượt đếm trên máy quét
  function countScan({
    countCode, location, lpn, sku, uom, qty, lot, expiry, serials = [],
    damagedQty = 0, photos = 0, round = 1, unexpected = false,
    user, role, managerPresent = false, clientScanId, seenScanIds = [], on = SEED.today, storedResponse
  }) {
    if (clientScanId && seenScanIds.includes(clientScanId)) return storedResponse || yes('REPLAYED', { duplicate: true });
    const stop = RULES.deny('cc.count', { role, user, managerPresent, on });
    if (stop) return no(stop);
    const cc = countOf(countCode);
    if (!cc) return no('CC_NOT_FOUND');
    if (!['PLANNED', 'COUNTING'].includes(cc.status)) return no('CC_NOT_COUNTABLE');
    if (!cc.locations.includes(location)) return no('CC_LOCATION_NOT_IN_COUNT', { location });
    if (!(qty >= 0)) return no('CC_QTY_INVALID');
    if (damagedQty > 0 && !(photos > 0)) return no('PHOTO_REQUIRED');
    if (damagedQty > qty) return no('CC_DAMAGED_EXCEEDS_QTY');
    const it = RULES.item(sku);
    if (!it && !unexpected) return no('ITEM_UNKNOWN');
    if (it && it.lot && qty > 0 && !lot?.trim()) return no('LOT_REQUIRED');
    if (it && it.expiry && qty > 0 && !expiry) return no('EXPIRY_REQUIRED');
    const factor = it ? it.uoms[uom || it.base] : 1;
    if (!factor) return no('UOM_UNKNOWN');
    const countedBase = qty * factor;
    if (!Number.isInteger(countedBase)) return no('UOM_FRACTION');
    if (it && it.serial) {
      if (new Set(serials).size !== serials.length) return no('SERIAL_DUPLICATE');
      if (serials.length !== countedBase) return no('CC_SERIAL_COUNT_MISMATCH', { expected: countedBase, got: serials.length });
    }
    if (unexpected) return yes('CC_UNEXPECTED_LPN', { location, lpn, sku, countedBase, requiresReview: true });
    const line = cc.lines.find(l => l.location === location && l.lpn === lpn && l.sku === sku && (!it.lot || l.lot === lot));
    if (!line) return yes('CC_UNEXPECTED_LPN', { location, lpn, sku, countedBase, requiresReview: true });
    if (round === 2 && line.count1By === user) return no('CC_RECOUNT_SAME_USER', { count1By: line.count1By });
    const diffBase = countedBase - line.bookBase;
    const diffPct = line.bookBase > 0 ? Math.abs(diffBase) / line.bookBase * 100 : (countedBase > 0 ? 100 : 0);
    const threshold = RULES.settingOn('ccRecountPct', on);
    if (diffBase === 0 && damagedQty === 0) return yes('CC_MATCHED', { location, lpn, bookBase: line.bookBase, countedBase, diffBase: 0, showBook: !cc.blind });
    if (round === 1 && diffPct > threshold) {
      return yes('CC_RECOUNT_REQUIRED', { location, lpn, bookBase: cc.blind ? null : line.bookBase, countedBase, diffBase: cc.blind ? null : diffBase, diffPct: cc.blind ? null : +diffPct.toFixed(2), threshold });
    }
    return yes('CC_VARIANCE_RECORDED', { location, lpn, countedBase, diffBase, diffPct: +diffPct.toFixed(2), damagedBase: damagedQty * factor, round });
  }

  // Tính lại chênh lệch phí lưu kho kỳ trước khi kho kiểm kê sai (không sửa bảng phí đã chốt)
  function priorFeeAdjustment({ owner, billCode, receivedOn, from, to, deltaPallets, mode, on = SEED.today }) {
    if (owner === 'OWN') return no('CC_PRIOR_FEE_NOT_STORE');
    const bill = SEED.bills.find(b => b.code === billCode);
    if (!bill || bill.supplier !== owner) return no('BILL_NOT_FOUND');
    if (!from || !to || to < from) return no('PERIOD_INVALID');
    if (!Number.isFinite(deltaPallets) || deltaPallets === 0) return no('CC_PRIOR_DELTA_INVALID');
    const contract = RULES.termOn(owner, from, 'STORE') || RULES.latestContract(owner, from, 'STORE');
    if (!contract) return no('BILL_NOT_STORE');
    const effMode = mode || RULES.policyOf(contract, 'ccPriorFeeMode', on).value;
    if (effMode === 'NO_RETRO_ADJUST') return yes('CC_PRIOR_FEE_WAIVED', { billCode, mode: effMode, billableDays: 0, amount: 0 });
    const rateRes = RULES.feeRateTerm({ supplier: owner, receivedOn: receivedOn || from, on: from, feeType: 'PALLET_DAY' });
    if (!rateRes.ok) return rateRes;
    // Tính đúng số ngày có thu phí (bỏ các ngày miễn lưu kho theo hợp đồng của kỳ cũ)
    const daysRes = RULES.storageDays({ supplier: owner, stay: { in: receivedOn || from, out: null }, from, to });
    if (!daysRes.ok) return daysRes;
    const billableDays = daysRes.days;
    const amount = Math.round(deltaPallets * billableDays * rateRes.rate);
    const oldBillLocked = bill.status === 'CLOSED';
    const nextPeriod = oldBillLocked && effMode === 'CREDIT_NEXT_PERIOD' ? RULES.billPeriod({ supplier: owner, on }) : null;
    return yes('CC_PRIOR_FEE_ADJUSTED', {
      billCode, oldBillLocked, mode: effMode, contract: rateRes.contract, rate: rateRes.rate,
      billableDays, deltaPallets, amount,
      target: effMode === 'SEPARATE_DEBIT_CREDIT' ? 'SEPARATE_DOC' : (oldBillLocked ? 'NEXT_PERIOD' : 'CURRENT_BILL'),
      ...(nextPeriod?.ok ? { targetPeriod: { from: nextPeriod.from, to: nextPeriod.to } } : {})
    });
  }

  // CC-03: duyệt chênh lệch cho một dòng kiểm kê
  const VALID_REASONS = ['MISPICK', 'UNRECORDED_RECEIPT', 'DAMAGED_HANDLING', 'THEFT_LOSS', 'SYSTEM_ERROR', 'SUPPLIER_ERROR', 'PRIOR_COUNT_ERROR'];
  function decideCountLine({
    countCode, lineId, decision = 'APPROVE', reason, fault = 'WAREHOUSE',
    user, role, managerPresent = false, secondApprover,
    ownerConsent = false, consentFile, agreed, agreedFile,
    priorBill, priorReceivedOn, priorFrom, priorTo, deltaPallets, priorFeeMode, on = SEED.today
  }) {
    const stop = RULES.deny('cc.decide', { role, user, managerPresent, on });
    if (stop) return no(stop);
    const cc = countOf(countCode);
    if (!cc) return no('CC_NOT_FOUND');
    if (!['COUNTING', 'REVIEWING'].includes(cc.status)) return no('CC_NOT_REVIEWABLE');
    const line = lineOf(cc, lineId);
    if (!line) return no('CC_LINE_NOT_FOUND');
    if (decision === 'RECOUNT') return yes('CC_RECOUNT_ORDERED', { lineId, nextRound: (line.count2 != null ? 3 : 2) });
    if (line.state === 'RECOUNT_REQUIRED' && line.count2 == null) return no('CC_NEEDS_RECOUNT');
    if ([line.count1By, line.count2By].includes(user)) return no('SOD_VIOLATION');
    const finalQty = line.count2 ?? line.count1;
    if (finalQty == null) return no('CC_NOT_COUNTED');
    const diffBase = finalQty - line.bookBase;
    if (diffBase === 0) return yes('CC_LINE_APPROVED', { lineId, diffBase: 0, adjustType: 'NONE', diffValue: 0 });
    if (!reason || !VALID_REASONS.includes(reason)) return no('REASON_REQUIRED');
    const unitVal = unitValueOf({ owner: line.owner, sku: line.sku, on });
    const diffValue = Math.abs(diffBase) * unitVal;
    const isStore = line.owner !== 'OWN';
    const contract = isStore ? (RULES.termOn(line.owner, on, 'STORE') || RULES.latestContract(line.owner, on, 'STORE')) : null;
    const secondLimit = isStore ? RULES.policyOf(contract, 'ccSecondApprovalAmount', on).value : RULES.settingOn('ccSecondApprovalAmount', on);
    // Hợp đồng chọn so ngưỡng với giá trị phần lệch hay với số tiền kho phải đền. Chưa tính được tiền đền thì vẫn so giá trị phần lệch.
    const byComp = isStore && RULES.policyOf(contract, 'ccSecondBasis', on).value === 'COMPENSATION' && diffBase < 0 && fault === 'WAREHOUSE';
    const payout = byComp ? RULES.compAmount({ term: RULES.termsOn(contract, on), sku: line.sku, base: Math.abs(diffBase), docBase: line.bookBase }) : null;
    const weighed = payout?.ok && contract.method !== 'MANUAL' ? payout.amount : diffValue;
    if (secondLimit > 0 && weighed > secondLimit) {
      if (!secondApprover) return no('SECOND_APPROVAL_REQUIRED', { diffValue, threshold: secondLimit, ...(byComp ? { payout: weighed } : {}) });
      if (!RULES.validSecondApprover(secondApprover, user, line.count1By, managerPresent, 'cc.second') || secondApprover === line.count2By) {
        return no('SECOND_APPROVER_INVALID');
      }
    }
    const adjustType = diffBase < 0 ? 'ADJUST_OUT' : 'ADJUST_IN';
    let comp = null, consentPending = false, priorFeeAdj = null;
    if (reason === 'PRIOR_COUNT_ERROR') {
      if (!isStore) return no('CC_PRIOR_FEE_NOT_STORE');
      priorFeeAdj = priorFeeAdjustment({
        owner: line.owner,
        billCode: priorBill || line.priorBill,
        receivedOn: priorReceivedOn || line.priorReceivedOn,
        from: priorFrom || line.priorFrom,
        to: priorTo || line.priorTo,
        deltaPallets: deltaPallets ?? line.deltaPallets,
        mode: priorFeeMode,
        on
      });
      if (!priorFeeAdj.ok) return priorFeeAdj;
    }
    if (isStore) {
      const mode = RULES.policyOf(contract, 'ccOwnerConsentMode', on).value;
      if (mode === 'REQUIRED' && (!ownerConsent || !consentFile?.trim())) {
        if (decision === 'APPROVE') return no('CC_OWNER_CONSENT_REQUIRED', { owner: line.owner, waitDays: RULES.policyOf(contract, 'ccOwnerConsentDays', on).value });
        consentPending = true;
      }
      if (diffBase < 0 && fault === 'WAREHOUSE' && reason !== 'PRIOR_COUNT_ERROR') {
        const inv = SEED.inventory.find(r => r.lpn === line.lpn && r.sku === line.sku);
        comp = RULES.compensation({
          supplier: line.owner, sku: line.sku, base: Math.abs(diffBase),
          docBase: line.bookBase, on: inv?.receivedOn || on, incidentOn: on, agreed, agreedFile
        });
        if (!comp.ok) return comp;
      }
    }
    return yes('CC_LINE_APPROVED', {
      lineId, owner: line.owner, diffBase, diffValue, adjustType, reason, fault, consentPending,
      ...(comp ? { compensation: comp.amount, compContract: comp.contract } : {}),
      ...(priorFeeAdj ? { priorFeeAdj, priorFeeAmount: priorFeeAdj.amount, priorFeeTarget: priorFeeAdj.target } : {}),
      ...(isStore ? {} : { companyWriteOff: diffBase < 0 ? diffValue : 0 })
    });
  }

  // CC-04: chốt phiếu điều chỉnh, sau đó không sửa được, ghi sổ biến động và mở khóa ô
  function closeAdjustment({ countCode, user, role, managerPresent = false, on = SEED.today, lineStates }) {
    const stop = RULES.deny('cc.adjust', { role, user, managerPresent, on });
    if (stop) return no(stop);
    const cc = countOf(countCode);
    if (!cc) return no('CC_NOT_FOUND');
    if (cc.status === 'CLOSED') return no('CC_ALREADY_CLOSED');
    if (cc.status === 'CANCELLED') return no('CC_ALREADY_LOCKED');
    const states = lineStates ?? cc.lines.map(l => l.state);
    if (states.some(s => !['APPROVED', 'MATCHED'].includes(s))) return no('CC_HAS_OPEN_LINES');
    const movements = cc.lines.filter(l => (l.count2 ?? l.count1) !== l.bookBase).map(l => {
      const finalQty = l.count2 ?? l.count1, diff = finalQty - l.bookBase;
      const unitVal = unitValueOf({ owner: l.owner, sku: l.sku, on });
      return { lpn: l.lpn, location: l.location, owner: l.owner, sku: l.sku, type: diff < 0 ? 'ADJUST_OUT' : 'ADJUST_IN', qty: Math.abs(diff), value: Math.abs(diff) * unitVal };
    });
    const compOwners = [...new Set(cc.lines.filter(l => l.owner !== 'OWN' && (l.count2 ?? l.count1) < l.bookBase && l.reason !== 'PRIOR_COUNT_ERROR').map(l => l.owner))];
    const priorFeeOwners = [...new Set(cc.lines.filter(l => l.reason === 'PRIOR_COUNT_ERROR' && l.owner !== 'OWN').map(l => l.owner))];
    return yes('CC_ADJUSTMENT_CLOSED', {
      countCode, movements: movements.length, releasedLocations: cc.freeze ? cc.locations : [],
      compRequired: compOwners, ...(priorFeeOwners.length ? { priorFeeOwners } : {}), lines: movements
    });
  }

  return { unitValueOf, ccScopeLocations, createCount, cancelCount, countScan, priorFeeAdjustment, decideCountLine, closeAdjustment };
})());
