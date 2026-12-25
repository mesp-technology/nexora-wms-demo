// Mockup Dữ liệu gốc (MD-01..03) và Sơ đồ kho (LO-01..03).
const ZONE_LABEL = { STORAGE: 'Lưu trữ', QUARANTINE: 'Cách ly', RECEIVING: 'Khu nhận' };
Object.assign(MOCK, {
  'MD-01': st => {
    const blocked = st === 'chan', r = blocked ? RULES.saveSku(T('TC-8102').input) : null;
    return web('MD-01', 'SKU & đơn vị quy đổi', `${SEED.items.length} mã hàng đang hoạt động`, btn('Nạp từ Excel') + btn('Thêm SKU', 'pri'), 'quan.adm',
      `<table class="set"><thead><tr><th>SKU ${P('MD01')}</th><th>Tên hàng</th><th>Đơn vị quy đổi</th><th>Theo dõi</th><th>Nhóm hàng</th><th>Bảo quản</th><th class="n">Kg / gốc</th></tr></thead><tbody>${SEED.items.map(i => `<tr class="${blocked && i.sku === 'MILK-1L' ? 'err' : ''}"><td><code>${i.sku}</code></td><td><b>${i.name}</b></td><td>${Object.entries(i.uoms).map(([u, f]) => `${u} = ${num(f)}`).join(', ')}</td><td>${[i.lot && 'Lô', i.expiry && 'Hạn', i.serial && 'Serial'].filter(Boolean).join(', ')}</td><td>${SEED.itemGroups.find(g => g.code === i.group)?.name}</td><td>${i.temp === 'COOL' ? chip(['2–8°C', 'b']) : chip(['Thường', 'n'])}</td><td class="n">${num(i.kgBase)}</td></tr>`).join('')}</tbody></table>
      ${blocked ? verdict(r, 'MILK-1L đang có tồn trong kho nên không đổi được cách theo dõi lô, hạn dùng hoặc serial.') : note('b', 'Một nguồn dữ liệu duy nhất', 'Nhập, Tồn, Xuất, Kiểm kê và Hợp đồng đều đọc SKU và hệ số quy đổi từ đây.')}`);
  },
  'MD-02': st => {
    const blocked = st === 'chan', r = blocked ? RULES.savePartner(T('TC-8202').input) : null;
    return web('MD-02', 'Đối tác & chủ hàng', `${SEED.suppliers.length} đối tác dùng chung mã NCC`, btn('Thêm đối tác', 'pri'), 'quan.adm',
      `<table><thead><tr><th>Mã ${P('MD02')}</th><th>Tên đối tác</th><th>Hợp đồng đang chạy</th><th>Hợp đồng đã hết hoặc chưa tới ngày</th><th>Quan hệ</th><th>Trạng thái</th></tr></thead><tbody>${SEED.suppliers.map(s => {
        const all = SEED.contracts.filter(c => c.supplier === s.code && c.status === 'SIGNED'), cs = all.filter(c => c.from <= SEED.today && SEED.today <= c.to), rest = all.filter(c => !cs.includes(c));
        const kinds = [...new Set(cs.map(c => CONTRACT_KIND[c.kind][0]))].join(', ') || 'Không có hợp đồng đang chạy', stock = SEED.inventory.some(r => r.owner === s.code);
        return `<tr class="${blocked && s.code === 'NCC-001' ? 'err' : ''}"><td><code>${s.code}</code></td><td><b>${s.name}</b></td><td>${cs.map(c => `<code>${c.contract}</code>`).join('<br>') || '–'}</td><td>${rest.map(c => `<code>${c.contract}</code><br><small>${c.to < SEED.today ? `Hết hạn ${dmy(c.to)}${stock && c.kind === 'STORE' ? ', còn hàng chờ xuất' : ''}` : `Bắt đầu ${dmy(c.from)}`}</small>`).join('<br>') || '–'}</td><td>${kinds}</td><td>${chip(['Hoạt động', 'g'])}</td></tr>`;
      }).join('')}</tbody></table>${blocked ? verdict(r, 'Thực phẩm Minh Phát vẫn còn pallet trong kho HCM1.') : ''}`);
  },
  'MD-03': st => {
    const isErr = st === 'loi', t = T(isErr ? 'TC-8302' : 'TC-8301'), r = RULES.importSkuRows(t.input);
    return web('MD-03', 'Nhập dữ liệu gốc từ Excel', 'SKU-bo-sung.xlsx', btn('Chọn file') + btn('Nạp SKU', r.ok ? 'pri' : 'off'), 'quan.adm',
      `<table><thead><tr><th>Dòng ${P('MD03')}</th><th>Mã hàng</th><th>Tên</th><th>Hệ số thùng</th><th class="n">Kg / gốc</th><th>Kiểm tra</th></tr></thead><tbody>${t.input.rows.map((x, k) => {
        const bad = (r.errors || []).find(e => e.row === k + 2);
        return `<tr class="${bad ? 'err' : ''}"><td>${k + 2}</td><td><code>${x.sku}</code></td><td>${x.name}</td><td>${x.factor}</td><td class="n">${num(x.kgBase)}</td><td>${bad ? `<span class="bad">${LABELS[bad.code]}</span>` : chip(['Hợp lệ', 'g'])}</td></tr>`;
      }).join('')}</tbody></table>${r.ok ? note('g', `Sẵn sàng nạp ${r.count} SKU`, 'Không phát hiện dòng trùng hoặc sai hệ số.') : verdict(r, 'Sửa đúng dòng lỗi trong file Excel rồi chọn lại.')}`);
  },
  'LO-01': st => web('LO-01', 'Sơ đồ khu & ô', `Kho ${SEED.warehouse.code}: ${SEED.locations.length} ô lưu trữ và cách ly`, btn('In nhãn vị trí') + btn('Cấu hình ô', 'pri'), 'tri.mgr',
    `<table><thead><tr><th>Mã ô ${P('LO01')}</th><th>Khu</th><th>Nhiệt độ</th><th class="n">Tải trọng</th><th>Dành cho</th><th>Đang chứa</th></tr></thead><tbody>${(([, part]) => part ? SEED.locations.slice((part - 1) * 12, part * 12) : SEED.locations)(String(st).split('@')).map(l => `<tr><td><code>${l.code}</code></td><td>${ZONE_LABEL[l.zone]}</td><td>${l.temp === 'COOL' ? chip(['2–8°C', 'b']) : chip(['Thường', 'n'])}</td><td class="n">${num(l.maxKg)} kg</td><td>${l.dedicatedTo ? nameOf(l.dedicatedTo) : l.pickFace ? 'Ô lấy hàng, chờ bổ sung' : 'Dùng chung'}</td><td>${l.lpn ? `<code>${l.lpn}</code>` : chip(['Trống', 'g'])}</td></tr>`).join('')}</tbody></table>`),
  'LO-02': st => {
    const isErr = st === 'chan', t = T(isErr ? 'TC-8402' : 'TC-8401'), i = t.input, r = RULES.saveLocation(i);
    return web('LO-02', 'Cấu hình ô & cửa nhận/xuất', `Thiết lập nhiệt độ, tải trọng và khu riêng ${P('LO02')}`, btn('Lưu cấu hình', r.ok ? 'pri' : 'off'), 'tri.mgr',
      `<div class="split"><div><div class="grid4">${fld('Mã ô', `<code>${i.code}</code>`, '', P('LO01'))}${fld('Khu', ZONE_LABEL[i.zone])}${fld('Nhiệt độ', i.temp === 'COOL' ? '2–8°C' : 'Thường', isErr ? 'err' : '')}${fld('Tải trọng tối đa', `${num(i.maxKg)} kg`)}</div>${fld('Gán riêng cho đối tác', i.dedicatedTo ? nameOf(i.dedicatedTo) : 'Dùng chung kệ')}</div>
      <div class="side"><h5>${r.ok ? 'Sẵn sàng lưu' : 'Chưa đổi được'}</h5>${verdict(r, isErr ? 'Di chuyển pallet LPN-00000101 sang ô khác trước khi đổi nhiệt độ.' : 'Gợi ý cất hàng sẽ ưu tiên ô này cho NCC-002.')}</div></div>`);
  },
  'LO-03': () => {
    const t = T('TC-8501'), r = RULES.printLocationLabels(t.input);
    return web('LO-03', 'In nhãn vị trí', `${r.labels} nhãn sẵn sàng in khổ 100×60 mm ${P('LO03')}`, btn('In hàng loạt', 'pri'), 'tri.mgr',
      `<div class="cols4 three">${t.input.codes.map(c => `<div class="tem"><div class="bc"></div><code>${r.prefix}-${c}</code><span>Kho ${r.prefix} · Quét khi cất / lấy / kiểm kê</span></div>`).join('')}</div>`);
  }
});
