// Trang Chạy thử một vòng: người xem tự nhập số, bấm từng bước. Mọi kết quả và câu báo lỗi lấy từ RUN và RULES.
const RUNVIEW = (() => {
  const KEY = 'nexorawms-chay-thu', STEPS = [['send', 'Gửi hàng'], ['count', 'Đồng kiểm'], ['receive', 'Nhận hàng'], ['store', 'Cất lên kệ'], ['order', 'Lệnh xuất'], ['pick', 'Lấy hàng'], ['ship', 'Giao xe'], ['bill', 'Tính phí']];
  let s = RUN.start(), hist = [], msg = null, form = {};
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ s, hist })); } catch { /* trình duyệt chặn lưu thì vẫn chạy bình thường */ } };
  try { const o = JSON.parse(sessionStorage.getItem(KEY)); if (o?.s?.v === s.v && (STEPS.some(x => x[0] === o.s.step) || o.s.step === 'cancel')) { s = o.s; hist = o.hist || []; } } catch { /* dữ liệu cũ hỏng thì bắt đầu lại */ }

  const text = r => RUN.TEXT[r.code] || LABELS[r.code] || r.code, base = () => RUN.item(s).base, amt = n => `${num(n)} ${base()}`, pallet = () => RUN.item(s).uoms.pallet;
  const val = (k, d) => form[k] ?? d;
  const inp = (k, label, d, more = 'type="number" min="0" step="1" inputmode="numeric"') => `<label for="r-${k}">${label}<input id="r-${k}" name="${k}" ${more} value="${esc(val(k, d))}"></label>`;
  const txt = (k, label, d) => inp(k, label, d, 'type="text" autocomplete="off"'), date = (k, label, d, more = '') => inp(k, label, d, `type="date" ${more}`);
  const pickOne = (k, label, list, d) => `<label for="r-${k}">${label}<select id="r-${k}" name="${k}">${list.map(([v, t]) => `<option value="${esc(v)}" ${v === val(k, d) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const tick = (k, label, d) => `<label class="ckb" for="r-${k}"><input type="checkbox" id="r-${k}" name="${k}" ${val(k, d) ? 'checked' : ''}> ${label}</label>`;
  const two = (...x) => `<div class="two">${x.join('')}</div>`;
  const go = (act, label) => `<button class="cta" data-go="${act}">${label}</button>`, side = (act, label, more = '') => `<button type="button" class="cta alt" data-run="${act}" ${more}>${label}</button>`;
  const step = (title, who, lead, body, buttons, tryIt, screen) => `<h2 id="run-h" tabindex="-1">${title}</h2><p class="who">Người làm: <b>${who}</b></p><p>${lead}</p>${say()}${body}<div class="acts">${buttons}</div>
    ${tryIt ? `<p class="tip"><b>Thử làm sai:</b> ${tryIt}</p>` : ''}<p class="tip"><a href="#${screen.toLowerCase()}">Xem màn hình ${screen} và quy tắc của bước này</a></p>`;
  const say = () => msg ? `<div role="status">${note(msg.kind, msg.title, msg.more)}</div>` : '';

  // Hợp đồng của đối tác đang chọn, viết bằng lời
  const deal = supplier => {
    const c = RULES.termOn(supplier, RUN.IN_ON, 'STORE');
    if (!c) { const old = RULES.latestContract(supplier, RUN.IN_ON); return note('o', `Hợp đồng ${old.contract} hết hạn ngày ${dmy(RULES.activeEnd(old))}`, 'Vẫn bấm gửi được để xem kho chặn thế nào.'); }
    const p = k => { const d = SEED.policyDefs.find(x => x.key === k), v = RULES.policyOf(c, k, RUN.IN_ON); return `<div><span>${d.label}</span><strong>${setText(d, v.value)}</strong>${srcChip(v)}</div>`; };
    const sku = RUN.skuOf(supplier), fees = ['PALLET_IN', 'PALLET_OUT'].filter(f => c.fees[f]).map(f => `${FEE_LABEL[f][0].toLowerCase()} ${dong(c.fees[f])} ${FEE_LABEL[f][1]}`).join(', ');
    return `<div class="pol"><b>Hợp đồng ${c.contract} của ${nameOf(supplier)}</b><p>Lưu kho ${feeText(c)}${c.rentedM2 ? `, thuê ${c.rentedM2} m²` : ''}${fees ? `; ${fees}` : '; đã gồm phí nhập, phí xuất'}.${c.items[sku].minDays ? ` Hàng phải còn hạn ít nhất ${c.items[sku].minDays} ngày khi nhận.` : ''}</p>${['freeStorageDays', 'pickOrder', 'ownerConsentMode'].map(p).join('')}</div>`;
  };

  const FORM = {
    send: () => { const sup = val('supplier', s.supplier), sku = RUN.skuOf(sup), it = RULES.item(sku);
      return step('1. Chủ hàng gửi hàng vào kho', 'Ngọc Lan, Điều phối nhập', 'Chọn một đối tác và số hàng họ muốn gửi. Mỗi đối tác một hợp đồng nên cuối vòng sẽ ra số tiền khác nhau.',
        pickOne('supplier', 'Đối tác gửi hàng', RUN.PARTNERS.map(c => [c, `${nameOf(c)}: ${RULES.item(RUN.skuOf(c)).name.toLowerCase()}`]), sup) + inp('qty', `Số lượng gửi (${it.base}), một pallet đầy là ${num(it.uoms.pallet)} ${it.base}`, it.uoms.pallet * 2) + deal(sup),
        go('send', 'Gửi yêu cầu nhập'), 'chọn Hóa phẩm Bình An, đối tác đã hết hợp đồng.', 'IN-02'); },
    count: () => step('2. Đếm hàng cùng người giao', 'Văn Hải, Nhân viên nhận hàng', `Xe đã tới cửa. Phiếu ghi ${amt(s.expected)}. Hai bên cùng đếm rồi cùng ký.`,
      two(inp('delivered', `Đếm được (${base()})`, s.expected), inp('damaged', `Trong đó hỏng (${base()})`, 0)) + two(txt('lot', 'Số lô', RUN.item(s).expiry ? 'G2701K' : 'D2701K'), RUN.item(s).expiry ? date('expiry', 'Hạn dùng', '2027-10-20') : '')
        + `<div class="ticks">${tick('photo', 'Đã chụp ảnh hàng hỏng', false)}${tick('manager', 'Quản lý kho đã xác nhận hàng hỏng', false)}${tick('receiverSigned', 'Bên nhận ký', true)}${tick('delivererSigned', 'Người giao ký', true)}</div>`,
      go('count', 'Ký biên bản'), `bỏ chữ ký người giao, hoặc ghi 4 ${base()} hỏng mà không có ảnh.${RUN.item(s).expiry ? ' Hạn dùng 01/06/2027 thì hàng bị tạm giữ vì cận hạn.' : ''}`, 'IN-11'),
    receive: () => { const held = s.lpns.filter(l => l.hold), left = s.joint.good - s.scanned;
      if (held.length) { const l = held[0], short = l.hold === 'SHORT_SHELF_LIFE', ask = RUN.setting(s, 'ownerConsentMode').value === 'REQUIRED';
        return step('3. Có pallet đang tạm giữ', 'Minh Trí, Quản lý kho', `${l.code} có ${amt(l.base)} ${short ? 'còn ít hạn dùng hơn mức trong hợp đồng' : 'giao dư so với phiếu'}. ${ask ? 'Hợp đồng này buộc phải hỏi chủ hàng trước khi nhận.' : 'Hợp đồng này chỉ cần báo cho chủ hàng.'}`, '',
          side('decide', ask ? 'Chủ hàng đồng ý, nhận vào kho' : 'Báo chủ hàng và nhận vào kho', `data-code="${l.code}" data-accept="1"`) + side('decide', 'Trả lại chủ hàng', `data-code="${l.code}"`), '', short ? 'IN-12' : 'IN-07'); }
      return step('3. Quét từng pallet', 'Văn Hải, Nhân viên nhận hàng', `Biên bản ký nhận ${amt(s.joint.good)}, đã quét ${amt(s.scanned)}, còn ${amt(left)}. Mỗi lần quét in ra một mã pallet (LPN).`,
        inp('qty', `Số lượng trên pallet này (${base()})`, Math.min(pallet(), left)), go('receive', 'Quét pallet này') + side('receiveAll', 'Quét hết phần còn lại'), `nhập ${num(pallet() + 1)} ${base()}, vượt sức chứa một pallet.`, 'IN-04'); },
    store: () => { const l = s.lpns.find(x => !x.location);
      if (!l) return step('4. Chốt phiếu nhập', 'Minh Trí, Quản lý kho', `Cả ${s.lpns.length} pallet đã nằm trong ô. Chốt xong thì phiếu khóa lại và kho ghi phí nhập cho ${s.lpns.length} pallet.`, '', go('close', 'Chốt phiếu nhập'), '', 'IN-09');
      const g = RUN.suggest(s, l).location;
      return step('4. Cất pallet lên kệ', 'Quốc Bảo, Nhân viên xe nâng', `${l.code}: ${amt(l.base)}, nặng ${num(RUN.kgOf(s, l.base))} kg.${g ? ` Hệ thống gợi ý ô ${g}.` : ''}`,
        pickOne('location', 'Quét nhãn ô', SEED.locations.map(x => { const by = s.lpns.find(y => y.location === x.code); return [x.code, `${x.code}: ${x.zone === 'QUARANTINE' ? 'khu cách ly' : x.temp === 'COOL' ? 'khu mát 2–8°C' : `chịu ${num(x.maxKg)} kg`}${x.dedicatedTo ? `, dành cho ${nameOf(x.dedicatedTo)}` : ''}${by ? ', đang có hàng' : ''}`]; }), g),
        go('store', 'Cất vào ô này') + side('storeAll', 'Cất hết theo gợi ý'), `chọn ô khu mát C-01-1-03, ô của Thiết bị Đông Sơn${RUN.kgOf(s, l.base) > 800 ? ', hoặc ô tầng 3 chỉ chịu 800 kg' : ''}.`, 'IN-08'); },
    order: () => { const stock = s.lpns.reduce((a, l) => a + (l.location ? l.onHand : 0), 0), end = RUN.period(s).to, own = RUN.setting(s, 'pickOrder').value === 'OWNER_LOT', bill = side('bill', `Tính phí tháng ${end.slice(5, 7)}/${end.slice(0, 4)}`);
      if (!stock) return step('5. Hàng đã xuất hết', 'Ngọc Lan, Điều phối nhập', 'Trong kho không còn hàng của lượt này. Bước cuối là tính phí cho chủ hàng.', '', bill.replace('cta alt', 'cta'), '', 'OU-01');
      return step(s.ships.length ? '5. Xuất thêm chuyến nữa, hoặc tính phí' : '5. Chủ hàng yêu cầu xuất hàng', 'Ngọc Lan, Điều phối nhập', `Trong kho còn ${amt(stock)}. Hàng để càng lâu thì tiền lưu kho theo pallet càng nhiều, nên thử đổi ngày giao để so.`,
        two(inp('qty', `Số lượng xuất (${base()})`, Math.min(pallet(), stock)), date('shipOn', 'Ngày giao', s.ships.length ? s.today : '2027-01-20', `min="${s.today}" max="${end}"`)) + txt('customer', 'Giao cho', 'Đại lý Minh Tâm') + (own ? pickOne('lot', 'Lô chủ hàng chỉ định', [[s.lot, s.lot], ['', 'Chưa chỉ định']], s.lot) : ''),
        go('order', 'Tạo lệnh và giữ hàng') + bill, own ? 'để trống lô. Hợp đồng này bắt chủ hàng phải chỉ định.' : `xuất ${num(stock + pallet())} ${base()}, nhiều hơn số đang có.`, 'OU-02'); },
    pick: () => { const p = s.order.picks.find(x => x.picked === undefined), k = s.order.picks.indexOf(p) + 1, at = s.lpns.find(l => l.code === p.lpn).location, d = SEED.policyDefs.find(x => x.key === 'pickOrder');
      return step(`6. Lấy hàng, pallet ${k} trong ${s.order.picks.length}`, 'Quốc Việt, Nhân viên xuất', `Tới ô ${at}, lấy ${amt(p.qty)} từ ${p.lpn}. Thứ tự lấy của hợp đồng này: ${d.options[s.order.rule].toLowerCase()}.`,
        two(pickOne('lpn', 'Quét mã pallet', s.lpns.filter(l => l.location).map(l => [l.code, `${l.code}, ô ${l.location}`]), p.lpn), inp('qty', `Lấy được (${base()})`, p.qty)) + txt('reason', 'Lý do nếu lấy thiếu', ''), go('pick', 'Xác nhận lấy') + side('pickAll', 'Lấy hết theo lệnh') + side('cancel', 'Hủy đơn và trả hàng về kệ'), 'quét nhầm pallet khác, hoặc lấy thiếu mà không ghi lý do.', 'OU-03'); },
    ship: () => { const got = s.order.picks.reduce((a, p) => a + p.picked, 0);
      return step('7. Giao cho tài xế', 'Quốc Việt, Nhân viên xuất', `Đã lấy ${amt(got)}. Đủ hai chữ ký thì kho mới trừ tồn và ghi phí xuất.`,
        inp('pallets', 'Số pallet lên xe', s.order.picks.filter(p => p.picked).length) + two(txt('driver', 'Tên tài xế', 'Trần Văn Bình'), txt('plate', 'Biển số xe', '51C-882.10')) + `<div class="ticks">${tick('pickerSigned', 'Kho ký', true)}${tick('driverSigned', 'Tài xế ký', true)}</div>`,
        go('ship', 'Giao hàng') + side('cancel', 'Hủy đơn và trả hàng về kệ'), 'bỏ chữ ký tài xế.', 'OU-05'); },
    cancel: () => {
      const picked = s.order.picks.filter(p => p.picked > 0);
      return step('Hủy đơn: quét hàng về kệ trước', 'Ngọc Lan, Điều phối xuất', picked.length ? `Đơn ${s.order.code} có ${picked.length} pallet đã rời kệ. Phải xác nhận từng pallet về đúng ô; nếu thiếu một lượt quét thì chưa thể hủy.` : `Đơn ${s.order.code} chưa lấy hàng khỏi kệ. Hủy chỉ nhả phân bổ, không có biến động vật lý.`,
        txt('reason', 'Lý do hủy', 'Chủ hàng báo hủy trong lượt chạy thử') + (picked.length ? picked.map(p => { const l = s.lpns.find(x => x.code === p.lpn); return tick(`restock_${p.lpn}`, `Đã quét ${p.lpn} về ${l.location}`, false); }).join('') : note('b', 'Không cần quét trả kệ', 'Toàn bộ hàng vẫn nằm trên kệ.')),
        go('cancel', 'Xác nhận hủy'), 'bỏ chọn một pallet đã lấy để xem hệ thống chặn.', 'OU-01');
    },
    bill: () => { const st = s.bill.status, b = RUN.billOf(s), p = RUN.period(s);
      const next = { SUBMITTED: ['Anh Thư, Kế toán trưởng', 'Hệ thống đã cộng tiền theo hợp đồng. Kế toán trưởng phải duyệt thì mới gửi chủ hàng.', side('approve', 'Duyệt và gửi chủ hàng')], SENT: ['Chủ hàng', `Chủ hàng xem từng dòng trên cổng, trả lời trước hết ngày ${dmy(s.bill.answerBy)}.`, side('confirm', 'Chủ hàng đồng ý')], CONFIRMED: ['Anh Thư, Kế toán trưởng', 'Hai bên đã khớp số. Chốt kỳ để khóa bảng phí.', side('finish', 'Chốt kỳ')], CLOSED: ['Anh Thư, Kế toán trưởng', `Kỳ đã chốt. Chủ hàng trả tiền trước hết ngày ${dmy(s.bill.dueOn)}. Bản chạy thật sẽ xuất file ${s.bill.file} để kế toán nhập vào phần mềm của họ.`, side('reset', 'Chạy lại với đối tác khác')] }[st];
      return step(`8. ${nameOf(s.supplier)} trả ${dong(b.total)}`, next[0], next[1], feeRows(b.lines), next[2].replace('cta alt', 'cta'), '', st === 'SENT' ? 'BI-04' : st === 'SUBMITTED' ? 'BI-03' : 'BI-05')
        + `<p class="tip">Kỳ tính phí ${dmy(p.from)} đến ${dmy(p.to)}, chưa gồm VAT.</p>`; }
  };
  const feeRows = lines => `<table class="stack"><thead><tr><th>Loại phí</th><th class="n">Số lượng</th><th class="n">Đơn giá</th><th class="n">Thành tiền</th></tr></thead><tbody>${lines.map(l => `<tr><td>${FEE_LABEL[l.fee][0]}</td><td class="n">${l.units ? l.fee === 'M2_MONTH' ? `${num(l.units)} m²` : '1 tháng' : `${num(l.qty)} ${FEE_LABEL[l.fee][2]}`}</td><td class="n">${l.included ? 'Đã gồm' : dong(l.rate)}</td><td class="n"><b>${dong(l.amount)}</b></td></tr>`).join('')}</tbody></table><p class="total"><span>Tổng</span><b>${dong(lines.reduce((a, l) => a + l.amount, 0))}</b></p>`;

  // Bên phải: kho đang có gì, và sổ ghi lại từng việc
  const stockPanel = () => { const cells = SEED.locations.filter(l => l.zone === 'STORAGE' && l.temp === 'AMBIENT' && l.code.startsWith('A-01'));
    const row = lv => `<div class="runlv"><span>Tầng ${lv}</span>${cells.filter(c => c.code[5] === String(lv)).map(c => { const l = s.lpns.find(x => x.location === c.code); return `<div class="${l ? 'has' : c.dedicatedTo || c.pickFace ? 'off' : ''}"><code>${c.code.slice(5)}</code>${l ? `<b>${l.code.slice(-3)}</b><small>${amt(l.onHand)}</small>` : `<small>${c.dedicatedTo ? 'Đông Sơn' : c.pickFace ? 'Ô lấy lẻ' : 'Trống'}</small>`}</div>`; }).join('')}</div>`;
    const wait = s.lpns.filter(l => !l.location && !l.out && l.onHand), inside = s.lpns.reduce((a, l) => a + (l.location ? l.onHand : 0), 0), out = s.ships.reduce((a, x) => a + x.qty, 0);
    return `<h3>Kho lúc này, ${dmy(s.today)}</h3><div class="shelfs" role="img" aria-label="Dãy kệ A-01, ${s.lpns.filter(l => l.location).length} ô có hàng của lượt chạy thử">${[3, 2, 1].map(row).join('')}</div>
      <dl class="runsum"><div><dt>Trên kệ</dt><dd>${s.sku ? amt(inside) : '0'}</dd></div><div><dt>Chờ cất</dt><dd>${wait.length} pallet</dd></div><div><dt>Đã giao</dt><dd>${s.sku ? amt(out) : '0'}</dd></div></dl>`; };
  const logPanel = () => `<h3>Sổ ghi việc</h3>${s.log.length ? `<ol class="runlog">${[...s.log].reverse().map(([on, scr, who, t]) => `<li><b>${esc(t)}</b><span>${dmy(on)}, ${who}, <a href="#${scr.toLowerCase()}">${scr}</a></span></li>`).join('')}</ol>` : '<p>Chưa có việc nào. Làm bước 1 để bắt đầu.</p>'}`;

  // Sau khi có bảng phí: vì sao ra số này, và hợp đồng khác thì ra bao nhiêu
  const why = () => { if (s.step !== 'bill') return '';
    const byPallet = RUN.billOf(s).lines.some(l => l.fee === 'PALLET_DAY'), all = RUN.compare(s), top = Math.max(...all.map(x => x.total));
    const bars = s.lpns.map(l => { const d = RUN.days(s, l), n = k => d.filter(x => x.kind === k).length; return `<div class="dayrow"><span><b>${l.code}</b><small>${l.out ? `xuất ${dmy(l.out).slice(0, 5)}` : 'còn trong kho'}</small></span><div class="days" role="img" aria-label="${n('free')} ngày miễn phí, ${n('paid')} ngày tính tiền">${d.map(x => `<i class="${x.kind}" title="${dmy(x.d)}"></i>`).join('')}</div><b class="n">${n('paid')} ngày</b></div>`; }).join('');
    const reason = { M2_MONTH: 'thuê trọn diện tích nên tiền lưu kho không đổi theo số pallet', MONTH_FLAT: 'trọn gói cả tháng, đã gồm phí nhập và phí xuất', PALLET_DAY: 'trả theo số pallet và số ngày nằm kho' };
    return `<section class="sec">${byPallet ? `<h2>Vì sao ra số tiền này</h2><p class="lead">Mỗi vạch là một ngày trong tháng. Vạch vàng là ngày tính tiền, vạch nhạt là ngày được miễn. Ngày xuất không tính.</p><div class="dayz">${bars}</div>` : `<h2>Vì sao ra số tiền này</h2><p class="lead">Hợp đồng này không tính theo từng pallet: ${reason[RUN.billOf(s).lines[0].fee]}. Đối tác thuê trọn tháng nên tính đủ 31 ngày, dù hàng vào ngày 12.</p>`}</section>
      <section class="sec"><h2>Cùng số hàng này, hợp đồng khác ra bao nhiêu</h2><p class="lead">Vẫn ${s.lpns.length} pallet, vẫn những ngày nhập và xuất đó, chỉ đổi hợp đồng.</p><div class="runcmp">${all.map(x => { const main = x.lines.find(l => reason[l.fee]); return `<div class="${x.supplier === s.supplier ? 'on' : ''}"><span><b>${nameOf(x.supplier)}</b><small>${main ? reason[main.fee].replace(/^./, c => c.toUpperCase()) : 'Chưa phát sinh tiền lưu kho'}</small></span><div><i style="width:${Math.max(1, x.total / top * 100)}%"></i></div><b class="n">${dong(x.total)}</b></div>`; }).join('')}</div></section>`; };

  const body = () => { const currentStep = s.step === 'cancel' ? s.cancelFrom || 'ship' : s.step, at = STEPS.findIndex(x => x[0] === currentStep), done = s.bill?.status === 'CLOSED';
    return `<ol class="runsteps">${STEPS.map(([k, t], i) => `<li class="${i < at || done ? 'done' : i === at ? 'doing' : ''}" ${i === at ? 'aria-current="step"' : ''}><i>${i + 1}</i>${t}</li>`).join('')}</ol>
    <section class="stage"><div class="rungrid"><form class="try runform" id="runform" novalidate>${FORM[s.step]()}<div class="acts foot">${hist.length ? side('undo', 'Lùi một bước') + side('reset', 'Làm lại từ đầu') : ''}</div></form><aside class="runside"><div>${stockPanel()}</div><div>${logPanel()}</div></aside></div></section>${why()}`; };
  const page = () => `<header class="ph"><div><h1>Chạy thử một vòng</h1><p>Tự tay nhập hàng của một đối tác, cất lên kệ, xuất đi rồi xem ra bao nhiêu tiền. Làm sai thì hệ thống chặn và nói lý do.</p></div></header><div id="run">${body()}</div>
    <p class="cap pad" style="padding-top:20px">Tên công ty, hợp đồng và đơn giá là dữ liệu mẫu. Kho chạy thử bắt đầu trống nên không đụng tới số liệu ở các màn hình khác. Trang này dùng cùng bộ quy tắc với các ca kiểm, và chỉ nhớ lượt chạy trong tab đang mở. Hàng có serial xem ở <a href="#in-05">IN-05</a>. Muốn tự đặt điều khoản cho một đối tác chưa có trong mẫu thì mở <a href="#doi-tac-moi">Thử một đối tác mới</a>.</p>`;

  const redraw = focus => { const el = document.querySelector('#run'); if (!el) return; el.innerHTML = body(); const bar = el.querySelector('.runsteps'), now = bar.querySelector('[aria-current]'); if (now) bar.scrollLeft = now.offsetLeft - bar.offsetLeft - 16; if (focus) { const h = document.querySelector('#run-h'), y = h.getBoundingClientRect().top; h.focus({ preventScroll: true }); if (y < 70 || y > innerHeight * .6) scrollTo(0, scrollY + y - 90); } };
  const read = () => { const o = {}; document.querySelectorAll('#runform [name]').forEach(e => { o[e.name] = e.type === 'checkbox' ? e.checked : e.value; }); return o; };
  const INT = ['qty', 'delivered', 'damaged', 'pallets'], numbers = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, INT.includes(k) ? v === '' ? NaN : Number(v) : v]));
  // Một lần bấm có thể gồm nhiều lần quét; lùi thì lùi cả lần bấm đó
  const run = (jobs) => { const before = s; let last = null, n = 0;
    for (let job; (job = jobs(s)) && n < 60; n++) { const r = RUN.act(s, ...job); last = r.result; if (!last.ok) break; s = r.state; }
    if (s !== before) { hist.push(before); form = {}; }
    msg = !last ? null : !last.ok ? { kind: 'r', title: text(last), more: s === before ? 'Chưa ghi gì vào sổ. Sửa rồi làm lại.' : '' } : last.short ? { kind: 'o', title: s.step === 'pick' && s.order?.short ? `Kho chỉ đủ ${amt(s.order.allocated)}, thiếu ${amt(s.order.short)}.` : text(last), more: '' } : { kind: 'g', title: n > 3 ? `Xong ${n} lần quét, xem trong sổ ghi việc.` : s.log.slice(-n).map(x => x[3]).join('; '), more: '' };
    if (msg) msg.title = esc(msg.title);
    save(); redraw(true); };
  const once = (name, data) => { let k = 0; run(() => k++ ? null : [name, data]); };
  const CLICK = {
    undo: () => { if (hist.length) s = hist.pop(); msg = null; form = {}; save(); redraw(true); },
    reset: () => { s = RUN.start(); hist = []; msg = null; form = {}; save(); redraw(true); },
    decide: b => once('decide', { code: b.dataset.code, accept: !!b.dataset.accept }),
    receiveAll: () => run(x => x.step === 'receive' && !x.lpns.some(l => l.hold) ? ['receive', { qty: Math.min(RUN.item(x).uoms.pallet, x.joint.good - x.scanned) }] : null),
    storeAll: () => run(x => { const l = x.lpns.find(y => !y.location); return l ? ['store', { code: l.code, location: RUN.suggest(x, l).location }] : null; }),
    pickAll: () => run(x => { const p = x.step === 'pick' && x.order.picks.find(y => y.picked === undefined); return p ? ['pick', { lpn: p.lpn, qty: p.qty }] : null; }),
    cancel: () => once('cancelStart', {})
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('click', e => { const b = e.target.closest('#run [data-run]'); if (b) CLICK[b.dataset.run] ? CLICK[b.dataset.run](b) : once(b.dataset.run, {}); });
    document.addEventListener('submit', e => {
      if (e.target.id !== 'runform') return;
      e.preventDefault(); const b = e.target.querySelector('[data-go]'); if (!b) return;
      form = read(); const data = numbers(form);
      if (b.dataset.go === 'store') data.code = s.lpns.find(l => !l.location).code;
      if (b.dataset.go === 'cancel') data.restockScans = s.order.picks.filter(p => p.picked > 0 && form[`restock_${p.lpn}`]).map(p => {
        const l = s.lpns.find(x => x.code === p.lpn);
        return { lpn: p.lpn, location: l.location, serials: p.serials || [], by: 'viet.pck', at: `${s.today} 17:00` };
      });
      once(b.dataset.go, data);
    });
    // Đổi đối tác thì số lượng và phần hợp đồng đổi theo
    document.addEventListener('change', e => { if (e.target.id !== 'r-supplier') return; form = { supplier: e.target.value }; msg = null; redraw(); document.querySelector('#r-supplier').focus({ preventScroll: true }); });
  }
  return { page, state: () => s };
})();
