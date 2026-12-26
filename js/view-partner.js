// Trang Thử một đối tác mới: chọn kiểu hợp tác, đổi bước, phí, chính sách rồi chạy một chuyến hàng. Kết quả lấy từ TRIAL và RULES.
const PARTNERVIEW = (() => {
  const KEY = 'nexorawms-doi-tac-moi', RATE_ID = k => `rate-${k}`;
  const fresh = type => ({ t: TRIAL.from(type), v: TRIAL.volume(type), done: false });
  let s = fresh('PALLET'), add = null, msg = '', ask = null;
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch { /* trình duyệt chặn lưu thì vẫn chạy bình thường */ } };
  try { const o = JSON.parse(sessionStorage.getItem(KEY)), type = o && RULES.typeOf(o.t.type); if (type && type.version === o.t.version) s = o; } catch { /* dữ liệu cũ hỏng thì bắt đầu lại */ }

  const store = () => s.t.kind === 'STORE', it = () => RULES.item(TRIAL.SKU), unit = () => it().base, amt = n => `${num(n)} ${unit()}`;
  const level = k => stepLevel(s.t, RULES.stepDef(k)), pol = k => s.t.policy[k] ?? RULES.settingOn(k, TRIAL.IN_ON);
  const box = (id, label, v, min = 0, max = '', more = '') => `<label for="p-${id}">${label}<input id="p-${id}" type="number" inputmode="numeric" step="1" min="${min}" max="${max}" value="${v}" ${more}></label>`;
  const pick = (id, label, list, v) => `<label for="p-${id}">${label}<select id="p-${id}">${list.map(([k, t]) => `<option value="${k}" ${String(k) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const tick = (id, label, v) => `<label class="ckb" for="p-${id}"><input type="checkbox" id="p-${id}" ${v ? 'checked' : ''}> ${label}</label>`;
  const act = (name, label, more = '', cls = 'cta alt') => `<button type="button" class="${cls}" data-p="${name}" ${more}>${label}</button>`;

  // 1. Kiểu hợp tác
  const types = () => `<section class="sec"><h2>1. Đối tác hợp tác theo kiểu nào?</h2><p class="lead">Mỗi kiểu là một mẫu có sẵn. Chọn xong, các bước, phí và chính sách bên dưới đổi theo.</p>
    <div class="ptypes" role="group" aria-label="Kiểu hợp tác">${SEED.partnerTypes.map(t => `<button type="button" id="p-type-${t.code}" data-p="type" data-v="${t.code}" aria-pressed="${t.code === s.t.type}"><b>${t.name}</b><span>${t.job}</span></button>`).join('')}</div>
    ${ask ? `<div class="pask" role="alert">${note('o', `Bạn đã sửa ${edits()} chỗ trong mẫu ${RULES.typeOf(s.t.type).name}`, `${ask === s.t.type ? 'Về lại mẫu gốc' : `Đổi sang mẫu ${RULES.typeOf(ask).name}`} thì các chỗ đó bị bỏ.`)}<div class="acts">${act('askYes', ask === s.t.type ? 'Về lại mẫu gốc' : 'Đổi mẫu, bỏ phần đã sửa', 'id="p-ask"', 'cta')}${act('askNo', 'Giữ lại phần đã sửa')}</div></div>` : `<div class="acts">${act('run', 'Chạy thử ngay với mẫu này', 'id="p-run-now"')}</div>`}</section>`;
  // Số chỗ đã sửa so với mẫu gốc, kể cả diện tích thuê
  const edits = () => TRIAL.changed(s.t).length + (s.t.rentedM2 === TRIAL.from(s.t.type).rentedM2 ? 0 : 1);
  // Bước và phí lệch nhau: nêu ra và cho sửa ngay, không tự đổi
  const EVENT_OF = { QC: 'QC', PUTAWAY: 'CROSS_DOCK', COUNT: 'COUNT', SERVICE: 'SERVICE', PICK: 'SHIP', PACK: 'SHIP', RETURN: 'RETURN_CLASSIFY' };
  const warns = () => { const g = TRIAL.gaps(s.t); return g.length ? `<div class="note k-o pgap"><b>${g.length} chỗ bước và phí chưa khớp</b><ul>${g.map(x => `<li>${gapText(x)} ${x.code === 'STEP_NO_FEE' ? act('addFor', 'Thêm phí', `data-v="${x.step === 'PUTAWAY' && !x.direct ? 'RECEIVE' : EVENT_OF[x.step]}" data-k="${x.step}"`) : x.code === 'FEE_NO_WORK' ? act('drop', 'Bỏ khoản này', `data-v="${x.fee}"`) : x.code === 'OVERFLOW_NO_FEE' ? act('dayFee', 'Thêm phí theo pallet') : ''}</li>`).join('')}</ul><small>Chỉ là lời nhắc. Để nguyên vẫn chạy được, hệ thống không tự đổi giá.</small></div>` : ''; };
  // 2. Các bước
  const steps = () => `<div><h2>2. Kho làm những bước nào</h2>${SEED.flowSteps.filter(d => RULES.stepFits(d, s.t.kind)).map(d => { const l = level(d.key);
    return `<div class="pstep ${l === 'OFF' ? 'off' : ''}"><div><b>${d.name}</b><small>${d.locked ? 'Bắt buộc với mọi đối tác, vì là bằng chứng khi có tranh cãi' : stepText(s.t, d)}</small></div>${d.locked ? `<span class="chip k-n">${LOCK} Không đổi được</span>` : `<div class="plev" role="group" aria-label="${d.name}">${Object.entries(STEP_LEVEL).map(([k, [n]]) => `<button type="button" id="p-step-${d.key}-${k}" data-p="step" data-k="${d.key}" data-v="${k}" aria-pressed="${k === l}">${n}</button>`).join('')}</div>`}</div>`; }).join('')}</div>`;
  // 3. Phí
  const fees = () => { if (!store()) return `<div><h2>3. Tính tiền thế nào</h2><p>Công ty mua hàng nên không thu phí kho. Công ty trả tiền hàng theo giá trong hợp đồng, 119.000 đ mỗi can.</p></div>`;
    const base = Object.entries(s.t.fees).map(([k, v]) => `<div class="pfee">${box(RATE_ID(k), `${FEE_LABEL[k][0]} (đ ${FEE_LABEL[k][1]})`, v, 1)}</div>`).join('');
    const own = s.t.otherFees.map(f => `<div class="pfee">${box(RATE_ID(f.code), `${f.name} (đ ${f.unit})`, f.rate, 1)}${act('drop', 'Bỏ', `data-v="${f.code}" aria-label="Bỏ khoản ${esc(f.name)}"`)}<small>${feeRule(f)}</small></div>`).join('');
    return `<div><h2>3. Tính tiền thế nào</h2>${warns()}${s.t.fees.M2_MONTH ? `${box('m2', 'Diện tích thuê (m²)', s.t.rentedM2, 1, 5000)}${s.t.rentedM2 > 0 ? `<p class="tip">Được dành ${num(TRIAL.cellsOf(s.t))} ô kệ, mỗi 10 m² là ${pol('cellsPer10m2')} ô.</p>` : ''}` : ''}${base}${own}${add ? adder() : `<div class="acts">${act('add', 'Thêm một khoản phí', 'id="p-add"')}</div>`}</div>`; };
  const adder = () => { const e = SEED.feeEventDefs.find(x => x.key === add.event), when = add.when.type;
    return `<div class="padd"><h3>Khoản phí mới</h3><label for="p-a-name">Tên phí, in trên bảng phí<input id="p-a-name" type="text" autocomplete="off" value="${esc(add.name)}"></label>
      <div class="two">${pick('a-event', 'Thu khi', SEED.feeEventDefs.filter(x => x.key !== 'CANCEL').map(x => [x.key, x.name]), add.event)}${pick('a-per', 'Đếm theo', e.units.map(u => [u, SEED.feeUnitDefs[u][1]]), add.per)}</div>
      <div class="two">${box('a-rate', 'Đơn giá (đ)', add.rate, 1)}${pick('a-when', 'Điều kiện', Object.entries(SEED.feeWhenDefs), when)}</div>${['ABOVE', 'AFTER_HOUR'].includes(when) ? box('a-n', when === 'ABOVE' ? `Vượt bao nhiêu ${SEED.feeUnitDefs[add.per][1]}` : 'Từ mấy giờ (0 đến 23)', add.when.n ?? '') : ''}
      ${msg ? `<div role="alert">${note('r', msg)}</div>` : ''}<div class="acts">${act('addOk', 'Thêm vào hợp đồng', '', 'cta')}${act('addNo', 'Thôi')}</div></div>`; };
  // 4. Chính sách: vài mục ảnh hưởng tới lượt chạy thử
  const POLICY = () => store() ? ['lateMinutes', ...(s.t.fees.PALLET_DAY ? ['freeStorageDays'] : []), 'overdueDebtMode', 'storageZoneMode', ...(s.t.fees.M2_MONTH ? ['cellsPer10m2'] : []), ...(level('PUTAWAY') === 'REQUIRED' ? [] : ['crossDockHours'])] : ['lateMinutes', 'overTolerancePct'];
  const policies = () => { const keys = POLICY(), all = SEED.policyDefs.filter(d => d.level === 'CONTRACT' && RULES.policyFits(d, s.t.kind)).length;
    return `<div><h2>4. Chính sách riêng</h2>${keys.map(k => { const d = defOf(k); return d.type === 'enum' ? pick(`pol-${k}`, d.label, Object.entries(d.options), pol(k)) : box(`pol-${k}`, `${d.label} (${d.unit})`, pol(k), d.min, d.max); }).join('')}
      <p class="tip">Đây là ${keys.length} trong ${all} mục hợp đồng này đặt riêng được. Mục nào không ghi thì theo mức chung của kho. <a href="#ct-05">Xem đủ ở CT-05</a></p></div>`; };
  // 5. Khối lượng của lượt chạy thử
  const volume = () => { const v = s.v, held = v.debt && pol('overdueDebtMode') === 'HOLD', back = level('RETURN') !== 'OFF';
    return `<div><h2>5. Thử một chuyến hàng</h2><p>Hàng mẫu là ${it().name.toLowerCase()}, mỗi pallet ${amt(it().uoms.pallet)}. Xe đến ngày ${dmy(TRIAL.IN_ON)}.</p>
      <div class="pvol">${box('v-pallets', 'Số pallet đưa tới', v.pallets, 1, TRIAL.MAX_PALLETS)}${box('v-late', 'Xe trễ (phút)', v.late, 0, 600)}${store() ? `${box('v-days', 'Nằm kho mấy ngày', v.days, 0, TRIAL.MAX_DAYS)}${box('v-hour', 'Giờ xe đến', v.hour, 0, 23)}${box('v-orders', 'Số đơn giao đi', v.orders, 1, 200)}${box('v-items', `Mỗi đơn (${unit()})`, v.items, 1, 900)}${box('v-returns', `Khách trả lại (${unit()})`, v.returns, 0, 900)}${box('v-broken', `Trong đó hỏng (${unit()})`, v.broken, 0, 900)}${box('v-hours', 'Giờ công làm thêm', v.hours, 0, 200)}` : ''}</div>${store() && v.returns > 0 && !back ? '<p class="tip">Hợp đồng này không nhận hàng trả nên kho sẽ từ chối.</p>' : ''}
      <div class="ticks">${tick('v-unsigned', 'Người giao không ký biên bản', v.unsigned)}${store() ? tick('v-debt', 'Đối tác đang nợ quá hạn 2.500.000 đ', v.debt) : ''}</div>
      ${held ? `${box('v-pass', `Phiếu ngoại lệ cho xuất nhiều nhất (${unit()}), 0 là không có phiếu`, v.pass, 0, 900)}` : ''}
      ${s.err ? `<div role="alert">${note('r', s.err)}</div>` : ''}<div class="acts">${act('run', 'Chạy thử', 'id="p-run"', 'cta')}${act('reset', 'Về lại mẫu gốc')}</div></div>`; };

  // Kết quả từng bước, viết thành câu
  const ERR = { TRIAL_RANGE: `Có ô chưa nhập đúng. Pallet từ 1 đến ${TRIAL.MAX_PALLETS}, ngày nằm kho từ 0 đến ${TRIAL.MAX_DAYS}, giờ từ 0 đến 23, các ô khác là số nguyên không âm.`, TRIAL_TOO_MANY: 'Số xuất nhiều hơn số hàng đưa tới. Giảm số đơn hoặc thêm pallet.', TRIAL_RETURN: 'Số trả lại không được nhiều hơn số đã giao, số hỏng không được nhiều hơn số trả.' };
  const textOf = code => ERR[code] || LABELS[code] || code;
  const SAY = {
    ON_TIME: r => r.late ? `Xe trễ ${r.late} phút, vẫn trong mức ${r.limit} phút.` : 'Xe đến đúng hẹn.', NO_SLOT: () => 'Không cần hẹn giờ, xe đến lúc nào nhận lúc đó.', LATE: r => `Xe trễ ${r.late} phút, quá mức ${r.limit} phút. Cửa đã trả lại nên phải xếp cửa khác, rồi mới dỡ hàng.`,
    SIGNED: r => `Hai bên đếm đủ ${amt(r.qty)} và cùng ký.`, QC_DONE: r => `Kiểm ${r.cases} thùng mẫu, đều đạt.`, QC_OFF: () => 'Hợp đồng không yêu cầu kiểm chất lượng.', QC_NOT_NEEDED: () => 'Mã hàng này không bắt buộc kiểm.',
    STORED: r => `${r.pallets} pallet vào ${r.cells.join(', ')}.`, XD_STAGED: r => `${r.pallets} pallet để ở khu chờ, không lên kệ. Còn được chờ ${r.left} giờ.`, XD_TO_RACK: r => `Chờ quá ${r.limit} giờ nên cất ${r.pallets} pallet lên kệ ngày ${dmy(r.on)}, tính thêm tiền lưu kho từ hôm đó.${r.kept ? ' Phí chuyển thẳng vẫn thu.' : ''}`, XD_REST_TO_RACK: r => `${r.pallets} pallet chưa giao đã hết giờ chờ, cất lên kệ ngày ${dmy(r.on)} và tính tiền lưu kho từ hôm đó.`,
    COUNT_MONTHLY: () => 'Mỗi tháng kho đếm riêng hàng của đối tác này.', COUNT_OFF: () => 'Chỉ kiểm chung theo dãy.', COUNT_ASK: () => 'Chưa có yêu cầu đếm riêng.', SERVICE_DONE: r => `Làm thêm ${num(r.hours)} giờ công${r.priced ? '' : s.t.fees.MONTH_FLAT ? ', đã gồm trong giá trọn gói' : '. Hợp đồng chưa ghi giá việc này nên chưa thu được'}.`, SERVICE_NONE: () => 'Không có việc làm thêm.', STEP_NOT_USED: () => 'Đối tác xin làm thêm nhưng hợp đồng ghi kho không nhận việc này.',
    PICK_DIRECT: r => `Đưa ${amt(r.units)} từ khu chờ sang xe giao.`, PICK_WHOLE: r => `Lấy nguyên pallet, ${amt(r.units)}.`, PICK_LOOSE: r => `Lấy lẻ ${amt(r.units)} cho ${num(r.orders)} đơn.`, PACKED: r => `Đóng gói và đếm lại ${num(r.orders)} đơn.`, PACK_NOT_NEEDED: () => 'Lấy đủ hàng là giao được.',
    HANDED: r => `Giao ${amt(r.units)}, kho và tài xế cùng ký. ${r.left ? `Còn ${amt(r.left)} trong kho.` : 'Kho không còn hàng của đối tác này.'}${r.pass ? ' Đối tác còn nợ, xuất theo phiếu ngoại lệ.' : ''}`,
    RETURN_DONE: r => `Nhận lại ${amt(r.good + r.broken)}. ${[r.good && `${amt(r.good)} đạt, nhập lại kho${r.onto ? ` trên pallet ${r.onto} còn sẵn, không tính thêm tiền lưu kho` : r.storage?.stay ? ` thành pallet mới, tính lưu kho từ ${dmy(r.storage.stay.in)}` : ''}`, r.broken && `${amt(r.broken)} hỏng, để khu cách ly`].filter(Boolean).join('; ')}.`, RETURN_OFF: () => s.v.returns ? 'Khách trả hàng nhưng hợp đồng ghi kho không nhận.' : 'Hợp đồng ghi kho không nhận hàng trả.', RETURN_NONE: () => 'Không có hàng trả.'
  };
  const DID = { DONE: ['Đã làm', 'g'], SKIP: ['Bỏ qua', 'n'], WARN: ['Cần chú ý', 'o'], STOP: ['Bị chặn', 'r'] };
  const hint = r => r.code === 'OUTBOUND_DEBT_HOLD' ? `Hợp đồng ghi giữ hàng khi còn nợ. Muốn xuất gấp thì ghi số ${unit()} vào ô phiếu ngoại lệ rồi chạy lại.` : r.code === 'EXCEPTION_OVER_MAX' ? `Phiếu cho ${amt(r.max)}, đơn cần ${amt(r.asked)}. Giảm số giao hoặc xin phiếu khác.` : r.code === 'STEP_WHOLE_PALLET_ONLY' ? `Giao tròn ${amt(it().uoms.pallet)} mỗi pallet, hoặc cho phép lấy lẻ ở phần 2.` : r.code === 'NO_LOCATION' ? s.t.fees.M2_MONTH ? `Diện tích thuê chỉ đủ ${num(TRIAL.cellsOf(s.t))} ô kệ, chuyến này có ${s.v.pallets} pallet. Thuê thêm m², hoặc ở phần 4 chọn hết ô thì ra kệ chung.` : 'Giảm số pallet rồi chạy lại.' : 'Sửa ở phần trên rồi chạy lại.';
  const bill = r => { const info = f => feeInfo(s.t, f);
    if (!store()) return r.ok ? `<p class="total"><span>Công ty trả tiền hàng</span><b>${dong(r.pay)}</b></p><p class="tip">${amt(s.v.pallets * it().uoms.pallet)} × 119.000 đ. Không thu phí kho.</p>` : '<p>Chưa nhận hàng nên chưa phát sinh tiền.</p>';
    return `${r.lines.length ? `<table class="stack"><thead><tr><th>Loại phí</th><th class="n">Số lượng</th><th class="n">Đơn giá</th><th class="n">Thành tiền</th></tr></thead><tbody>${r.lines.map(l => `<tr><td>${info(l.fee)[0]}</td><td class="n">${l.units ? l.fee === 'M2_MONTH' ? `${num(l.units)} m²` : '1 tháng' : `${num(l.qty)} ${info(l.fee)[2]}`}</td><td class="n">${l.included ? 'Đã gồm' : dong(l.rate)}</td><td class="n"><b>${dong(l.amount)}</b></td></tr>`).join('')}</tbody></table>` : '<p>Chưa phát sinh khoản nào.</p>'}
      ${r.free.length ? `<p class="tip">Kho đã làm mà hợp đồng không thu riêng: ${[...new Set(r.free)].map(k => RULES.stepDef(k).name.toLowerCase()).join('; ')}.</p>` : ''}
      ${TRIAL.gaps(s.t).length ? note('o', `${TRIAL.gaps(s.t).length} chỗ bước và phí chưa khớp`, 'Số tiền dưới đây có thể thiếu. Xem lời nhắc ở phần 3.') : ''}
      <p class="total"><span>Tổng tháng 01/2027</span><b>${dong(r.total)}</b></p><p class="tip">Chưa gồm VAT.${r.ok ? r.rows.find(x => x.code === 'HANDED')?.left ? ' Hàng còn trong kho thì tính tiền lưu kho tới hết tháng.' : '' : ' Lượt chạy dừng giữa chừng nên đây mới là phần đã làm.'}</p>`; };
  const result = () => { if (!s.done) return `<section class="sec" id="p-out"><h2>Kết quả</h2><p class="lead">Bấm Chạy thử để xem kho làm từng bước và cuối tháng thu bao nhiêu.</p></section>`;
    const r = TRIAL.run(s.t, s.v), t = RULES.typeOf(s.t.type), diff = TRIAL.changed(s.t), at = r.rows.length - 1;
    const all = store() ? TRIAL.compare(s.v) : [], top = Math.max(1, ...all.map(x => x.total));
    return `<section class="sec" id="p-out"><h2 id="p-res" tabindex="-1">${r.ok ? store() ? `Chạy xong, tháng này thu ${dong(r.total)}` : 'Nhận xong, không thu phí kho' : `Dừng ở bước ${RULES.stepDef(r.rows[at].key).name.toLowerCase()}`}</h2>
      ${r.ok ? '' : note('r', textOf(r.code), hint(r.rows[at].r || r))}
      <div class="rungrid pout"><ol class="ptrace">${r.rows.map(x => `<li class="${x.did}">${chip(DID[x.did])}<div><b>${RULES.stepDef(x.key).name}</b><span>${x.did === 'STOP' ? textOf(x.code) : SAY[x.code](x)}</span></div></li>`).join('')}</ol>
      <div class="pbill"><h3>${store() ? 'Bảng phí' : 'Tiền hàng'}</h3>${bill(r)}<h3>So với mẫu ${t.name}</h3>${diff.length ? `<table class="stack"><thead><tr><th>Mục đã sửa</th><th>Trong mẫu</th><th>Đối tác này</th></tr></thead><tbody>${diff.map(x => { const [a, b, c] = diffRow(x, s.t, t); return `<tr><td>${a}</td><td>${b}</td><td><b>${c}</b></td></tr>`; }).join('')}</tbody></table>` : '<p>Chưa sửa gì, đang dùng đúng mẫu.</p>'}</div></div></section>
      ${store() ? `<section class="sec"><h2>Vẫn chuyến hàng này, ký theo mẫu khác thì sao</h2><p class="lead">Cùng số pallet, số đơn và số ngày, tính theo giá của từng mẫu gốc.</p>${even()}<div class="runcmp">${all.map(x => `<div class="${x.type === s.t.type ? 'on' : ''}"><span><b>${x.name}</b>${x.ok ? '' : `<small>${textOf(x.code)}</small>`}</span><div><i style="width:${x.ok ? Math.max(1, x.total / top * 100) : 0}%"></i></div><b class="n">${x.ok ? dong(x.total) : 'Không chạy được'}</b></div>`).join('')}</div></section>` : ''}`; };

  // Một chuyến vài pallet thì thuê diện tích, trọn gói trông đắt. Nói rõ từ bao nhiêu pallet thì có lợi.
  const even = () => { const e = TRIAL.breakEven(); return note('b', `Thuê ${e.m2} m² rẻ hơn khi có từ ${e.areaFrom} pallet nằm cả tháng, trọn gói từ ${e.flatFrom} pallet`, `Chuyến thử này chỉ có ${s.v.pallets} pallet nên hai kiểu đó trông đắt. Gửi theo pallet hết ${dong(e.month)} một pallet mỗi tháng; thuê ${e.m2} m² hết ${dong(e.area)}, để được ${e.cells} pallet; trọn gói ${dong(e.flat)}, đã gồm mọi việc.`); };
  const body = () => `${types()}<section class="stage"><div class="pform"><div class="try runform">${steps()}</div><div class="pcol"><div class="try runform">${fees()}</div><div class="try runform">${policies()}</div></div><div class="try runform wide">${volume()}</div></div></section>${result()}`;
  const page = () => `<header class="ph"><div><h1>Thử một đối tác mới</h1><p>Chọn kiểu hợp tác, sửa vài chỗ theo thỏa thuận, rồi chạy một chuyến hàng. Mọi thay đổi làm ngay trên màn hình, không phải sửa phần mềm.</p></div></header><div id="partner">${body()}</div>
    <p class="cap pad" style="padding-top:20px">Đơn giá và tên hàng là dữ liệu mẫu. Kho chạy thử bắt đầu trống nên không đụng tới số liệu ở các màn hình khác. Trang này dùng cùng bộ quy tắc với các ca kiểm. Mẫu quản lý ở <a href="#ct-07">CT-07</a>, phiếu ngoại lệ ở <a href="#ct-08">CT-08</a>.</p>`;

  const redraw = id => { const el = document.querySelector('#partner'); if (!el) return; el.innerHTML = body(); save(); if (id) document.getElementById(id)?.focus({ preventScroll: true }); };
  // Đổi điều khoản hay khối lượng thì kết quả cũ không còn đúng, phải chạy lại
  const changed = id => { s.done = false; s.err = ''; redraw(id); };
  const swap = (type, id) => { s = fresh(type); add = null; msg = ''; ask = null; changed(id); };
  const CLICK = {
    type: b => { if (b.dataset.v === s.t.type) { ask = null; return redraw(b.id); } if (edits()) { ask = b.dataset.v; return redraw('p-ask'); } swap(b.dataset.v, b.id); },
    askYes: () => swap(ask, `p-type-${ask}`),
    askNo: () => { ask = null; redraw(`p-type-${s.t.type}`); },
    addFor: b => { const e = SEED.feeEventDefs.find(x => x.key === b.dataset.v), item = ['PICK', 'PACK'].includes(b.dataset.k); add = { name: `Phí ${item ? RULES.stepDef(b.dataset.k).name.toLowerCase() : e.name.toLowerCase()}`, event: e.key, per: item ? 'ITEM' : e.units[0], rate: item ? 1000 : 40000, when: { type: 'ALWAYS' } }; msg = ''; redraw('p-a-rate'); },
    step: b => { s.t.steps[b.dataset.k] = b.dataset.v; changed(b.id); },
    drop: b => { const f = s.t.otherFees.find(x => x.code === b.dataset.v); s.t.otherFees = s.t.otherFees.filter(x => x !== f); if (f.code === 'RETURN_IN') s.t.policy.rtFeeMode = 'NONE'; changed('p-add'); },
    dayFee: () => { s.t.fees.PALLET_DAY = RULES.typeOf('PALLET').fees.PALLET_DAY; changed(RATE_ID('PALLET_DAY').replace(/^/, 'p-')); },
    add: () => { add = { name: 'Phụ phí xe đến từ 18 giờ', event: 'RECEIVE', per: 'TRIP', rate: 150000, when: { type: 'AFTER_HOUR', n: 18 } }; msg = ''; redraw('p-a-name'); },
    addNo: () => { add = null; msg = ''; redraw('p-add'); },
    addOk: () => { const r = RULES.buildFee({ ...add, others: s.t.otherFees }); if (!r.ok) { msg = LABELS[r.code]; return redraw('p-a-name'); } s.t.otherFees.push(r.fee); Object.assign(s.t.policy, r.also || {}); add = null; msg = ''; changed('p-add'); },
    reset: () => { if (edits()) { ask = s.t.type; redraw('p-ask'); document.querySelector('.pask')?.scrollIntoView({ block: 'center' }); } else swap(s.t.type, 'p-run'); },
    run: () => { ask = null; const r = TRIAL.run(s.t, s.v); s.done = r.rows.length > 0; s.err = s.done ? '' : textOf(r.code); redraw(s.done ? null : 'p-run'); if (s.done) { const h = document.querySelector('#p-res'); h.focus({ preventScroll: true }); scrollTo(0, scrollY + h.getBoundingClientRect().top - 90); } }
  };
  const whole = x => x.value === '' ? NaN : Number(x.value);
  const change = e => { const x = e.target, id = x.id.slice(2);
    if (id.startsWith('a-')) { const k = id.slice(2), n = whole(x);
      if (k === 'name') add.name = x.value; else if (k === 'rate') add.rate = n; else if (k === 'n') add.when.n = n; else if (k === 'per') add.per = x.value;
      else if (k === 'event') { add.event = x.value; const u = SEED.feeEventDefs.find(y => y.key === x.value).units; if (!u.includes(add.per)) add.per = u[0]; }
      else add.when = x.value === 'ABOVE' ? { type: 'ABOVE', n: 1 } : x.value === 'AFTER_HOUR' ? { type: 'AFTER_HOUR', n: 18 } : { type: x.value };
      msg = ''; return redraw(x.id); }
    if (id === 'm2') s.t.rentedM2 = whole(x);
    else if (id.startsWith('rate-')) { const k = id.slice(5), f = s.t.otherFees.find(y => y.code === k); f ? f.rate = whole(x) : s.t.fees[k] = whole(x); }
    else if (id.startsWith('pol-')) { const k = id.slice(4), d = defOf(k), v = d.type === 'enum' ? x.value : whole(x); if (!RULES.validPolicyValue(d, v)) { s.done = false; s.err = LABELS.POLICY_VALUE_INVALID; return redraw(x.id); } s.t.policy[k] = v; if (k === 'overdueDebtMode' && v !== 'HOLD') s.v.pass = 0; }
    else if (id.startsWith('v-')) { const k = id.slice(2); s.v[k] = x.type === 'checkbox' ? x.checked : whole(x); if (k === 'debt' && !x.checked) s.v.pass = 0; }
    changed(x.id); };
  if (typeof document !== 'undefined') {
    document.addEventListener('click', e => { const b = e.target.closest('#partner [data-p]'); if (b) CLICK[b.dataset.p](b); });
    document.addEventListener('change', e => { if (e.target.closest('#partner')) change(e); });
  }
  return { page, state: () => s };
})();
