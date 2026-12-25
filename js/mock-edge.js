// Mockup Báo cáo (RP-01..03), Trao đổi Excel (IG-01..03) và Cổng chủ hàng (PT-01..03).
const portalOwnerOf = user => SEED.portalAccounts.find(a => a.userId === user)?.owner;
const TPL_NAME = { PO_IMPORT: 'Nạp đơn mua hàng', ORDER_IMPORT: 'Nạp đơn xuất', SKU_IMPORT: 'Nạp mã hàng', GRN_EXPORT: 'File nhập kho', BILL_EXPORT: 'Bảng phí' };
const CONSENT_KIND = { OVER_RECEIPT: 'Hàng giao dư', SHORT_DATED: 'Hàng cận hạn', CC_ADJUST: 'Chênh lệch kiểm kê' };
const PORTAL_REQUEST = { PENDING_REVIEW: ['Chờ kho xem', 'o'], ACCEPTED: ['Kho đã nhận', 'g'], REJECTED: ['Kho từ chối', 'r'] };
// Khung của cổng chủ hàng: người ngoài không thấy menu nội bộ của kho
const portal = (id, owner, title, sub, act, body) => `<div class="web mock"><aside><div class="logo">${SYM('#DAB660')}<b>Nexora<i>WMS</i></b></div>${[['PT-01', 'Tồn của tôi'], ['PT-02', 'Chờ tôi trả lời'], ['PT-03', 'Phí hằng tháng']].map(([k, n]) => `<span class="${k === id ? 'on' : ''}">${n}</span>`).join('')}<footer><b>${nameOf(owner)}</b>Tài khoản chủ hàng</footer></aside>
  <section><header><div><h4>${title}</h4><p>${sub}</p></div><div class="act"><span class="sel">Kho HCM1</span>${act}</div></header>${body}</section></div>`;
Object.assign(MOCK, {
  'RP-01': st => {
    const bad = st === 'chan', r = RULES.expiryAlerts({ warnDays: 30, role: bad ? 'RECEIVER' : 'MANAGER' });
    return web('RP-01', 'Bảng điều hành & cảnh báo', `Lô sắp hết hạn trong 30 ngày tới ${P('RP01')}`, btn('Cấu hình ngưỡng'), 'tri.mgr',
      bad ? verdict(r, 'Nhân viên nhận hàng không xem báo cáo. Mở thẳng địa chỉ trang cũng bị chặn.') : `<div class="tabs" style="grid-template-columns:repeat(3,1fr)"><div><b>${r.count}</b>Lô sắp hết hạn</div><div><b>${SEED.outboundOrders.filter(o => !['SHIPPED', 'CANCELLED'].includes(o.status)).length}</b>Đơn xuất đang mở</div><div><b>${SEED.cycleCounts.filter(c => !['CLOSED', 'CANCELLED'].includes(c.status)).length}</b>Đợt kiểm chưa chốt sổ</div></div>
      <table><thead><tr><th>LPN</th><th>Chủ hàng</th><th>Hàng / Lô</th><th>Hạn dùng</th><th class="n">Còn lại</th><th class="n">Số tồn</th></tr></thead><tbody>${r.items.map(x => `<tr><td><code>${x.lpn}</code></td><td>${x.owner === 'OWN' ? 'Nội bộ' : nameOf(x.owner)}</td><td>${RULES.item(x.sku).name}<br><small>Lô ${x.lot}</small></td><td>${dmy(x.expiry)}</td><td class="n">${x.daysLeft < 0 ? chip([`Quá ${Math.abs(x.daysLeft)} ngày`, 'r']) : chip([`${x.daysLeft} ngày`, 'o'])}</td><td class="n">${qtyBase(x.onHand, x.sku)}</td></tr>`).join('')}</tbody></table>`);
  },
  'RP-02': () => {
    const owners = ['OWN', ...SEED.suppliers.map(s => s.code)].map(o => ({ o, ...RULES.stockSummary({ owner: o, role: 'CHIEF_ACC' }) })).filter(x => x.rows > 0);
    return web('RP-02', 'Tổng hợp tồn hiện tại', `Tồn thực tế, đang giữ, bị khóa và khả dụng của từng chủ hàng ${P('RP02')}`, btn('Xuất Excel', 'pri'), 'thu.acc',
      `<table><thead><tr><th>Chủ hàng</th><th>Mã hàng</th><th class="n">Thực tế</th><th class="n">Đang giữ</th><th class="n">Bị khóa</th><th class="n">Khả dụng</th></tr></thead><tbody>${owners.map(x => x.items.map((i, k) => `<tr><td>${k ? '' : `<b>${x.o === 'OWN' ? 'Hàng nội bộ' : nameOf(x.o)}</b>`}</td><td>${RULES.item(i.sku).name}</td><td class="n">${qtyBase(i.onHand, i.sku)}</td><td class="n">${num(i.allocated)}</td><td class="n">${num(i.blocked)}</td><td class="n"><b>${num(i.available)}</b></td></tr>`).join('')).join('')}</tbody></table><p class="cap">Mỗi mã hàng có tổng riêng theo đơn vị của nó. Hộp, hũ, bao, can và cái không cộng chung.</p>`);
  },
  'RP-03': () => {
    const r = RULES.countAccuracy({ role: 'MANAGER' });
    return web('RP-03', 'Độ chính xác kiểm kê', `Tính từ các đợt kiểm kê đã duyệt hoặc đã chốt ${P('RP03')}`, '', 'tri.mgr',
      `<div class="tabs" style="grid-template-columns:repeat(3,1fr)"><div><b>${String(r.accuracyPct).replace('.', ',')}%</b>Dòng khớp sổ</div><div><b>${r.matchedLines}/${r.totalLines}</b>Dòng khớp trên dòng đã kiểm</div><div><b>${r.unfinished}</b>Đợt chưa xong, chưa tính</div></div>
      <table><thead><tr><th>Đợt kiểm kê</th><th>Ngày lập</th><th class="n">Dòng đã kiểm</th><th class="n">Khớp sổ</th><th class="n">Lệch</th></tr></thead><tbody>${r.counts.map(c => `<tr><td><code>${c.code}</code></td><td>${dmy(c.on)}</td><td class="n">${c.lines}</td><td class="n">${c.matched}</td><td class="n">${c.lines - c.matched ? `<span class="bad">${c.lines - c.matched}</span>` : 0}</td></tr>`).join('')}</tbody></table>${note('b', 'Khi nào con số này đổi', 'Quản lý kho duyệt xong một đợt thì đợt đó được tính vào. Đợt đang đếm hoặc đang chờ duyệt chưa có kết quả cuối nên chưa tính.')}`);
  },
  'IG-01': st => {
    const bad = st === 'chan', r = bad ? RULES.excelTemplate(T('TC-9808').input) : null;
    return web('IG-01', 'Mẫu file Excel', `Ba mẫu để nạp dữ liệu vào, hai mẫu để xuất ra ${P('IG01')}`, '', 'lan.pln',
      `<table><thead><tr><th>Mẫu</th><th>Chiều</th><th>Các cột</th><th>Ghi chú</th></tr></thead><tbody>${[['PO_IMPORT', 'Nạp đơn mua hàng (PO)', 'Nhập vào', 'Đơn giá được để trống, hệ thống lấy giá trong hợp đồng'], ['ORDER_IMPORT', 'Nạp đơn xuất', 'Nhập vào', 'Dùng ở màn hình Đơn xuất (OU-01)'], ['SKU_IMPORT', 'Nạp danh mục mã hàng', 'Nhập vào', 'Hệ số quy đổi là số nguyên, từ 1 trở lên'], ['GRN_EXPORT', 'File nhập kho cho kế toán', 'Xuất ra', 'Sinh khi chốt phiếu ở IN-09'], ['BILL_EXPORT', 'Bảng phí đối soát hàng gửi', 'Xuất ra', 'Sinh khi chốt kỳ ở BI-05']].map(([c, n, d, g]) => `<tr><td><b>${n}</b><br><small><code>${c}</code></small></td><td>${chip([d, d === 'Nhập vào' ? 'b' : 'g'])}</td><td><small>${RULES.excelTemplate({ tpl: c, role: 'PLANNER' }).columns.map(k => EXCEL_COLUMN[k] || SEED.policyDefs.find(d => d.key === 'excelColumns').options[k] || k).join(', ')}</small></td><td>${g}</td></tr>`).join('')}</tbody></table>${bad ? verdict(r) : ''}`);
  },
  'IG-02': st => {
    const err = st === 'loi', r = err ? RULES.downloadExcelLog(T('TC-9802').input) : null;
    return web('IG-02', 'Lịch sử nạp & lỗi', `Các file Excel đã nạp và đã xuất ${P('IG02')}`, btn('Nạp file mới', 'pri'), 'lan.pln',
      `<table><thead><tr><th>Mã</th><th>File</th><th>Mẫu</th><th>Kết quả</th><th>Người làm</th><th>Trạng thái</th></tr></thead><tbody>${SEED.excelLogs.map(x => `<tr class="${err && x.code === 'IMP-2701-02' ? 'err' : ''}"><td><code>${x.code}</code></td><td><code>${x.file}</code></td><td>${TPL_NAME[x.tpl]}</td><td>${x.status === 'FAILED' ? `0/${x.rows} dòng đã ghi<br><small>${x.validRows} dòng hợp lệ, ${x.errRows} dòng lỗi cần sửa</small>` : `${x.postedRows}/${x.rows} dòng`}${x.error ? `<br><small class="bad">${x.error}</small>` : ''}</td><td>${userName(x.by)}</td><td>${chip([x.status === 'DONE' ? 'Thành công' : 'Lỗi', x.status === 'DONE' ? 'g' : 'r'])}</td></tr>`).join('')}</tbody></table>${err ? verdict(r) : ''}`);
  },
  'IG-03': () => {
    const r = RULES.listExcelExports({ role: 'ACCOUNTANT' });
    return web('IG-03', 'File đã xuất', 'Bạn chỉ thấy file của chứng từ mình được xem', '', 'mai.acc',
      `<table><thead><tr><th>Mã</th><th>File</th><th>Mẫu</th><th>Số dòng</th><th>Ngày xuất</th></tr></thead><tbody>${r.items.map(x => `<tr><td><code>${x.code}</code></td><td><code>${x.file}</code></td><td>${TPL_NAME[x.tpl]}</td><td>${x.rows}</td><td>${dmy(x.on)}</td></tr>`).join('')}</tbody></table>`);
  },
  'PT-01': st => {
    const bad = st === 'chan', expired = st === 'hethd', t = T(bad ? 'TC-9902' : expired ? 'TC-9917' : 'TC-9901'), r = RULES.portalStock(t.input), o = portalOwnerOf(t.input.portalUser), sent = expired ? RULES.portalRequest(t.input) : null;
    return portal('PT-01', o, 'Tồn của tôi & yêu cầu', `Hàng đang gửi ở kho HCM1 ${P('PT01')}`, expired ? btn('Yêu cầu nhập thêm', 'off') + btn('Yêu cầu xuất hàng cũ', 'pri') : btn('Gửi yêu cầu nhập/xuất', 'pri'),
      `<div class="split"><div>${r.ok ? `<div class="tabs" style="grid-template-columns:repeat(2,1fr)"><div><b>${r.lpns}</b>Pallet và thùng lẻ đang gửi</div>${r.items.map(i => `<div><b>${num(i.onHand)}</b>${i.base} ${RULES.item(i.sku).name}, ${num(i.available)} xuất được</div>`).join('')}</div>
      <h5 class="sub">Yêu cầu đã gửi</h5><table><thead><tr><th>Mã</th><th>Loại</th><th>Hàng</th><th>Ngày gửi</th><th>Trạng thái</th></tr></thead><tbody>${SEED.portalRequests.filter(x => x.owner === o).map(x => `<tr><td><code>${x.code}</code></td><td>${x.type === 'OUTBOUND' ? 'Xuất hàng' : 'Nhập hàng'}</td><td>${x.lines.map(l => `${qtyBase(l.qtyBase, l.sku)} ${RULES.item(l.sku).name}`).join('<br>')}</td><td>${dmy(x.createdOn)}</td><td>${chip(PORTAL_REQUEST[x.status])}</td></tr>`).join('')}</tbody></table>${expired ? note('o', 'Hợp đồng HD-2025-040 đã hết hạn', 'Không nhận thêm hàng. Yêu cầu xuất 360 can vẫn gửi được và đang chờ kho xem; tồn chưa thay đổi.') + verdict(sent) : ''}` : verdict(r, 'Minh Phát thử mở tồn của Thiết bị Đông Sơn. Cổng không hiện số liệu nào.')}</div>
      <div class="side"><h5>Được làm gì trên cổng</h5>${policyNote(o, 'STORE', ['ptSelfServiceMode'])}</div></div>`);
  },
  'PT-02': st => {
    const bad = st === 'chan', t = T(bad ? 'TC-9904' : 'TC-9903'), r = RULES.portalConsent(t.input), o = portalOwnerOf(t.input.portalUser);
    const state = c => c.status !== 'WAITING' ? ['Đã đồng ý', 'g'] : SEED.today > c.dueOn ? ['Quá hạn', 'r'] : ['Chờ trả lời', 'o'];
    return portal('PT-02', o, 'Trả lời yêu cầu của kho', `Việc kho đang chờ bạn trả lời ${P('PT02')}`, '',
      `<table><thead><tr><th>Mã</th><th>Việc cần trả lời</th><th>Chứng từ</th><th class="n">Số lượng</th><th>Trả lời trước hết</th><th>Trạng thái</th></tr></thead><tbody>${SEED.portalConsents.filter(c => c.owner === o).map(c => `<tr class="${c.code === t.input.code ? (r.ok ? 'cur' : 'err') : ''}"><td><code>${c.code}</code></td><td><b>${CONSENT_KIND[c.type]}</b><br><small>${c.note}${c.compensation ? `, bồi thường ${dong(c.compensation)}` : ''}</small></td><td><code>${c.refDoc}</code></td><td class="n">${qtyBase(Math.abs(c.qtyBase), c.sku)}</td><td>${dmy(c.dueOn)}</td><td>${chip(state(c))}</td></tr>`).join('')}</tbody></table>
      <h5 class="sub">Trả lời yêu cầu ${t.input.code}</h5>${bad ? fld('Lý do từ chối', '', 'err') : ''}<p>${btn('Từ chối', bad ? 'pri' : '')} ${btn('Đồng ý', bad ? '' : 'pri')}</p>${verdict(r, bad ? 'Kho cần biết lý do để xử lý tiếp.' : 'Kho nhận được câu trả lời ngay và nhận 4 bao này vào kho.')}`);
  },
  'PT-03': st => {
    const bad = st === 'chan', t = T(bad ? 'TC-9905' : 'TC-9906'), r = RULES.portalBill(t.input), o = portalOwnerOf(t.input.portalUser);
    return portal('PT-03', o, 'Phí hằng tháng của tôi', r.ok ? `Bảng phí ${r.billCode}, từ ${dmy(r.from)} đến ${dmy(r.to)} ${P('PT03')}` : `Bảng phí ${t.input.billCode} ${P('PT03')}`, r.ok ? chip(['Chờ bạn xác nhận', 'o']) : '',
      r.ok ? feeTable(r.lines) + note('b', 'Số nào chưa đúng thì báo theo từng dòng', 'Ghi số lượng bạn tính được và lý do. Kho xem lại rồi trả lời.')
        : verdict(r, 'Bảng phí này của Thiết bị Đông Sơn. Minh Phát chỉ mở được bảng phí của mình.'));
  }
});
