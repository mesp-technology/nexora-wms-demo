// Mockup module Kiểm kê & điều chỉnh (CC-01 đến CC-04), dùng chung khối giao diện của mock-inbound.js.
const ccChip = s => chip(CC_STATUS[s]);
const ccLineChip = s => chip(CC_LINE_STATE[s]);
const ccOwnerName = o => o === 'OWN' ? 'Hàng nội bộ' : nameOf(o);
const ccUserName = id => id ? (SEED.users.find(u => u.id === id)?.name || id) : '–';
const ccDiffCell = (book, counted, sku) => {
  if (counted == null) return '–';
  const d = counted - book;
  if (d === 0) return chip(['Khớp', 'g']);
  return `<span class="bad">${d > 0 ? '+' : ''}${num(d)} ${RULES.item(sku).base}</span>`;
};

Object.assign(MOCK, {
  'CC-01': st => {
    if (st === 'rong') {
      return web('CC-01', 'Kế hoạch kiểm kê', 'Chưa có đợt kiểm kê nào trong tuần này', btn('Tạo đợt kiểm kê', 'pri'), 'tri.mgr',
        `<div class="empty"><b>Chưa có đợt kiểm kê</b><p>Tạo đợt theo dãy, ô cụ thể, mã hàng hoặc chủ hàng để kiểm xoay vòng mà không phải dừng toàn kho ${P('CC01')}.</p>${btn('Tạo đợt kiểm kê', 'pri')}</div>`);
    }
    if (st === 'tao' || st === 'chan') {
      const t = T(st === 'tao' ? 'TC-7102' : 'TC-7103'), i = t.input, r = RULES.createCount(i);
      return web('CC-01', 'Tạo đợt kiểm kê', 'Chọn phạm vi, có khóa ô và ẩn số sổ hay không', btn('Lưu đợt', r.ok ? 'pri' : 'off'), i.role === 'PLANNER' ? 'lan.pln' : 'tri.mgr',
        `<div class="split"><div><h5 class="sub" style="margin-top:0">Phạm vi kiểm kê ${P('CC01')}</h5>
        <div class="seg3 four">${Object.entries(CC_SCOPE).map(([k, v]) => `<div class="radio ${k === i.scope ? 'on' : ''}">${v}</div>`).join('')}</div>
        <div class="grid4 gap">${fld('Đối tượng', `<code>${i.target}</code>`, r.ok ? '' : 'err')}${fld('Khóa ô khi đếm', 'Có (theo kho)', '', P('CC02'))}${fld('Số trên sổ', 'Ẩn với người đếm')}${fld('Ngày lập', dmy(SEED.today))}</div>
        ${r.ok ? `<h5 class="sub">Ô sẽ đưa vào đợt (${r.locations.length})</h5><table><thead><tr><th>Mã ô</th><th>Trạng thái</th><th>Ghi chú</th></tr></thead><tbody>${r.locations.map(l => `<tr><td><code>${l}</code></td><td>${chip(['Sẵn sàng khóa', 'b'])}</td><td>Thuộc ${ccOwnerName(i.target)}</td></tr>`).join('')}</tbody></table>`
        : `<h5 class="sub">Ô xung đột</h5>${verdict(r, `Ô ${r.locations.map(x => `<code>${x}</code>`).join(', ')} đang nằm trong đợt <code>KK-2701-01</code> chưa chốt.`)}`}</div>
        <div class="side"><h5>Mặc định của kho ${P('CC02')}</h5>${note('b', 'Đang ẩn số sổ', 'Người đếm chỉ thấy số tồn trên sổ sau khi bấm xác nhận.')}${note('o', 'Khóa ô đang bật', 'Ô trong đợt tạm dừng nhập và xuất cho tới khi chốt.')}<p class="cap">Đổi mặc định tại <a href="#ad-01">Cài đặt kho (AD-01)</a>.</p></div></div>`);
    }
    const rows = SEED.cycleCounts, cnt = s => rows.filter(c => c.status === s).length;
    return web('CC-01', 'Kế hoạch kiểm kê', 'Theo dõi các đợt kiểm xoay vòng theo ô, mã hàng và chủ hàng', btn('Tạo đợt kiểm kê', 'pri'), 'tri.mgr',
      `<div class="tabs" style="grid-template-columns:repeat(5,1fr)">${['PLANNED', 'COUNTING', 'REVIEWING', 'APPROVED', 'CLOSED'].map(s => `<div><b>${cnt(s)}</b>${CC_STATUS[s][0]}</div>`).join('')}</div>
      <table><thead><tr><th>Mã đợt ${P('CC01')}</th><th>Phạm vi</th><th>Số ô / dòng</th><th>Chế độ ${P('CC02')}</th><th>Trạng thái</th><th>Người lập</th></tr></thead><tbody>${rows.map(c => `<tr><td><code>${c.code}</code></td><td>${CC_SCOPE[c.scope]}<br><small>${c.scope === 'OWNER' ? ccOwnerName(c.target) : c.target}</small></td><td>${c.locations.length} ô · ${c.lines.length} dòng</td><td>${c.blind ? chip(['Ẩn số sổ', 'b']) : chip(['Hiện số sổ', 'n'])} ${c.freeze ? chip(['Khóa ô', 'o']) : ''}</td><td>${ccChip(c.status)}</td><td>${ccUserName(c.createdBy)}<br><small>${dmy(c.createdOn)}</small></td></tr>`).join('')}</tbody></table>`);
  },
  'CC-02': st => {
    if (st === 'lpnla') {
      const t = T('TC-7208'), i = t.input, r = RULES.countScan(i);
      return `<div class="phones">${phone('Đếm kiểm kê', `<div class="big"><small>KK-2701-01 · Lần 1</small><code>${i.location}</code></div>${fld('LPN quét được', `<code>${i.lpn}</code>`, 'err', P('CC04'))}${fld('Hàng / Lô', `${i.sku} · ${i.lot}`)}${fld('Số lượng đếm', `${i.qty} ${i.uom}`)}${verdict(r, 'LPN này không có trên sổ tại ô A-01-1-01. Không tự cộng tồn.')}`, btn('Gửi Quản lý kho', 'pri full'), '10:15')}</div>`;
    }
    if (st === 'loi') {
      const t = T('TC-7206'), t2 = T('TC-7207'), r = RULES.countScan(t.input), r2 = RULES.countScan(t2.input);
      return `<div class="phones">${phone('Thiếu ảnh hỏng', `<div class="big"><small>KK-2701-01 · Lần 1</small><code>${t.input.location}</code></div>${fld('LPN / Hàng', `${t.input.lpn}<br>${t.input.sku}`)}${fld('Số đếm', `${t.input.qty} ${t.input.uom}`)}${fld('Hỏng lúc đếm', `${t.input.damagedQty} ${t.input.uom} · 0 ảnh`, 'err', P('CC03'))}${verdict(r, 'Chụp ít nhất 1 ảnh hàng hỏng trước khi gửi.')}`, btn('Chụp ảnh', 'pri full'), '10:20')}
        ${phone('Sai số serial', `<div class="big"><small>KK-2701-01 · Lần 1</small><code>${t2.input.location}</code></div>${fld('LPN / Hàng', `${t2.input.lpn}<br>${t2.input.sku}`)}${fld('Số lượng đếm', `${t2.input.qty} cái`)}${fld('Serial đã quét', `${t2.input.serials.length} mã`, 'err', P('CC03'))}${verdict(r2, `Cần quét đủ ${r2.expected} mã serial.`)}`, btn('Quét tiếp serial', 'pri full'), '10:22')}</div>`;
    }
    if (st === 'demlai') {
      const t = T('TC-7203'), tSame = T('TC-7204'), tOk = T('TC-7205'), r1 = RULES.countScan(t.input), rBad = RULES.countScan(tSame.input), rOk = RULES.countScan(tOk.input);
      return `<div class="phones">${phone('Lần 1: lệch lớn', `<div class="big"><small>KK-2701-01 · Lần 1 · Thu Hà</small><code>${t.input.location}</code></div>${fld('LPN / SKU', `${t.input.lpn} · ${t.input.sku}`)}${fld('Thực đếm', `${t.input.qty} cái (${t.input.serials.length} serial)`, '', P('CC03'))}${fld('Số tồn sổ', 'Đang ẩn', '', P('CC02'))}${verdict(r1, 'Vượt ngưỡng 2%. Chuyển sang hàng chờ đếm lại.')}`, btn('Chờ người khác đếm', 'off full'), '10:08')}
        ${phone('Lần 2: cùng người', `<div class="big"><small>KK-2701-01 · Lần 2 · Thu Hà</small><code>${tSame.input.location}</code></div>${verdict(rBad, 'Lần 1 do Thu Hà đếm. Giao việc cho nhân viên khác.')}${note('g', 'Đổi sang Quốc Việt (lần 2)', LABELS[rOk.code] + ` (lệch ${rOk.diffBase} cái).`)}`, btn('Xác nhận lần 2', 'pri full'), '10:34')}</div>`;
    }
    const isMatch = st === 'demmu', t = T(isMatch ? 'TC-7201' : 'TC-7202'), i = t.input, r = RULES.countScan(i);
    return `<div class="phones">${phone('Đếm kiểm kê', `<div class="big"><small>KK-2701-01 · Lần 1 · ${ccUserName(i.user)}</small><code>${i.location}</code></div>${note('b', `Số sổ đang ẩn ${P('CC02')}`, 'Đếm xong và xác nhận thì mới biết lệch hay khớp.')}${fld('LPN', `<code>${i.lpn}</code>`)}${fld('Hàng / Lô', `${RULES.item(i.sku).name}<br>${i.lot} · hạn ${dmy(i.expiry)}`)}${fld('Số lượng thực đếm', `${i.qty} ${i.uom} (${num(r.countedBase)} ${RULES.item(i.sku).base})`, '', P('CC03'))}${verdict(r, isMatch ? 'Không phát sinh lệch.' : `Lệch ${r.diffBase} ${RULES.item(i.sku).base} (${String(r.diffPct).replace('.', ',')}%, dưới ngưỡng 2%). Chuyển chờ duyệt.`)}`, btn(isMatch ? 'Sang ô tiếp theo' : 'Gửi duyệt lệch', 'pri full'), '09:52')}</div>`;
  },
  'CC-03': st => {
    const isPrior = st === 'saiphi', cc = SEED.cycleCounts.find(c => c.code === (isPrior ? 'KK-2701-05' : 'KK-2701-02'));
    const t = T({ ok: 'TC-7303', duyetgui: 'TC-7301', saiphi: 'TC-7310', chogui: 'TC-7302', chan: 'TC-7305' }[st]), i = t.input, r = RULES.decideCountLine(i);
    const activeLineId = i.lineId;
    const rows = cc.lines.map(l => {
      const it = RULES.item(l.sku), val = RULES.unitValueOf({ owner: l.owner, sku: l.sku }), diff = (l.count2 ?? l.count1) - l.bookBase;
      return `<tr class="${l.id === activeLineId ? (r.ok ? 'cur' : 'err') : ''}"><td style="white-space:nowrap"><code>${l.location}</code><br><small><code>${l.lpn}</code></small></td><td><b>${it.name.replace(/ 1 L$/, '&nbsp;1&nbsp;L')}</b><br><small>${ccOwnerName(l.owner)}</small></td><td class="n">${num(l.bookBase)}</td><td class="n" style="white-space:nowrap">${num(l.count1)}<br><small>${ccUserName(l.count1By)}</small></td><td class="n" style="white-space:nowrap">${l.count2 != null ? `${num(l.count2)}<br><small>${ccUserName(l.count2By)}</small>` : '–'}</td><td class="n" style="white-space:nowrap">${ccDiffCell(l.bookBase, l.count2 ?? l.count1, l.sku)}<br><small>${dong(Math.abs(diff) * val)}</small></td><td style="white-space:nowrap">${ccLineChip(l.state)}</td></tr>`;
    }).join('');
    const line = cc.lines.find(l => l.id === activeLineId), isStore = line.owner !== 'OWN';
    const side = r.ok
      ? `<h5>Kết quả duyệt</h5>${fld('Nguyên nhân', CC_REASON[i.reason] || '–', '', P('CC09'))}${fld('Ghi vào sổ', `${r.adjustType === 'ADJUST_IN' ? 'Tăng' : 'Giảm'} ${num(Math.abs(r.diffBase))} ${RULES.item(line.sku).base}`)}${isStore ? `${fld('Chủ hàng đồng ý', `<code>${i.consentFile}</code>`, '', P('CC08'))}${r.priorFeeAdj ? `${fld('Bảng phí gốc (giữ nguyên)', `<code>${r.priorFeeAdj.billCode}</code>`, '', P('CC12'))}${note('o', `Hoàn phí ${dong(Math.abs(r.priorFeeAdj.amount))}`, `${r.priorFeeAdj.deltaPallets} pallet × ${r.priorFeeAdj.billableDays} ngày tính tiền × ${dong(r.priorFeeAdj.rate)}. Ghi vào bảng phí kỳ ${dmy(r.priorFeeAdj.targetPeriod.from)}–${dmy(r.priorFeeAdj.targetPeriod.to)}.`)}` : r.compensation ? note('o', `Bồi thường ${dong(r.compensation)}`, `Hợp đồng ${r.compContract} (chuyển sang Tính phí).`) : ''}` : note('b', 'Hàng của công ty', r.diffBase > 0 ? 'Tăng tồn kiểm kê.' : `Ghi hao hụt ${dong(r.companyWriteOff)}.`)}${btn('Xác nhận duyệt', 'pri full')}`
      : `<h5>Chưa duyệt được</h5>${fld('Người thao tác', `${ccUserName(i.user)}${i.managerPresent ? ', Quản lý kho đang có mặt' : ''}`, 'err', P('CC06'))}${verdict(r, r.code === 'CC_OWNER_CONSENT_REQUIRED' ? `Chờ ${nameOf(r.owner)} phản hồi tối đa ${r.waitDays} ngày làm việc.` : r.code === 'MANAGER_PRIORITY' ? 'Minh Trí đang có mặt nên Phó không được duyệt thay.' : '')}${btn(r.code === 'CC_OWNER_CONSENT_REQUIRED' ? 'Nhắc chủ hàng' : 'Chờ xử lý', 'off full')}`;
    return web('CC-03', `Duyệt chênh lệch · ${cc.code}`, 'So số sổ với hai lần đếm, rồi quyết định từng dòng', ccChip(cc.status), i.user,
      `<div class="split"><div><table><thead><tr><th>Ô / LPN</th><th>Hàng / Chủ hàng</th><th class="n">Số sổ</th><th class="n">Lần 1</th><th class="n">Lần 2 ${P('CC05')}</th><th class="n">Chênh lệch</th><th>Trạng thái</th></tr></thead><tbody>${rows}</tbody></table>
      ${isStore ? policyNote(line.owner, 'STORE', isPrior ? ['ccPriorFeeMode', 'ccOwnerConsentMode', 'ccOwnerConsentDays'] : ['ccOwnerConsentMode', 'ccOwnerConsentDays', 'ccSecondApprovalAmount']) : note('b', `Quy tắc tách việc ${P('CC06')}`, 'Người đã đếm lần 1 hoặc lần 2 đều không được duyệt dòng đó. Lệch vượt 5.000.000 đ cần người duyệt thứ hai.')}</div>
      <div class="side">${side}</div></div>`);
  },
  'CC-04': st => {
    const map = { sansang: ['KK-2701-03', 'TC-7401'], boithuong: ['KK-2701-02', 'TC-7405'], saiphi: ['KK-2701-05', 'TC-7406'], chan: ['KK-2701-02', 'TC-7402'], dachot: ['KK-2701-04', 'TC-7403'] };
    const [code, tc] = map[st], cc = SEED.cycleCounts.find(c => c.code === code), t = T(tc), r = RULES.closeAdjustment(t.input);
    const rows = cc.lines.map(l => {
      const qty = l.count2 ?? l.count1, diff = qty - l.bookBase, val = Math.abs(diff) * RULES.unitValueOf({ owner: l.owner, sku: l.sku });
      return `<tr><td style="white-space:nowrap"><code>${l.location}</code><br><small><code>${l.lpn}</code></small></td><td><b>${RULES.item(l.sku).name.replace(/ 1 L$/, '&nbsp;1&nbsp;L')}</b><br><small>${ccOwnerName(l.owner)}</small></td><td class="n" style="white-space:nowrap">${num(l.bookBase)} → ${num(qty)}</td><td style="white-space:nowrap">${diff === 0 ? chip(['Không đổi', 'n']) : `${diff < 0 ? 'Giảm' : 'Tăng'} ${num(Math.abs(diff))} ${RULES.item(l.sku).base}`}</td><td class="n" style="white-space:nowrap">${dong(val)}</td><td style="white-space:nowrap">${ccLineChip(['boithuong', 'saiphi'].includes(st) ? 'APPROVED' : l.state)}</td></tr>`;
    }).join('');
    return web('CC-04', `Phiếu điều chỉnh · ${cc.code}`, cc.adjustment ? `Mã phiếu ${cc.adjustment} (đã khóa)` : 'Ghi phần tăng giảm vào sổ và mở khóa ô', ccChip(['boithuong', 'saiphi'].includes(st) ? 'APPROVED' : cc.status) + btn('Chốt phiếu điều chỉnh', r.ok ? 'pri' : 'off'), 'tri.mgr',
      `<div class="split"><div><h5 class="sub" style="margin-top:0">Sẽ ghi vào sổ biến động ${P('CC10')}</h5>
      <table><thead><tr><th>Ô / LPN</th><th>Hàng / Chủ hàng</th><th class="n">Trước → Sau</th><th>Tăng hay giảm</th><th class="n">Giá trị</th><th>Duyệt</th></tr></thead><tbody>${rows}</tbody></table>
      ${st === 'saiphi' ? note('o', `Điều chỉnh phí lưu kho kỳ trước ${P('CC12')}`, 'Tháng 11 sổ ghi thừa một pallet. Số dư 20 bao theo sổ sang pallet này nên giờ mới lộ ra. Bảng phí BP-2611-001 đã chốt nên giữ nguyên; kho hoàn 48.000 đ (1 pallet × 8 ngày × 6.000 đ) vào bảng phí tháng 01/2027. Không có hàng nào bị hỏng hay mất nên không lập phiếu bồi thường.') : st === 'boithuong' ? note('o', `Có yêu cầu bồi thường ${P('CC11')}`, 'Kho làm thiếu hàng gửi của Thực phẩm Minh Phát. Chốt xong, tiền đền chuyển sang module Tính phí để trả riêng hoặc trừ vào phí, tùy hợp đồng.') : note('b', 'Chốt rồi thì không sửa', 'Phát hiện sai sau khi chốt thì lập phiếu điều chỉnh mới. Phiếu cũ giữ nguyên để tra lại.')}</div>
      <div class="side"><h5>${r.ok ? 'Sẵn sàng chốt' : st === 'dachot' ? 'Đã chốt và khóa' : 'Chưa chốt được'}</h5>${r.ok ? `${fld('Số dòng ghi vào sổ', r.movements)}${fld('Mở khóa ô', r.releasedLocations.length ? r.releasedLocations.map(x => `<code>${x}</code>`).join(', ') : 'Không có ô khóa')}${fld('Chủ hàng bồi thường', r.compRequired.length ? r.compRequired.map(nameOf).join(', ') : 'Không có')}${r.priorFeeOwners ? fld('Hoàn/truy thu phí kỳ trước', r.priorFeeOwners.map(nameOf).join(', ')) : ''}${verdict(r)}` : verdict(r, st === 'chan' ? 'Phải duyệt xong toàn bộ dòng ở CC-03 trước.' : 'Mọi điều chỉnh sau này phải tạo phiếu mới.')}</div></div>`);
  }
});
