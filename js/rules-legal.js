// Quy tắc nghiệp vụ Mức pháp luật (CT-06), hàm thuần không sửa SEED.
// Phần tính mức đang dùng nằm ở policyOf và settingOn (rules-inbound.js), nên module nào cũng tự tuân theo mà không phải gọi thêm.
Object.assign(RULES, (() => {
  const no = (code, more) => ({ ok: false, code, ...more });
  const yes = (code, more) => ({ ok: true, code, ...more });
  const byCode = code => SEED.legalLimits.find(l => l.code === code);
  // Ba mục mà số 0 mang nghĩa riêng (không áp dụng, cuối tháng), nên không đặt giới hạn lớn nhỏ được
  const ZERO_MEANS = ['compApprovalAmount', 'ccSecondApprovalAmount', 'billCutoffDay'];
  // Mục nào chưa có trong phần mềm, hoặc phần mềm chưa đáp ứng được mức luật đòi, thì phải giao đội phần mềm
  function needsDev({ key, min, max }) {
    const def = RULES.policyDef(key);
    if (!def) return 'NOT_A_SETTING';
    if (def.type === 'list' || ZERO_MEANS.includes(key)) return 'NO_LIMIT_TYPE';
    return def.type !== 'enum' && ((min != null && min > def.max) || (max != null && max < def.min)) ? 'OUT_OF_RANGE' : null;
  }
  function validLimit({ key, min, max, only }) {
    const def = RULES.policyDef(key);
    if (def.type === 'enum') return min == null && max == null && Array.isArray(only) && only.length > 0 && only.length < Object.keys(def.options).length && only.every(v => def.options[v]);
    const good = v => v == null || (typeof v === 'number' && v >= 0 && (def.type !== 'int' || Number.isInteger(v)));
    return !only && (min != null || max != null) && good(min) && good(max) && !(min != null && max != null && min > max);
  }
  // Hai văn bản cùng có hiệu lực mà không giá trị nào thỏa cả hai
  function conflictOf(l, on) {
    const live = RULES.legalOn(l.key, on, on, RULES.approvedLimits(l.key).filter(x => x.code !== l.replaces));
    if (!live) return null;
    const all = RULES.strictest([...live.list, l]);
    return (all.min != null && all.max != null && all.min > all.max) || (all.only && !all.only.length) ? live.codes : null;
  }
  // Hợp đồng nào trái mức này, và từ ngày nào. Xét bản đang chạy, bản nháp và cả phụ lục sẽ có hiệu lực về sau.
  function legalImpact({ code, ...entry }) {
    const l = code ? byCode(code) : entry;
    if (!l) return no('LEGAL_NOT_FOUND');
    const def = RULES.policyDef(l.key), start = RULES.legalStart(l), list = [...RULES.approvedLimits(l.key).filter(x => x !== l), l];
    const broken = [], fit = [], follow = [];
    if (!def || !RULES.hasLimit(l)) return yes('OK', { from: start, broken, fit, follow, warehouse: null });
    const fix = (v, on) => RULES.withinLegal(v, RULES.legalOn(l.key, on, on, list), RULES.settingRaw(l.key, on));
    SEED.contracts.filter(c => RULES.policyFits(def, c.kind) && c.from <= (l.to || '9999-12-31') && RULES.activeEnd(c) >= start).forEach(c => {
      const days = [c.from > start ? c.from : start, ...(c.annexes || []).map(a => a.from).filter(d => d > start)];
      const own = days.map(d => [d, RULES.termsOn(c, d).policy[l.key]]).filter(([, v]) => v != null), bad = own.find(([d, v]) => fix(v, d) !== v);
      if (bad) broken.push({ contract: c.contract, value: bad[1], need: fix(bad[1], bad[0]), from: bad[0], ...(c.status === 'DRAFT' ? { draft: true } : {}) });
      else (own.length ? fit : follow).push(c.contract);
    });
    // Mức chung của kho, kể cả mức đã đặt lịch sau ngày luật bắt đầu
    const days = [start, ...SEED.warehouseSettings.filter(w => w.key === l.key && w.from > start).map(w => w.from)], raw = d => RULES.settingRaw(l.key, d), bad = days.find(d => fix(raw(d), d) !== raw(d));
    return yes('OK', { from: start, broken, fit, follow, warehouse: bad ? { value: raw(bad), need: fix(raw(bad), bad), from: bad } : null });
  }
  // Mọi hợp đồng còn phải làm phụ lục, gộp từ các văn bản đã duyệt
  const legalTodo = () => { const rows = SEED.legalLimits.filter(l => l.status === 'APPROVED').flatMap(l => legalImpact({ code: l.code }).broken.map(b => ({ ...b, legal: l.code, key: l.key }))); return yes('OK', { count: rows.length, contracts: rows.map(r => r.contract), rows }); };
  // CT-06: Pháp lý nhập giới hạn theo văn bản. repeal: luật cũ bị bãi bỏ mà không có mức mới.
  function setLegalLimit({ key, min, max, only, doc, file, from, to, scope, replaces, repeal = false, role, user, on = SEED.today }) {
    const stop = RULES.deny('legal.edit', { role, user, on });
    if (stop) return no(stop);
    if (!doc?.trim() || !file || !from) return no('LEGAL_DOC_REQUIRED');
    const old = replaces ? byCode(replaces) : null;
    if (replaces && !(old && old.key === key && old.status === 'APPROVED' && RULES.legalStart(old) < from)) return no('LEGAL_REPLACE_INVALID');
    if (repeal) return old ? yes('LEGAL_WAITING', { broken: [], ends: replaces }) : no('LEGAL_REPLACE_INVALID');
    const dev = needsDev({ key, min, max });
    if (dev) return no('LEGAL_NEEDS_DEV', { why: dev });
    if (!validLimit({ key, min, max, only }) || (to && to < from)) return no('LEGAL_LIMIT_INVALID');
    if (!['NEW', 'OPEN'].includes(scope)) return no('LEGAL_SCOPE_REQUIRED');
    const entry = { key, min, max, only, from, to, scope, replaces }, hit = conflictOf(entry, from);
    if (hit) return no('LEGAL_LIMIT_CONFLICT', { with: hit });
    const { broken, follow, warehouse } = legalImpact(entry);
    return yes('LEGAL_WAITING', { broken: broken.map(b => b.contract), follow, warehouse });
  }
  // Quản lý kho duyệt hoặc trả lại. Duyệt sau ngày hiệu lực thì áp dụng từ ngày duyệt, không tính lùi.
  function approveLegalLimit({ code, decision = 'APPROVE', reason, user, enteredBy, managerPresent = false, on = SEED.today }) {
    const stop = RULES.deny('legal.approve', { user, managerPresent, on });
    if (stop) return no(stop);
    const l = byCode(code);
    if (!l) return no('LEGAL_NOT_FOUND');
    if (l.status !== 'WAITING') return no('LEGAL_NOT_WAITING');
    if (user === (enteredBy || l.enteredBy)) return no('SOD_VIOLATION');
    if (decision === 'RETURN') return reason?.trim() ? yes('LEGAL_RETURNED') : no('REASON_REQUIRED');
    const done = { ...l, approvedOn: on }, from = RULES.legalStart(done), hit = conflictOf(done, from);
    if (hit) return no('LEGAL_LIMIT_CONFLICT', { with: hit });
    return yes('LEGAL_APPROVED', { from, late: from > l.from, broken: legalImpact(done).broken.map(b => b.contract) });
  }
  // Giới hạn đang áp dụng cho một chứng từ. approve: thử như thể văn bản đang chờ đã được duyệt.
  function legalLevel({ key, on = SEED.today, asOf, approve }) {
    const l = RULES.legalOn(key, on, asOf, approve ? [...RULES.approvedLimits(key), byCode(approve)] : undefined);
    return l ? yes('OK', { min: l.min, max: l.max, only: l.only, codes: l.codes }) : yes('LEGAL_NONE');
  }
  return { legalImpact, legalTodo, setLegalLimit, approveLegalLimit, legalLevel };
})());
