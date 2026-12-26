// Mockup Điều chuyển & bổ sung (TR-01..03) và Hàng trả (RT-01..03).
Object.assign(MOCK, {
  'TR-01': st => {
    const err = st === 'chan', r = err ? RULES.createTransfer(T('TC-9102').input) : null, held = err ? RULES.createTransfer(T('TC-9113').input) : null;
    return web('TR-01', 'Lệnh chuyển kho & bổ sung', 'Chuyển ô, bổ sung ô lấy hàng và chuyển giữa hai kho', btn('Tạo lệnh', 'pri'), 'lan.pln',
      `<table><thead><tr><th>Mã lệnh ${P('TR01')}</th><th>Loại</th><th>Pallet / Hàng</th><th>Từ → Đến</th><th class="n">SL</th><th>Trạng thái ${P('TR02')}</th></tr></thead><tbody>${SEED.transfers.map(x => `<tr><td><code>${x.code}</code></td><td>${TR_TYPE[x.type]}</td><td>${RULES.item(x.sku).name}<br><small><code>${x.lpn}</code> · ${ownerLabel(x.owner)}</small></td><td><code>${x.fromLoc || x.fromWh}</code> → <code>${x.toLoc || x.toWh}</code></td><td class="n">${qtyBase(x.qtyBase, x.sku)}</td><td>${chip(TR_STATUS[x.status])}</td></tr>`).join('')}</tbody></table>
      ${err ? verdict(r, 'Gạo bảo quản ở nhiệt độ thường, không chuyển vào ô mát C-01-1-03.') + verdict(held, `Pallet LPN-00000104 còn 140 bao gạo, ${held.heldBy.join(' và ')} đã giữ hết.`) : note('b', 'Chuyển giữa hai kho', 'Lệnh từ HCM1 sang HN1 phải được Quản lý kho duyệt thì xe nâng mới quét xuất được.')}`);
  },
  'TR-02': st => {
    const isErr = st === 'chan', t = T(isErr ? 'TC-9203' : 'TC-9201'), i = t.input, r = RULES.executeTransferScan(i);
    return `<div class="phones">${phone('Chuyển ô', `<div class="big"><small>${i.code}</small><code>${i.scannedTo}</code></div>${fld('LPN quét được', `<code>${i.scannedLpn}</code>`, '', P('TR03'))}${fld('Số lượng', num(i.qtyBase))}${verdict(r, isErr ? 'Lệnh chuyển giữa hai kho đang chờ Quản lý kho duyệt.' : 'Mất mạng rồi gửi lại cũng không ghi hai lần.')}`, btn(r.ok ? 'Hoàn tất chuyển' : 'Chờ duyệt', r.ok ? 'pri full' : 'off full'), '14:05')}</div>`;
  },
  'TR-03': st => {
    const p = RULES.replenishPlan({ role: 'PLANNER' }), bad = st === 'chan', t = bad ? T('TC-9303') : null;
    const why = { COUNTING: x => `Ô <code>${x.fromLoc}</code> đang kiểm kê (${x.by}). Chuyển được sau khi chốt đợt.`, NO_SLOT: () => 'Chưa có ô trống ở tầng 1. Chờ lấy xong pallet trước.' };
    const row = (x, to) => `<tr><td><code>${x.order}</code><br><small>Giao ${dmy(x.shipBy)} · ${ownerLabel(x.owner)}</small></td><td><b>${RULES.item(x.sku).name}</b><br><small><code>${x.lpn}</code> · Lô ${x.lot}</small></td><td><code>${x.fromLoc}</code><br><small>Tầng ${+x.fromLoc.split('-')[2]}</small></td><td>${to}</td><td class="n">${qtyBase(x.qtyBase, x.sku)}</td></tr>`;
    return web('TR-03', 'Bổ sung ô lấy hàng', 'Đơn sắp giao còn hàng nằm trên cao', btn('Tạo lệnh bổ sung', bad ? 'off' : 'pri'), 'lan.pln',
      bad ? `<div class="split"><div>${fld('Pallet', `<code>${t.input.lpn}</code>`)}${fld('Ô nguồn', `<code>${t.input.fromLoc}</code> (tầng 1)`)}${fld('Ô đích', `<code>${t.input.toLoc}</code> (tầng 3)`, 'err', P('TR05'))}${fld('Số lượng', qtyBase(t.input.qtyBase, t.input.sku))}</div><div class="side">${verdict(RULES.createTransfer(t.input), 'Muốn cất hàng lên cao thì chọn loại Chuyển ô nội bộ.')}</div></div>`
      : `<table><thead><tr><th>Đơn cần hàng</th><th>Hàng</th><th>Lấy từ ${P('TR04')}</th><th>Đưa xuống ${P('TR05')}</th><th class="n">Số lượng</th></tr></thead><tbody>${p.items.map(x => row(x, `<code>${x.toLoc}</code><br><small>Tầng 1</small>`)).join('')}</tbody></table>
      <h5 class="sub">Chưa đưa xuống được</h5><table><thead><tr><th>Đơn cần hàng</th><th>Hàng</th><th>Đang ở</th><th>Lý do</th><th class="n">Số lượng</th></tr></thead><tbody>${p.waiting.map(x => row(x, why[x.reason](x))).join('')}</tbody></table>`);
  },
  'RT-01': st => {
    const bad = st === 'chan', r = bad ? RULES.createReturn(T('TC-9403').input) : null;
    return web('RT-01', 'Yêu cầu hàng trả', 'Khách trả, hàng gửi bị trả và trả nhà cung cấp', btn('Tạo phiếu trả', 'pri'), 'lan.pln',
      `<table><thead><tr><th>Mã phiếu ${P('RT01')}</th><th>Loại</th><th>Chủ hàng</th><th>Hàng</th><th class="n">SL</th><th>Trạng thái</th></tr></thead><tbody>${SEED.returns.map(r => `<tr><td><code>${r.code}</code></td><td>${RT_TYPE[r.type]}</td><td>${r.owner === 'OWN' ? 'Nội bộ' : nameOf(r.owner)}</td><td>${RULES.item(r.sku).name}</td><td class="n">${qtyBase(r.qtyBase, r.sku)}</td><td>${chip(RT_STATUS[r.status])}</td></tr>`).join('')}</tbody></table>${bad ? verdict(r, 'DSC-0001 đã trả theo xe nên không được tạo phiếu trả lần nữa.') : ''}`);
  },
  'RT-02': st => {
    const isErr = st === 'chan', t = T(isErr ? 'TC-9502' : 'TC-9501'), i = t.input, r = RULES.classifyReturn(i);
    return `<div class="phones">${phone('Phân loại hàng trả', `<div class="big"><small>${i.returnCode} · Khu cách ly</small><code>Q-01-1-01</code></div>${fld('Đạt (chờ duyệt nhập lại)', `${i.goodBase} hộp`, '', P('RT01'))}${fld('Hỏng (cách ly)', `${i.damagedBase} hộp · ${Array.isArray(i.photos) ? i.photos.length : i.photos} ảnh`, isErr ? 'err' : '', P('RT02'))}${verdict(r, isErr ? 'Cần chụp ảnh cho 12 hộp bị hỏng.' : 'Vẫn nằm ở khu cách ly tới khi Quản lý kho duyệt.')}`, btn(r.ok ? 'Gửi duyệt' : 'Chụp ảnh', 'pri full'), '15:10')}</div>`;
  },
  'RT-03': st => {
    if (st === 'luukho') {
      const base = T('TC-9613').input, d = defOf('rtStorageFrom'), now = RULES.returnStorage(base), all = Object.keys(d.options).map(mode => RULES.returnStorage({ ...base, mode })), rt = 'gạo thơm 5 kg';
      const merged = RULES.returnStorage(T('TC-9616').input), byFill = RULES.returnStorage(T('TC-9630').input), delayed = RULES.returnStorage(T('TC-9623').input), partial = RULES.returnStorage(T('TC-9637').input);
      return web('RT-03', 'Hàng nhập lại tính lưu kho từ ngày nào', `${nameOf(base.supplier)}, một pallet ${rt}, tính tới hết ${dmy(base.until)}`, btn('Xem bảng phí') + btn('Duyệt nhập lại', 'pri'), 'tri.mgr',
        `<div class="split"><div><div class="grid4">${fld('Nhập lần đầu', dmy(base.originalOn))}${fld('Nhận hàng trả', dmy(base.returnedOn))}${fld('Duyệt nhập lại', dmy(base.restockedOn))}${fld('Đơn giá', `${dong(now.rate)}/pallet/ngày`)}</div>
        <table class="set"><thead><tr><th>Hợp đồng chọn ${P('RT05')}</th><th class="n">Số ngày tính tiền</th><th class="n">Tiền tới ${dmy(base.until)}</th></tr></thead><tbody>${all.map(r => `<tr><td>${d.options[r.mode]}${r.mode === now.mode ? ` ${chip(['Đang dùng', 'g'])}` : ''}</td><td class="n">${r.days}</td><td class="n"><b>${dong(r.amount)}</b></td></tr>`).join('')}</tbody></table>
        <div class="grid4">${fld('Pallet mới 20 bao', `Fill ${partial.stay.fill}%`, '', P('RT05'))}${fld('Gộp PER_LPN', `${merged.fillBefore}% → ${merged.fillAfter}% · +${merged.addedPallets} pallet`)}${fld('Gộp BY_FILL', `${byFill.fillBefore}% → ${byFill.fillAfter}% · tính trên fill mới`)}${fld('Kho chậm sau hạn', `${dmy(delayed.stay.freeFrom)} → ${dmy(delayed.stay.freeTo)} · miễn ${delayed.waivedDays} ngày`)}</div>
        ${policyNote(base.supplier, 'STORE', ['rtStorageFrom', 'rtFreeDaysMode', 'rtDelayFeeMode', 'rtMergeMode', 'freeStorageDays', 'palletCountMode'])}</div>
        <div class="side"><h5>Lựa chọn có kiểm soát</h5>${note('b', 'Ngày miễn phí', 'RESET cấp lại theo mốc bắt đầu; KEEP_ORIGINAL đếm tiếp từ lần nhập đầu. ORIGINAL_DATE luôn giữ cả giá và mốc miễn ban đầu.')}${note('g', 'Chỉ gộp pallet đủ điều kiện', 'Cùng chủ và hợp đồng, Khả dụng, không cách ly, tương thích nhiệt độ/nhóm hàng và còn chỗ. NEW_ONLY luôn mở pallet mới.')}${note('o', 'BY_FILL không đồng nghĩa miễn phí', 'Không tạo pallet mới, nhưng buildBill cộng tổng fill đã cập nhật rồi làm tròn nên tiền có thể thay đổi.')}${note('b', 'Chỉ miễn chậm do kho', 'WAIVE_AFTER_DUE chỉ áp dụng khi tính từ ngày nhận trả và có delay_responsible=WAREHOUSE; chậm do khách vẫn tính.')}${note('g', 'Thuê diện tích hoặc trọn gói', 'Không tính thêm phí theo pallet. Hàng hỏng ở cách ly cũng chưa tính.')}</div></div>`);
    }
    const tc = { ok: 'TC-9602', chan: 'TC-9601', tranc: 'TC-9603', phi: 'TC-9611' }[st], t = T(tc), r = RULES.approveReturn(t.input), rt = SEED.returns.find(x => x.code === t.input.returnCode);
    return web('RT-03', 'Nhập lại & trả nhà cung cấp', `Xử lý phiếu ${t.input.returnCode}`, btn(r.ok ? 'Xác nhận' : 'Không thể xử lý', r.ok ? 'pri' : 'off'), 'tri.mgr',
      `<div class="split"><div>${fld('Phiếu', `<code>${t.input.returnCode}</code>`)}${fld('Quyết định', t.input.decision === 'RESTOCK' ? 'Nhập lại phần đạt' : 'Trả phần hỏng cho nhà cung cấp', '', P('RT03'))}${fld('Phân loại', chip([rt.qcStatus === 'DONE' ? 'Đã phân loại' : 'Chưa phân loại', rt.qcStatus === 'DONE' ? 'g' : 'o']))}${fld('Đạt / hỏng', `${rt.goodBase} / ${rt.damagedBase} ${RULES.item(rt.sku).base}`)}</div>
      <div class="side"><h5>${r.ok ? 'Kết quả duyệt' : 'Chưa duyệt được'}</h5>${verdict(r, st === 'chan' ? 'Phân loại xong mới duyệt được. Chỉ phần đạt được nhập lại.' : '')}${r.ok ? note('g', r.movement === 'RETURN_IN' ? 'Nhập lại kho' : 'Trả nhà cung cấp', `${r.qtyBase} ${RULES.item(rt.sku).base} ${RULES.item(rt.sku).name}, đã ghi vào sổ biến động.`) : ''}${st === 'phi' ? `${fld('Phí nhận và phân loại', `Đã thu ${dong(RULES.returnFee({ supplier: rt.owner, stage: 'ON_CLASSIFY' }).billable.amount)} lúc phân loại`, '', P('RT04'))}${policyNote(rt.owner, 'STORE', ['rtFeeMode'], t.input.on)}` : ''}</div></div>`);
  }
});
