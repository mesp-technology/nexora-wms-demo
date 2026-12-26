// Quy tắc cho phần linh hoạt theo đối tác: mẫu hình thái và các bước (CT-07), phiếu ngoại lệ (CT-08), ghép phí từ các phần nhỏ (CT-04).
// Hàm thuần, không sửa SEED.
Object.assign(RULES, (() => {
  const no = (code, more) => ({ ok: false, code, ...more });
  const yes = (code, more) => ({ ok: true, code, ...more });
  const copy = x => JSON.parse(JSON.stringify(x));
  const LEVELS = ['REQUIRED', 'ON_DEMAND', 'OFF'];
  const contractOf = code => SEED.contracts.find(c => c.contract === code);
  const stepFits = (s, kind) => s.kind === 'BOTH' || s.kind === kind;
  // Bản của mẫu: bản mới nhất, hoặc đúng bản cũ mà hợp đồng đã chép
  const typeOf = (code, version) => { const t = SEED.partnerTypes.find(x => x.code === code); if (!t || version == null || t.version === version) return t || null; const o = t.old?.find(x => x.version === version); return o ? { ...t, ...o } : null; };

  // Mức của các bước có hợp lệ không. Bước khóa không hạ được; hàng mát không được bỏ kiểm chất lượng.
  function stepsProblem(steps, kind, items = {}) {
    for (const [key, level] of Object.entries(steps || {})) {
      const s = RULES.stepDef(key);
      if (!s || !stepFits(s, kind) || !LEVELS.includes(level)) return no('STEP_INVALID', { step: key });
      if (s.locked && level !== 'REQUIRED') return no('STEP_LOCKED', { step: key });
      const cool = key === 'QC' && level === 'OFF' && Object.keys(items).find(sku => RULES.item(sku)?.temp === 'COOL');
      if (cool) return no('STEP_QC_COOL', { sku: cool });
    }
    return null;
  }
  // CT-07: đặt mức của một bước trong hợp đồng còn là bản nháp. items: mã hàng đang soạn, chưa lưu.
  function setStep({ contract, step, level, role, items = {} }) {
    if (RULES.deny('contract.policy', { role })) return no('ROLE_NOT_ALLOWED');
    const c = contractOf(contract);
    if (!c) return no('CONTRACT_MISSING');
    if (c.status !== 'DRAFT') return no('CONTRACT_LOCKED');
    const bad = stepsProblem({ [step]: level }, c.kind, { ...c.items, ...items });
    if (bad) return bad;
    // Đổi bước vẫn lưu được. Hệ thống chỉ nêu chỗ phí và việc lệch nhau, Pháp lý quyết định.
    const gaps = c.kind === 'STORE' ? gapsOf({ ...c, steps: { ...c.steps, [step]: level } }, c.basis && typeOf(c.basis.type, c.basis.version)).filter(g => g.step === step || g.off?.includes(step)) : [];
    return yes('OK', { step, level, screen: RULES.stepDef(step).screen, gaps });
  }
  // Bước và phí có khớp nhau không.
  const levelIn = (t, key) => { const s = RULES.stepDef(key); return s.locked ? 'REQUIRED' : t.steps?.[key] || s.def; };
  const allIn = t => t.fees?.MONTH_FLAT > 0 && (t.policy?.flatFeeCovers ?? RULES.settingOn('flatFeeCovers')) === 'INCLUDED';
  const stepsOf = f => { const e = SEED.feeEventDefs.find(x => x.key === f.event); return e?.steps || (f.per === 'ITEM' && e?.itemSteps) || []; };
  // Cất kệ thì thu phí nhập; chuyển thẳng thì thu phí chuyển thẳng; mức khi cần thì có cả hai việc. Các bước khác: có khoản nào trả cho bước đó.
  const waysOf = t => ({ REQUIRED: [false], OFF: [true], ON_DEMAND: [true, false] })[levelIn(t, 'PUTAWAY')];
  const feeOfStep = (t, key, direct = false) => key === 'PUTAWAY' && !direct ? !!t.fees?.PALLET_IN || (t.otherFees || []).some(f => f.event === 'RECEIVE' && f.per === 'PALLET')
    : (t.otherFees || []).some(f => stepsOf(f).includes(key) || (key === 'PACK' && f.event === 'SHIP' && f.per === 'ORDER'));
  // Bước này làm mà hợp đồng không thu riêng
  const stepUnpaid = (t, key, direct) => !allIn(t) && !feeOfStep(t, key, direct);
  const RANK = { OFF: 0, ON_DEMAND: 1, REQUIRED: 2 };
  // Ba loại lệch: bước chưa có phí, phí không còn việc, phí gồm cả việc đã bỏ. Chỗ mẫu gốc đã chấp nhận thì không nhắc lại.
  function gapsOf(t, base) {
    const list = x => [
      ...SEED.flowSteps.filter(s => stepFits(s, 'STORE') && !s.locked && s.key !== 'BOOK').flatMap(s => s.key === 'PUTAWAY' ? waysOf(x).filter(d => stepUnpaid(x, s.key, d)).map(d => ({ code: 'STEP_NO_FEE', step: s.key, direct: d, level: levelIn(x, s.key) })) : levelIn(x, s.key) !== 'OFF' && stepUnpaid(x, s.key) ? [{ code: 'STEP_NO_FEE', step: s.key, level: levelIn(x, s.key) }] : []),
      ...(x.fees?.M2_MONTH && x.policy?.storageZoneMode === 'OVERFLOW' && !x.fees.PALLET_DAY ? [{ code: 'OVERFLOW_NO_FEE' }] : []),
      ...(x.otherFees || []).map(f => { const all = stepsOf(f), off = all.filter(k => k === 'PUTAWAY' ? levelIn(x, k) === 'REQUIRED' : levelIn(x, k) === 'OFF'); return off.length && { code: off.length === all.length ? 'FEE_NO_WORK' : 'FEE_PART_WORK', fee: f.code, name: f.name, off }; }).filter(Boolean)
    ];
    const known = base ? list(base) : [];
    return list(t).filter(g => !known.some(k => k.code === g.code && k.step === g.step && k.fee === g.fee && k.direct === g.direct && (g.step === 'PUTAWAY' || !g.level || RANK[k.level] >= RANK[g.level])));
  }
  // CT-07: xem trước chỗ lệch của một hợp đồng, hoặc của một mẫu khi thử đổi vài bước
  function feeGaps({ contract, type, steps = {}, policy = {}, on = SEED.today }) {
    const c = contract && contractOf(contract), base = c ? c.basis && typeOf(c.basis.type, c.basis.version) : typeOf(type), t = c ? RULES.termsOn(c, on) : base;
    if (!t) return no(contract ? 'CONTRACT_MISSING' : 'TYPE_NOT_FOUND');
    if (t.kind !== 'STORE') return no('CONTRACT_NOT_STORE');
    const bad = stepsProblem(steps, 'STORE', t.items);
    if (bad) return bad;
    const gaps = gapsOf({ ...t, steps: { ...t.steps, ...steps }, policy: { ...t.policy, ...policy } }, base);
    return yes(gaps.length ? 'FEE_GAPS' : 'FEE_MATCH', { gaps });
  }
  // CT-04: thuê diện tích thì được dành bao nhiêu ô kệ. Số ô mỗi 10 m² là mục cài đặt, hợp đồng đổi được.
  function rentedCells({ contract, terms, m2, on = SEED.today }) {
    const t = terms || (contractOf(contract) && RULES.termsOn(contractOf(contract), on));
    if (!t) return no('CONTRACT_MISSING');
    const area = m2 ?? t.rentedM2, per = t.policy?.cellsPer10m2 ?? RULES.settingOn('cellsPer10m2', on);
    if (!(area > 0)) return no('FEE_AREA_REQUIRED');
    return yes('OK', { m2: area, per, cells: Math.floor(area * per / 10) });
  }
  // CT-07: chép một mẫu sang hợp đồng nháp. Trả về phần được điền sẵn và những ô Pháp lý còn phải nhập.
  function applyType({ contract, type, role }) {
    if (RULES.deny('type.edit', { role })) return no('ROLE_NOT_ALLOWED');
    const c = contractOf(contract), t = typeOf(type);
    if (!c) return no('CONTRACT_MISSING');
    if (!t) return no('TYPE_NOT_FOUND');
    if (c.status !== 'DRAFT') return no('CONTRACT_LOCKED');
    if (t.kind !== c.kind) return no('TYPE_KIND_MISMATCH', { need: t.kind });
    const bad = stepsProblem(t.steps, t.kind, c.items);
    if (bad) return bad;
    const law = RULES.legalCheck(t.policy, c.from, c.to);
    if (law.stop) return law.stop;
    const ask = [...(Object.keys(c.items || {}).length ? [] : ['items']), ...(t.fees.M2_MONTH && !(c.rentedM2 > 0) ? ['rentedM2'] : [])];
    return yes('TYPE_APPLIED', { basis: { type, version: t.version }, ...copy({ fees: t.fees, otherFees: t.otherFees, policy: t.policy, steps: t.steps }), ask, ...law.notice });
  }
  // Số mục một hợp đồng có thể đặt: bước, chính sách và loại phí
  const sizeOf = kind => SEED.flowSteps.filter(s => stepFits(s, kind)).length + SEED.policyDefs.filter(d => RULES.policyFits(d, kind)).length;
  // So hai bản điều khoản, chỉ trả về chỗ khác. a là mẫu, b là hợp đồng.
  function termDiff(a, b, kind, on = SEED.today) {
    const rows = [], level = (t, s) => s.locked ? 'REQUIRED' : t.steps?.[s.key] || s.def, value = (t, d) => t.policy?.[d.key] ?? RULES.settingOn(d.key, on), same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
    SEED.flowSteps.filter(s => stepFits(s, kind)).forEach(s => { if (level(a, s) !== level(b, s)) rows.push({ group: 'STEP', key: s.key, from: level(a, s), to: level(b, s) }); });
    const own = t => Object.fromEntries((t.otherFees || []).map(f => [f.code, f.rate]));
    for (const [x, y] of [[a.fees || {}, b.fees || {}], [own(a), own(b)]]) for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (x[k] !== y[k]) rows.push({ group: 'FEE', key: k, from: x[k] ?? null, to: y[k] ?? null });
    SEED.policyDefs.filter(d => RULES.policyFits(d, kind)).forEach(d => { if (!same(value(a, d), value(b, d))) rows.push({ group: 'POLICY', key: d.key, from: value(a, d), to: value(b, d) }); });
    return rows;
  }
  // CT-07: hợp đồng khác mẫu ở đâu. So với đúng bản mẫu lúc soạn, không so với bản mới nhất.
  function diffType({ contract, on = SEED.today }) {
    const c = contractOf(contract);
    if (!c) return no('CONTRACT_MISSING');
    const t = c.basis && typeOf(c.basis.type, c.basis.version);
    if (!t) return yes('TYPE_NONE', { rows: [], count: 0 });
    const rows = termDiff(t, RULES.termsOn(c, on), c.kind, on), latest = typeOf(t.code).version;
    return yes('TYPE_DIFF', { type: t.code, version: c.basis.version, count: rows.length, of: sizeOf(c.kind), rows, ...(latest > c.basis.version ? { newer: latest } : {}) });
  }
  // CT-07: thêm hoặc sửa mẫu. Sửa thì ra bản mới, hợp đồng đã chép từ bản cũ giữ nguyên.
  function saveType({ code, name, kind, fees = {}, otherFees = [], policy = {}, steps = {}, role }) {
    if (RULES.deny('type.edit', { role })) return no('ROLE_NOT_ALLOWED');
    const t = typeOf(code);
    if (!/^[A-Z][A-Z0-9_]{1,19}$/.test(code || '') || !(name || t?.name)?.trim()) return no('TYPE_NAME_REQUIRED');
    const k = kind || t?.kind;
    if (!['BUY', 'STORE'].includes(k) || (t && t.kind !== k)) return no('TYPE_KIND_MISMATCH', { need: t?.kind || 'STORE' });
    const bad = stepsProblem(steps, k);
    if (bad) return bad;
    if (RULES.badPolicy(policy, k)) return no('POLICY_VALUE_INVALID');
    if ([...Object.values(fees), ...otherFees.map(f => f.rate)].some(v => !(v > 0)) || (k === 'BUY' && Object.keys(fees).length)) return no('FEE_INVALID');
    const kept = SEED.contracts.filter(c => c.basis?.type === code).map(c => c.contract);
    return yes('TYPE_SAVED', { version: t ? t.version + 1 : 1, kept });
  }

  // CT-04: khai một khoản phí từ bốn phần: việc phát sinh, đơn vị đếm, đơn giá, điều kiện
  const whenOk = w => !w || w.type === 'ALWAYS' || w.type === 'OFF_DAY' || (w.type === 'ABOVE' && Number.isInteger(w.n) && w.n > 0) || (w.type === 'AFTER_HOUR' && Number.isInteger(w.n) && w.n >= 0 && w.n <= 23);
  const sameWhen = (a, b) => (a?.type || 'ALWAYS') === (b?.type || 'ALWAYS') && (a?.n ?? null) === (b?.n ?? null);
  function buildFee({ name, event, per, rate, when, others = [] }) {
    if (!name?.trim()) return no('FEE_NAME_REQUIRED');
    const e = SEED.feeEventDefs.find(x => x.key === event);
    if (!e) return no('FEE_EVENT_INVALID');
    if (!e.units.includes(per)) return no('FEE_UNIT_INVALID', { units: e.units });
    if (!(rate > 0)) return no('FEE_INVALID');
    if (!whenOk(when)) return no('FEE_WHEN_INVALID');
    // Hàng trả chỉ thu một lần cho mỗi phiếu nên không khai thêm khoản thứ hai; các việc khác được khai nhiều khoản, miễn là khác cách tính
    const twin = others.find(f => (e.code && f.code === e.code) || (f.event === event && f.per === per && sameWhen(f.when, when)));
    if (twin) return no('FEE_DUPLICATED', { by: twin.code, name: twin.name });
    let k = 1; while (others.some(f => f.code === `EXTRA_${k}`)) k++;
    const [unit, qtyUnit] = SEED.feeUnitDefs[per];
    return yes('OK', { fee: { code: e.code || `EXTRA_${k}`, name: name.trim(), event, per, unit, qtyUnit, rate, ...(when && when.type !== 'ALWAYS' ? { when } : {}) }, ...(e.sets ? { also: e.sets } : {}) });
  }
  function composeFee({ contract, role, ...fee }) {
    if (RULES.deny('contract.fees', { role })) return no('ROLE_NOT_ALLOWED');
    const c = contractOf(contract);
    if (!c) return no('CONTRACT_MISSING');
    if (c.kind !== 'STORE') return no('CONTRACT_NOT_STORE');
    if (c.status !== 'DRAFT') return no('CONTRACT_LOCKED');
    return buildFee({ ...fee, others: c.otherFees || [] });
  }
  // Số lượng tính tiền của một khoản. work: khối lượng đã làm theo từng đơn vị đếm, hour: giờ làm.
  function feeQty(fee, work, on = SEED.today) {
    const n = work[fee.per] || 0, w = fee.when;
    if (!w || w.type === 'ALWAYS') return n;
    if (w.type === 'ABOVE') return Math.max(0, n - w.n);
    if (w.type === 'AFTER_HOUR') return (work.hour ?? 0) >= w.n ? n : 0;
    return RULES.isWorkDay(on) ? 0 : n;
  }
  const feesOf = (fees, event, work, on) => (fees || []).filter(f => f.event === event).map(f => ({ code: f.code, name: f.name, qty: feeQty(f, work, on), rate: f.rate })).filter(l => l.qty > 0).map(l => ({ ...l, amount: l.qty * l.rate }));
  function eventFees({ supplier, event, work, on = SEED.today }) {
    const c = RULES.termOn(supplier, on, 'STORE') || RULES.latestContract(supplier, on);
    return c ? feesOf(RULES.termsOn(c, on).otherFees, event, work, on) : [];
  }
  // Tính thử một khoản với khối lượng cụ thể, dùng trên màn hình khai phí
  function feeTry({ work, on = SEED.today, ...fee }) {
    const r = buildFee(fee);
    if (!r.ok) return r;
    const qty = feeQty(r.fee, work, on);
    return yes('OK', { qty, amount: qty * fee.rate });
  }

  // Hàng chuyển thẳng nằm ở khu chờ quá số giờ cho phép thì phải cất lên kệ và bắt đầu tính tiền lưu kho.
  // Phí chuyển thẳng và phụ phí đã phát sinh khi nhận hàng vẫn thu. Phí này thay cho phí nhập và phí xuất nên không thu thêm hai khoản đó.
  // type: xét theo điều khoản của một mẫu khi đối tác chưa có hợp đồng
  function crossDock({ supplier, type, hours, on = SEED.today }) {
    const t = type && typeOf(type);
    if (type && !t) return no('TYPE_NOT_FOUND');
    const c = t ? { contract: null, from: t.from, policy: t.policy, steps: t.steps } : RULES.termOn(supplier, on, 'STORE');
    if (!c) return no('CONTRACT_MISSING');
    if (RULES.stepOf(c, 'PUTAWAY', on) === 'REQUIRED') return no('XD_NOT_IN_CONTRACT', { contract: c.contract });
    const limit = RULES.policyOf(c, 'crossDockHours', on).value;
    if (!(hours >= 0)) return no('QTY_NOT_INTEGER');
    return hours <= limit ? yes('XD_STAGED', { left: limit - hours }) : yes('XD_TO_RACK', { limit, over: hours - limit });
  }

  // CT-08: phiếu ngoại lệ. unit: đơn vị của số tối đa. approvals: các quyền phải duyệt đủ.
  const KINDS = {
    DEBT: { approvals: ['exception.approve', 'exception.debt'], key: 'overdueDebtMode' },
    OVER: { approvals: ['exception.approve'], key: 'overTolerancePct' },
    LATE: { approvals: ['exception.approve'], key: 'lateMinutes' }
  };
  // Những việc thuộc quy tắc cứng: có xin cũng không mở
  const HARD = ['EXPIRED', 'RECALLED', 'UNSIGNED', 'MIXED_OWNER', 'CLOSED_DOC'];
  const usedQty = (x, skip) => x.used.filter(u => u.order !== skip).reduce((a, u) => a + u.qty, 0);
  const lackOf = x => KINDS[x.kind].approvals.filter(k => !x.approvals.some(a => a.key === k));
  const exceptionOf = code => SEED.exceptions.find(x => x.code === code);
  const stateOf = (x, on = SEED.today) => ['REJECTED', 'REVOKED'].includes(x.status) ? x.status : x.kind !== 'LATE' && usedQty(x) >= x.max ? 'USED' : on > x.until ? 'EXPIRED' : lackOf(x).length ? 'WAITING' : 'APPROVED';
  function exceptionState({ code, on = SEED.today }) {
    const x = exceptionOf(code);
    return x ? yes('OK', { state: stateOf(x, on), lack: lackOf(x), left: x.max - usedQty(x) }) : no('EXCEPTION_NOT_FOUND');
  }
  // Phiếu có mở được cho lần này không: đúng việc, đúng chứng từ, đúng mã hàng, còn số lượng, còn hạn và đủ người duyệt
  function exceptionCheck({ code, kind, owner, doc, sku, qty = 0, order, on = SEED.today }) {
    const x = exceptionOf(code);
    if (!x) return no('EXCEPTION_NOT_FOUND');
    if (x.kind !== kind || (owner && x.owner !== owner) || (doc && x.doc !== doc) || (x.sku && x.sku !== sku)) return no('EXCEPTION_WRONG_DOC', { doc: x.doc, ...(x.sku ? { sku: x.sku } : {}) });
    if (['REJECTED', 'REVOKED'].includes(x.status)) return no('EXCEPTION_NOT_APPROVED', { status: x.status });
    if (on < x.from || on > x.until) return no('EXCEPTION_EXPIRED', { until: x.until });
    const lack = lackOf(x);
    if (lack.length) return no('EXCEPTION_NOT_APPROVED', { lack });
    const left = x.max - (x.kind === 'LATE' ? 0 : usedQty(x, order));
    return qty > left ? no('EXCEPTION_OVER_MAX', { max: x.max, left, asked: qty }) : yes('OK', { max: x.max, left: left - (x.kind === 'LATE' ? 0 : qty) });
  }
  // Lập phiếu. Luật vẫn đứng trên: việc nào luật không cho thì phiếu cũng không lập được.
  // picked: hàng đã lấy cho chứng từ này thì mới tới hạn nợ, máy chủ tính; số này không còn nằm trong phần xuất được.
  function requestException({ kind, owner = 'OWN', doc, sku, max, picked = 0, reason, from = SEED.today, until, consent, consentVia = 'EMAIL', role, user, on = SEED.today }) {
    const stop = RULES.deny('exception.request', { role, user, on });
    if (stop) return no(stop);
    if (HARD.includes(kind)) return no('EXCEPTION_HARD_RULE', { kind });
    const k = KINDS[kind];
    if (!k) return no('EXCEPTION_KIND_INVALID');
    if (!doc?.trim()) return no('EXCEPTION_DOC_REQUIRED');
    if (!reason?.trim()) return no('REASON_REQUIRED');
    if (!Number.isInteger(max) || max <= 0) return no('QTY_NOT_INTEGER');
    const days = RULES.settingOn('exceptionMaxDays', on);
    if (!until || until < from || from < on || RULES.daysLeft(until, from) + 1 > days) return no('EXCEPTION_TOO_LONG', { days });
    const limit = RULES.legalOn(k.key, from);
    if (kind === 'DEBT') {
      if (!RULES.item(sku)) return no('ITEM_UNKNOWN');
      if (!RULES.debtHold({ owner, on })) return no('EXCEPTION_NOT_NEEDED');
      const free = SEED.inventory.filter(r => r.owner === owner && r.sku === sku).reduce((a, r) => a + RULES.availOf(r, on), 0) + picked;
      if (max > free) return no('EXCEPTION_OVER_STOCK', { free });
      if (limit?.only && !limit.only.includes('ALLOW')) return no('LEGAL_LIMIT_BREACH', { key: k.key, legal: limit.codes[0] });
    } else {
      const a = RULES.asnOf(doc);
      if (!a) return no('ASN_NOT_FOUND');
      const line = kind === 'OVER' && a.lines.find(l => l.sku === sku);
      if (kind === 'OVER' && !line) return no('ITEM_NOT_ON_ASN');
      if (limit?.max != null && (kind === 'LATE' ? max : max / line.expectedBase * 100) > limit.max) return no('LEGAL_LIMIT_BREACH', { key: k.key, legal: limit.codes[0] });
      // Hàng gửi giao dư là hàng của người khác: hợp đồng đòi chủ hàng đồng ý thì phiếu ngoại lệ không thay được
      const lack = kind === 'OVER' && a.kind === 'STORE' && RULES.ownerConsent({ supplier: a.supplier, on, consent, consentVia });
      if (lack) return no(lack);
    }
    return yes('EXCEPTION_WAITING', { status: 'WAITING', need: k.approvals });
  }
  // Duyệt hoặc từ chối. Phiếu về tiền nợ cần cả Quản lý kho và Kế toán trưởng, ai duyệt trước cũng được.
  function approveException({ code, decision = 'APPROVE', reason, user, managerPresent = false, on = SEED.today }) {
    const x = exceptionOf(code);
    if (!x) return no('EXCEPTION_NOT_FOUND');
    const mine = KINDS[x.kind].approvals.map(k => ({ k, stop: RULES.deny(k, { user, managerPresent, on }) })), can = mine.filter(m => !m.stop).map(m => m.k);
    if (!can.length) return no(mine.some(m => m.stop === 'MANAGER_PRIORITY') ? 'MANAGER_PRIORITY' : 'ROLE_NOT_ALLOWED');
    const state = stateOf(x, on);
    if (state !== 'WAITING') return no(state === 'EXPIRED' ? 'EXCEPTION_EXPIRED' : 'EXCEPTION_NOT_WAITING', { state });
    if (user === x.by || x.approvals.some(a => a.by === user)) return no('SOD_VIOLATION');
    if (decision === 'REJECT') return reason?.trim() ? yes('EXCEPTION_REJECTED', { status: 'REJECTED' }) : no('REASON_REQUIRED');
    const key = can.find(k => lackOf(x).includes(k));
    if (!key) return no('EXCEPTION_NOT_WAITING', { state });
    const lack = lackOf(x).filter(k => k !== key);
    return yes(lack.length ? 'EXCEPTION_HALF' : 'EXCEPTION_APPROVED', { status: lack.length ? 'WAITING' : 'APPROVED', lack });
  }
  // Thu hồi phiếu chưa dùng hết: phần đã xuất giữ nguyên, phần còn lại khóa ngay
  function revokeException({ code, reason, user, managerPresent = false, on = SEED.today }) {
    const stop = RULES.deny('exception.approve', { user, managerPresent, on });
    if (stop) return no(stop);
    const x = exceptionOf(code);
    if (!x) return no('EXCEPTION_NOT_FOUND');
    if (!['WAITING', 'APPROVED'].includes(stateOf(x, on))) return no('EXCEPTION_NOT_WAITING', { state: stateOf(x, on) });
    if (!reason?.trim()) return no('REASON_REQUIRED');
    return yes('EXCEPTION_REVOKED', { status: 'REVOKED', used: usedQty(x), closed: x.max - usedQty(x) });
  }
  // Phiếu hết hạn khi hàng đã lấy mà chưa giao: gia hạn cho đúng số đã lấy. picked: số đã lấy, máy chủ tính. approvals: các lượt đã duyệt lần gia hạn này.
  // Không gia hạn thì hủy đơn và quét trả hàng về kệ.
  function extendException({ code, picked, until, reason, user, approvals = [], managerPresent = false, on = SEED.today }) {
    const x = exceptionOf(code);
    if (!x) return no('EXCEPTION_NOT_FOUND');
    const need = KINDS[x.kind].approvals, mine = need.map(k => ({ k, stop: RULES.deny(k, { user, managerPresent, on }) })), can = mine.filter(m => !m.stop).map(m => m.k);
    if (!can.length) return no(mine.some(m => m.stop === 'MANAGER_PRIORITY') ? 'MANAGER_PRIORITY' : 'ROLE_NOT_ALLOWED');
    if (['REJECTED', 'REVOKED'].includes(x.status) || lackOf(x).length) return no('EXCEPTION_NOT_APPROVED');
    if (!Number.isInteger(picked) || picked < 0) return no('QTY_NOT_INTEGER');
    if (!picked) return no('EXCEPTION_NOTHING_PICKED');
    if (picked > x.max - usedQty(x)) return no('EXCEPTION_OVER_MAX', { max: x.max, left: x.max - usedQty(x), asked: picked });
    if (!reason?.trim()) return no('REASON_REQUIRED');
    const days = RULES.settingOn('exceptionMaxDays', on);
    if (!until || until < on || until <= x.until || RULES.daysLeft(until, on) + 1 > days) return no('EXCEPTION_TOO_LONG', { days });
    if (user === x.by || approvals.some(a => a.by === user)) return no('SOD_VIOLATION');
    const lack = need.filter(k => !approvals.some(a => a.key === k)), key = can.find(k => lack.includes(k));
    if (!key) return no('EXCEPTION_NOT_WAITING');
    const left = lack.filter(k => k !== key);
    return yes(left.length ? 'EXCEPTION_HALF' : 'EXCEPTION_EXTENDED', { until, max: picked, lack: left });
  }
  return { typeOf, stepFits, stepsProblem, setStep, gapsOf, stepUnpaid, feeGaps, rentedCells, extendException, applyType, termDiff, sizeOf, diffType, saveType, buildFee, composeFee, feeQty, feesOf, eventFees, feeTry, crossDock, exceptionState, exceptionCheck, requestException, approveException, revokeException, EXCEPTION_KINDS: KINDS };
})());
