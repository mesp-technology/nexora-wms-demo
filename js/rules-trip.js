// Quy tắc nghiệp vụ Chuyến giao nhiều đơn (OU-06), hàm thuần không sửa SEED.
Object.assign(RULES, (() => {
  const no = (code, more) => ({ ok: false, code, ...more });
  const yes = (code, more) => ({ ok: true, code, ...more });
  const tripOf = code => SEED.trips.find(t => t.code === code);
  const sum = (list, f) => list.reduce((a, x) => a + f(x), 0);
  // Đơn được ký chung biên bản chuyến hay phải có biên bản riêng, theo hợp đồng của chủ hàng. Hàng nội bộ luôn ký chung.
  const docMode = (owner, on = SEED.today) => owner === 'OWN' ? 'TRIP' : RULES.policyOf(RULES.termOn(owner, on, 'STORE') || RULES.latestContract(owner, on), 'handoverDocMode', on).value;
  // Pallet nhiều đơn dùng chung chỉ đếm một lần
  const palletsOf = orders => [...new Map(orders.flatMap(o => o.pallets || []).map(p => [p.id, p])).values()];
  const itemsOf = o => sum(o.lines, l => l.base);

  // Phí của một chủ hàng trên một chuyến. Phí theo đơn, theo món, theo kg tính từng đơn; phí theo pallet, theo chuyến tính một lần cho cả chuyến.
  function tripFee({ owner, orders, on, hour, direct = false }) {
    const pallets = palletsOf(orders), days = [...new Set(pallets.map(p => p.receivedOn))].sort();
    const buckets = days.map(d => ({ receivedOn: d, pallets: pallets.filter(p => p.receivedOn === d).length })), extra = new Map();
    const works = [...orders.map(o => ({ ORDER: 1, ITEM: itemsOf(o), KG: RULES.weight(o.lines), hour })), { PALLET: pallets.length, TRIP: 1, hour }];
    works.flatMap(work => RULES.eventFees({ supplier: owner, event: 'SHIP', work, on })).forEach(l => { const x = extra.get(l.code) || { ...l, qty: 0, amount: 0 }; x.qty += l.qty; x.amount += l.amount; extra.set(l.code, x); });
    // direct là thuộc tính của cả chuyến trung chuyển: phí CROSS_DOCK đã thu lúc nhận thay PALLET_OUT.
    return RULES.shipFee({ owner, buckets, on, direct, extra: [...extra.values()] });
  }

  // OU-06: chốt một chuyến. scanned: mã kiện đã quét lên xe. left: đơn để lại kho kèm lý do và bằng chứng đã dỡ/cất. ownSigned: đơn đã ký biên bản riêng.
  function handoverTrip({ trip, scanned = [], left = [], ownSignatureFileIds = [], vehiclePlate, driverName, debts = SEED.receivables, hour, on = SEED.today, role = 'PICKER', user, managerPresent = false, pickerSignatureFileId, driverSignatureFileId, signatureFiles = [] }) {
    const stop = RULES.deny('handover', { role, user, managerPresent, on });
    if (stop) return no(stop);
    const t = tripOf(trip);
    if (!t) return no('TRIP_NOT_FOUND');
    if (t.status === 'SHIPPED') return no('RECORD_LOCKED');
    for (const l of left) {
      if (!t.orders.some(o => o.order === l.order)) return no('TRIP_ORDER_UNKNOWN', { order: l.order });
      if (!l.reason?.trim()) return no('REASON_REQUIRED', { order: l.order });
      const fields = ['unloadLocation', 'unloadedBy', 'unloadedAt'].filter(k => !String(l[k] ?? '').trim());
      if (fields.length) return no('LEFT_UNLOAD_EVIDENCE_REQUIRED', { order: l.order, fields });
    }
    const go = t.orders.filter(o => !left.some(l => l.order === o.order));
    if (!go.length) return no('TRIP_EMPTY');
    if (!vehiclePlate?.trim() || !driverName?.trim()) return no('TRANSPORT_INFO_REQUIRED');
    const hasSignature = fileId => !!fileId && signatureFiles.some(f => f.id === fileId && f.status === 'SIGNED' && f.signedBy && f.signedAt);
    if (!hasSignature(pickerSignatureFileId) || !hasSignature(driverSignatureFileId)) return no('SIGNATURE_MISSING');
    // Từng đơn phải qua đúng các điều kiện của OU-05. Đơn không qua được thì nêu tên để đưa xuống, các đơn khác không bị giữ theo.
    const blocked = go.map(o => [o, RULES.handoverOutbound({ owner: o.owner, orderNo: o.order, order: o, pickerSignatureFileId, driverSignatureFileId, signatureFiles, driverName, vehiclePlate, palletDates: o.pallets.map(p => ({ receivedOn: p.receivedOn, pallets: 1 })), debts, exception: o.exception, shipped: o.lines.map(l => ({ sku: l.sku, qty: l.base })), direct: t.direct === true, on, role, managerPresent })]).filter(([, r]) => !r.ok).map(([o, r]) => ({ order: o.order, code: r.code }));
    if (blocked.length) return no('TRIP_ORDER_BLOCKED', { blocked });
    const need = go.flatMap(o => o.packages), wrong = [...new Set(scanned)].filter(p => !need.includes(p));
    if (wrong.length) return no('TRIP_PACKAGE_WRONG', { packages: wrong });
    const missing = go.map(o => ({ order: o.order, packages: o.packages.filter(p => !scanned.includes(p)) })).filter(x => x.packages.length);
    if (missing.length) return no('TRIP_PACKAGE_MISSING', { missing });
    const alone = go.filter(o => docMode(o.owner, on) === 'ORDER').map(o => o.order), unsigned = alone.filter(orderNo => !signatureFiles.some(f => ownSignatureFileIds.includes(f.id) && f.orderNo === orderNo && f.status === 'SIGNED' && f.signedBy && f.signedAt));
    if (unsigned.length) return no('TRIP_OWN_SIGNATURE', { orders: unsigned });
    const byOwner = [...new Set(go.map(o => o.owner))].map(owner => {
      const list = go.filter(o => o.owner === owner), fee = owner === 'OWN' ? null : tripFee({ owner, orders: list, on, hour, direct: t.direct === true });
      return { owner, orders: list.length, packages: sum(list, o => o.packages.length), pallets: palletsOf(list).length, doc: owner === 'OWN' ? 'DELIVERY_NOTE' : 'OUTBOUND_RECEIPT', signed: docMode(owner, on), ...(fee ? { source: { trip: t.code, orders: list.map(o => o.order) }, qty: fee.PALLET_OUT, amount: fee.amount, lines: fee.lines, ...(fee.extra ? { extra: fee.extra } : {}), ...(fee.feeMissing ? { feeMissing: true } : {}), ...(t.direct ? { direct: true } : {}) } : {}) };
    });
    return yes('TRIP_HANDED', { locked: true, orders: go.length, packages: need.length, signatures: 1 + alone.length, byOwner, left: left.map(l => ({ order: l.order, reason: l.reason.trim(), unloadLocation: String(l.unloadLocation).trim(), unloadedBy: String(l.unloadedBy).trim(), unloadedAt: String(l.unloadedAt).trim(), status: 'PACKED' })) });
  }
  // Phí của một chủ hàng khi mọi đơn của họ trên chuyến đều đi
  const tripFeeOf = ({ trip, owner, on = SEED.today }) => { const t = tripOf(trip), orders = t.orders.filter(o => o.owner === owner), f = tripFee({ owner, orders, on, direct: t.direct === true }); return yes('OK', { orders: orders.length, pallets: palletsOf(orders).length, amount: f.amount, ...(t.direct ? { direct: true } : {}) }); };
  return { tripFeeOf, handoverTrip, tripOf, tripFee, handoverDocOf: docMode, tripPallets: palletsOf };
})());
