// Mockup module Xuất kho (OU-01 đến OU-05), dùng chung khối giao diện của mock-inbound.js.
const outChip = s => chip(OUT_STATUS[s]);
const OUT_DOC = { DELIVERY_NOTE: 'Phiếu giao hàng', OUTBOUND_RECEIPT: 'Biên bản xuất kho' };
Object.assign(MOCK, {
  'OU-01': st => {
    if (st.startsWith('excel')) { const t = T({ excel: 'TC-4106', excelloi: 'TC-4107' }[st]), r = RULES.importOrders(t.input), err = k => (r.errors || []).find(e => e.row === k + 2);
      return web('OU-01', 'Nạp đơn xuất từ Excel', `don-xuat-1401.xlsx, ${t.input.rows.length} dòng dữ liệu`, btn('Tải mẫu') + btn('Chọn file khác') + btn('Nạp đơn', r.ok ? 'pri' : 'off'), 'lan.pln',
        `<table class="nw"><thead><tr><th>Dòng ${P('OU15')}</th><th>Số đơn</th><th>Chủ hàng ${P('OU01')}</th><th>Nơi nhận</th><th>Ngày giao</th><th>Mã hàng</th><th class="n">Số lượng</th><th>Kiểm tra</th></tr></thead><tbody>${t.input.rows.map((x, k) => { const e = err(k); return `<tr class="${e ? 'err' : ''}"><td>${k + 2}</td><td><code>${x.order}</code></td><td>${ownerChip(x.owner)}</td><td>${x.customer}</td><td>${dmy(x.shipBy)}</td><td><code>${x.sku}</code></td><td class="n">${num(x.qty)} ${x.uom}</td><td>${e ? `<span class="bad">${LABELS[e.code]}</span>` : chip(['Hợp lệ', 'g'])}</td></tr>`; }).join('')}</tbody></table>
        ${r.ok ? note('g', `Sẵn sàng nạp ${r.orders} đơn, ${r.lines} dòng hàng`, 'Nạp xong, các đơn ở trạng thái Chờ phân bổ.') : note('r', `${LABELS[r.code]} Còn ${r.errors.length} dòng cần sửa`, 'Chưa đơn nào được ghi. Sửa trong Excel, lưu lại rồi chọn file lần nữa.')}`); }
    if (st === 'no') {
      const t = T('TC-4114'), r = RULES.createOutbound(t.input), d = SEED.receivables.find(x => x.owner === t.input.owner);
      return web('OU-01', 'Đơn xuất bị giữ vì nợ quá hạn', `${nameOf(t.input.owner)} · Yêu cầu xuất 180 can nước giặt`, btn('Tạo đơn xuất', 'off'), 'tri.mgr',
        `<div class="split"><div><div class="grid4">${fld('Chủ hàng', ownerChip(t.input.owner))}${fld('Bảng phí', `<code>${d.bill}</code>`)}${fld('Hạn trả', dmy(d.dueOn), 'err')}${fld('Còn nợ', dong(d.amount - d.paidAmount), 'err')}</div>${verdict(r, 'Kho vẫn giữ hàng. Không tạo đơn, không phân bổ và không thay đổi tồn.')}${policyNote(t.input.owner, 'STORE', ['overdueDebtMode'])}</div>
        <div class="side"><h5>Cách mở lại</h5><p>Phần mềm kế toán đồng bộ số đã trả. Khi số còn nợ về 0, yêu cầu xuất được phép tạo lại.</p>${fld('Nguồn số nợ', `<code>${d.source}</code>`)}${fld('Đồng bộ lúc', d.syncedAt)}</div></div>`);
    }
    if (st === 'ngoaile') {
      const t = T('TC-4127'), i = t.input, r = RULES.createOutbound(i), bad = RULES.createOutbound(T('TC-4128').input), x = SEED.exceptions.find(e => e.code === i.exception), d = SEED.receivables.find(y => y.owner === i.owner), unit = RULES.item(x.sku).base;
      return web('OU-01', 'Tạo đơn xuất theo phiếu ngoại lệ', `${nameOf(i.owner)}, yêu cầu ${i.requestDoc}`, btn('Tạo đơn xuất', r.ok ? 'pri' : 'off'), 'lan.pln',
        `<div class="split"><div><div class="grid4">${fld('Chủ hàng', ownerChip(i.owner))}${fld('Hàng', RULES.item(x.sku).name)}${fld('Số lượng', `${i.lines[0].qty} ${unit}`)}${fld('Còn nợ quá hạn', dong(d.amount - d.paidAmount), 'err', P('OU17'))}</div>${fld('Phiếu ngoại lệ', `<code>${x.code}</code>, nhiều nhất ${x.max} ${unit}, hết ngày ${dmy(x.until)}`, '', P('C30'))}
        ${note('g', `Được xuất đúng ${i.lines[0].qty} ${unit}`, 'Đơn ghi kèm số phiếu ngoại lệ. Hàng còn lại của An Khê vẫn bị giữ.')}</div>
        <div class="side"><h5>Nếu nhập 51 ${unit}</h5>${verdict(bad)}<p class="cap"><a href="#ct-08">Mở phiếu ngoại lệ</a></p></div></div>`);
    }
    if (['huy', 'huychan'].includes(st)) {
      const t = T(st === 'huy' ? 'TC-4109' : 'TC-4110'), i = t.input, r = RULES.cancelOutbound(i), o = SEED.outboundOrders.find(x => x.order === i.orderNo);
      return web('OU-01', 'Hủy đơn xuất', `${o.order} · ${o.customer} · ${outChip(r.ok ? r.status : o.status)}`, btn('Xác nhận hủy', r.ok ? 'pri' : 'off'), 'tri.mgr',
        `<div class="split"><div><div class="grid4">${fld('Chủ hàng', ownerChip(o.owner))}${fld('Lý do hủy', i.reason, '', P('OU16'))}${fld('Đã phân bổ', `${o.allocations.reduce((a, x) => a + x.qty, 0)} cái`)}${fld('Đã lấy khỏi kệ', `${o.allocations.reduce((a, x) => a + x.picked, 0)} cái`)}</div>
        <table><thead><tr><th>LPN</th><th>Hàng</th><th class="n">Đang giữ</th><th class="n">Đã lấy</th><th>Trả về</th><th>Kết quả</th></tr></thead><tbody>${o.allocations.map(a => { const row = SEED.inventory.find(x => x.lpn === a.lpn && x.sku === a.sku); return `<tr><td><code>${a.lpn}</code></td><td>${RULES.item(a.sku).name}</td><td class="n">${a.qty}</td><td class="n">${a.picked}</td><td><code>${row.location}</code></td><td>${a.picked ? i.restockScans.some(s => s.lpn === a.lpn && s.location === row.location) ? chip(['Đã quét về kệ', 'g']) : chip(['Chưa quét', 'r']) : chip(['Chỉ nhả giữ', 'n'])}</td></tr>`; }).join('')}</tbody></table>
        ${r.movements?.length ? note('b', 'Sổ ghi MOVE, không cộng tồn lần nữa', r.movements.map(m => `${m.lpn}: ${m.qty} cái từ khu lấy hàng về ${m.to}`).join('<br>')) : ''}${policyNote(o.owner, 'STORE', ['ouCancelFeeMode'], i.on)}</div>
        <div class="side"><h5>${r.ok ? 'Đã hủy có kiểm soát' : 'Chưa thể hoàn tất hủy'}</h5>${verdict(r)}${r.billable ? `${fld('Phí hủy theo hợp đồng', dong(r.billable.amount))}${fld('Chứng từ', `<code>${r.billable.doc}</code>`)}` : ''}${r.ok ? fld('Trạng thái đơn', outChip('CANCELLED')) : btn('Quét LPN trả kệ', 'pri full')}</div></div>`);
    }
    const rows = st === 'rong' ? [] : SEED.outboundOrders.filter(o => st === 'guikho' ? o.kind === 'STORE' : st === 'hethd' ? o.owner === 'NCC-005' : true);
    return web('OU-01', 'Đơn xuất', 'Đơn bán nội bộ và lệnh xuất hàng gửi của đối tác · Tính đến 12/01/2027', btn('Nạp đơn từ Excel') + btn('Tạo đơn xuất', 'pri'), 'lan.pln',
      `<div class="tabs">${['OPEN', 'ALLOCATED'].map(s => `<div><b>${rows.filter(r => r.status === s).length}</b>${OUT_STATUS[s][0]}</div>`).join('')}<div><b>${rows.filter(r => r.owner === 'OWN').length}</b>Nội bộ</div><div><b>${rows.filter(r => r.kind === 'STORE').length}</b>Hàng gửi</div></div>
      ${rows.length ? `<table><thead><tr><th>Số đơn ${P('OU01')}</th><th>Chủ hàng</th><th>Nơi nhận</th><th>Hàng</th><th>Giao dự kiến</th><th>Trạng thái</th><th>Lưu ý</th></tr></thead><tbody>${rows.map(o => `<tr><td><code>${o.order}</code></td><td>${ownerChip(o.owner)}</td><td>${o.customer}</td><td>${o.lines.map(l => `${RULES.item(l.sku).name}: ${qtyBase(l.base, l.sku)}`).join('<br>')}</td><td>${dmy(o.shipBy)}</td><td>${outChip(o.status)}</td><td>${o.owner === 'NCC-005' ? chip(['Hết HĐ vẫn xuất', 'o']) : '–'}</td></tr>`).join('')}</tbody></table>`
      : `<div class="empty"><b>Chưa có đơn xuất nào</b><p>Tạo đơn bán nội bộ hoặc lệnh xuất hàng gửi từ yêu cầu của chủ hàng.</p>${btn('Tạo đơn xuất', 'pri')}</div>`}
      ${st === 'hethd' ? note('b', `Hợp đồng hết hạn vẫn xuất bình thường ${P('OU02')}`, 'NCC-005 không nhận thêm hàng mới, nhưng vẫn được lấy 360 can nước giặt (2 pallet) còn trong kho về.') : ''}`);
  },
  'OU-02': st => {
    const t = T({ fefo: 'TC-4201', thieu: 'TC-4202', honhop: 'TC-4203', nguyen: 'TC-4205', hethan: 'TC-4204', theohd: 'TC-4212' }[st]), i = t.input, r = RULES.allocateOrder(i);
    return web('OU-02', 'Phân bổ & gom đợt', `${ownerLabel(i.owner)} · ${RULES.item(i.sku).name} · Cần ${qtyBase(i.qty, i.sku)}`, btn('Gom đợt') + btn('Chạy phân bổ', r.ok ? 'pri' : 'off'), 'lan.pln',
      `<div class="split"><div><div class="grid4">${fld('Chủ hàng', ownerChip(i.owner), '', P('OU03'))}${fld('Mã hàng', `<code>${i.sku}</code>`)}${fld('Cần phân bổ', qtyBase(i.qty, i.sku))}${fld('Đã giữ được', qtyBase(r.allocated || 0, i.sku))}</div>
      ${r.picks?.length ? `<table><thead><tr><th>Thứ tự</th><th>LPN / Lô</th><th>Hạn dùng</th><th>Xuất chót</th><th class="n">Số lấy</th><th>Kiểu lấy ${P('OU06')}</th><th>Cờ</th></tr></thead><tbody>${r.picks.map((p, k) => `<tr><td>${k + 1}</td><td><code>${p.lpn}</code><br><small>Lô ${p.lot}</small></td><td>${dmy(p.expiry)}</td><td>${dmy(p.lastShipOn)}</td><td class="n"><b>${qtyBase(p.qty, i.sku)}</b></td><td>${p.pickMode === 'FULL_LPN' ? 'Nguyên pallet' : 'Lấy lẻ'}</td><td>${p.nearExpiry ? chip(['Cận hạn ưu tiên', 'o']) : chip(['Thường', 'n'])}</td></tr>`).join('')}</tbody></table>`
      : verdict(r)}
      ${st === 'fefo' ? note('g', `Lô cận hạn được lấy trước ${P('OU04')}`, 'Cả hai pallet đều cận hạn. LPN-00000108 xuất chót 25/01 nên đi trước LPN-00000107, dù hạn dùng dài hơn.') : st === 'thieu' ? note('o', `Không lấy hàng của chủ khác để bù ${P('OU05')}`, 'Thiếu 70 bao gạo: chờ Minh Phát gửi thêm hoặc cắt đơn.') : st === 'theohd' ? note('b', `Chủ hàng đã chọn lô ${i.lots.join(', ')} ${P('OU13')}`, 'Hệ thống chỉ lấy đúng lô này, không tự đổi sang lô khác.') : ''}${policyNote(i.owner, 'STORE', ['pickOrder', 'minOutDays'])}</div>
      <div class="side"><h5>Kết quả phân bổ</h5>${verdict(r)}${r.short ? fld('Còn thiếu', qtyBase(r.short, i.sku), 'err') : ''}${btn('Tạo nhiệm vụ lấy hàng', r.ok ? 'pri full' : 'off full')}</div></div>`);
  },
  'OU-03': st => {
    const t = T({ ok: 'TC-4301', sailo: 'TC-4302', serial: 'TC-4303', thieu: 'TC-4304', guilai: 'TC-4305', dangkiem: 'TC-4310' }[st]), i = t.input, r = RULES.pickScan(i);
    return `<div class="phones">${phone('Nhiệm vụ lấy', `<div class="big"><small>Chủ hàng: ${ownerLabel(i.owner)}</small><code>${i.expectedLpn}</code></div>${fld('Mặt hàng', RULES.item(i.sku).name)}${fld('Cần lấy', qtyBase(i.allocatedQty, i.sku))}${fld('LPN vừa quét', `<code>${i.scannedLpn}</code>`, r.code === 'LPN_OWNER_MISMATCH' ? 'err' : '')}${i.serials ? fld('Serial', i.serials.join(', '), '', P('OU08')) : ''}`, btn('Quét LPN tiếp', 'pri full'))}
      ${phone('Xác nhận lấy', `<div class="big"><small>Kết quả quét ${P('OU07')}</small><code>${{ OK: 'Đã lấy', SHORT_PICK: 'Lấy thiếu', REPLAYED: 'Đã ghi rồi' }[r.code] || 'Bị chặn'}</code></div>${fld('Số thực lấy', qtyBase(i.qty, i.sku), r.code === 'SHORT_PICK' ? 'err' : '')}${i.shortReason ? fld('Lý do thiếu', i.shortReason, '', P('OU09')) : ''}${verdict(r)}${r.ok && r.code !== 'REPLAYED' ? fld('Còn thiếu', qtyBase(r.short || 0, i.sku)) : ''}`, btn(r.ok ? 'Xác nhận' : 'Quét lại', r.ok ? 'pri full' : 'off full'))}</div>`;
  },
  'OU-04': st => {
    const t = T({ ok: 'TC-4401', lech: 'TC-4402', guikho: 'TC-4404', nhiet: 'TC-4403' }[st]), i = t.input, r = RULES.packOrder(i);
    return web('OU-04', 'Đóng gói & kiểm đếm cuối', `${RULES.item(i.sku).name} · Đối chiếu trước khi bàn giao xe`, btn('In tem vận đơn') + btn('Xác nhận đóng gói', r.ok ? 'pri' : 'off'), 'viet.pck',
      `<div class="split"><div><div class="grid4">${fld('Số phân bổ', qtyBase(i.allocatedQty, i.sku))}${fld('Số đã lấy', qtyBase(i.pickedQty, i.sku), r.code === 'PACK_QTY_MISMATCH' ? 'err' : '', P('OU10'))}${fld('Nhiệt độ đóng gói', i.tempC != null ? `${String(i.tempC).replace('.', ',')}°C` : 'Không yêu cầu', r.code === 'QC_TEMP_OUT_OF_RANGE' ? 'err' : '')}${fld('Số pallet xuất', `${i.palletsOut ?? 1} pallet`)}</div>${verdict(r)}</div>
      <div class="side"><h5>Chuyển bước bàn giao</h5>${r.ok ? note('g', `Đóng đủ ${qtyBase(r.packed, i.sku)}`, `Ghi ${r.palletsOut} pallet xuất để chuyển sang bước ký bàn giao.`) : note('r', 'Chưa thể đóng gói')}${btn('Mở bàn giao xe', r.ok ? 'pri full' : 'off full')}</div></div>`);
  },
  'OU-05': st => {
    const t = T({ ok: 'TC-4501', thieuky: 'TC-4502', guikho: 'TC-4503', dakhoa: 'TC-4504', nhieungay: 'TC-4505', saingay: 'TC-4506', trongoi: 'TC-4507', thieugia: 'TC-4512' }[st]), i = t.input, r = RULES.handoverOutbound(i);
    const feeNote = r.billable ? r.billable.included ? `${r.billable.PALLET_OUT} pallet xuất, phí trọn gói của ${r.billable.lines[0].contract} đã gồm phí xuất.` : (r.billable.lines?.length > 1 || r.billable.feeMissing
      ? r.billable.lines.map(l => l.feeMissing ? `${l.pallets} pallet nhập ${dmy(l.receivedOn)}: thiếu đơn giá, chưa tính được phí` : `${l.pallets} pallet nhập ${dmy(l.receivedOn)} × ${dong(l.rate)} = ${dong(l.amount)}`).join('<br>') + `<br><b>${r.billable.feeMissing ? 'Chưa tính được tổng phí vì thiếu đơn giá' : `Tổng ${dong(r.billable.amount)}`}</b>`
      : `Ghi ${r.billable.PALLET_OUT} pallet xuất × ${dong(r.billable.rate)} = ${dong(r.billable.amount)} (${r.billable.contract}).`) : '';
    return web('OU-05', 'Bàn giao vận chuyển & chốt xuất', `${ownerLabel(i.owner)} · Xe ${i.vehiclePlate}`, r.ok ? chip(['Đã xuất kho', 'g']) : btn('Chốt xuất', 'off'), i.owner === 'OWN' ? 'viet.pck' : 'tri.mgr',
      `<div class="split"><div><div class="grid4">${fld('Chủ hàng', ownerChip(i.owner))}${fld('Tài xế', i.driverName)}${fld('Biển số xe', `<code>${i.vehiclePlate}</code>`)}${fld('Số pallet xuất', `${i.palletsOut ?? 1} pallet`)}</div>
      <div class="grid4">${fld('Chữ ký kho', i.pickerSigned ? chip(['Đã ký', 'g']) : chip(['Chưa ký', 'r']), '', P('OU11'))}${fld('Chữ ký tài xế', i.driverSigned ? chip(['Đã ký', 'g']) : chip(['Chưa ký', 'r']))}${fld('Chứng từ xuất', r.output ? OUT_DOC[r.output] : 'Chưa tạo')}${fld('Trạng thái khóa', r.locked ? chip(['Đã khóa', 'n']) : 'Mở')}</div>
      ${verdict(r, feeNote)}${i.owner === 'OWN' ? '' : policyNote(i.owner, 'STORE', ['trongoi', 'thieugia'].includes(st) ? ['flatFeeCovers', 'missingFeeMode'] : ['feeRateBasis', 'postExpiryFeePct'], i.on)}</div>
      <div class="side"><h5>Chuyển tiếp sau chốt ${P('OU12')}</h5>${r.billable ? fld('Phí xuất hàng gửi', dong(r.billable.amount)) : fld('Chứng từ', OUT_DOC[r.output] || '–')}${btn('Tải biên bản', r.ok ? 'pri full' : 'off full')}</div></div>`);
  }
});
