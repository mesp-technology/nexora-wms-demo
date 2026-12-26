// Quy tắc nghiệp vụ module Quản trị (AD-01 đến AD-03), hàm thuần không sửa SEED.
Object.assign(RULES, (() => {
  const no = (code, more) => ({ ok: false, code, ...more });
  const yes = (code, more) => ({ ok: true, code, ...more });
  const roleOf = id => SEED.users.find(u => u.id === id)?.role;

  // Đổi mức chung thì hợp đồng nào đổi theo, hợp đồng nào giữ mức riêng. Chỉ tính hợp đồng còn hiệu lực vào ngày bắt đầu.
  function settingImpact({ key, from }) {
    const def = RULES.policyDef(key);
    if (!def) return no('SETTING_FIXED');
    const list = def.level === 'WAREHOUSE' ? [] : RULES.activeContracts(from).filter(c => RULES.policyFits(def, c.kind));
    const own = c => RULES.policyOf(c, key, from).own;
    return yes('OK', { follow: list.filter(c => !own(c)).map(c => c.contract), keep: list.filter(own).map(c => c.contract) });
  }
  // AD-01: đặt mức chung. Sớm nhất là ngày mai, để phiếu đang làm trong ngày không đổi cách tính giữa chừng.
  function setWarehouseSetting({ key, value, from, role, managerPresent = false, on = SEED.today }) {
    const stop = RULES.deny('settings.edit', { role, managerPresent, on });
    if (stop) return no(stop);
    const def = RULES.policyDef(key);
    if (!def) return no('SETTING_FIXED');
    if (value == null || !RULES.validPolicyValue(def, value)) return no('POLICY_VALUE_INVALID');
    if (!from || from <= on) return no('SETTING_BACKDATED');
    const law = RULES.legalCheck({ [key]: value }, from);
    if (law.stop) return law.stop;
    const { follow, keep } = settingImpact({ key, from });
    return yes('SETTING_SCHEDULED', { key, before: RULES.settingOn(key, on), after: value, from, follow, keep, ...law.notice });
  }
  const readSetting = ({ key, on }) => { const row = RULES.settingRow(key, on); const value = RULES.settingOn(key, on), raw = RULES.settingRaw(key, on), limit = RULES.legalOn(key, on); return yes('OK', { value, from: row?.from || null, ...(value !== raw ? { source: 'LEGAL', raw, legal: limit.codes[0] } : {}) }); };
  // Mức một đối tác đang dùng, kèm nguồn: văn bản luật nào, hợp đồng nào, hay mức chung của kho
  const effective = ({ supplier, kind, key, on = SEED.today }) => { const p = RULES.policyOf(RULES.termOn(supplier, on, kind), key, on); return yes('OK', { value: p.value, source: p.source, ...(p.source === 'CONTRACT' ? { contract: p.contract } : p.source === 'LEGAL' ? { legal: p.legal, raw: p.raw } : {}) }); };

  // AD-01: bật tắt module theo kho
  const modOf = id => SEED.modules.find(m => m.id === id);
  // Đơn, phiếu còn dở của một module; còn dở thì chưa tắt được
  const openDocs = id => id === 'OU' ? SEED.outboundOrders.filter(o => !['SHIPPED', 'CANCELLED'].includes(o.status)).length
    : id === 'CC' ? SEED.cycleCounts.filter(c => !['CLOSED', 'CANCELLED'].includes(c.status)).length
    : id === 'TR' ? SEED.transfers.filter(t => !['DONE', 'CANCELLED'].includes(t.status)).length
    : id === 'RT' ? SEED.returns.filter(r => !['RESTOCKED', 'SHIPPED_BACK', 'CLOSED', 'CANCELLED'].includes(r.status)).length
    : id === 'PT' ? SEED.portalConsents.filter(c => c.status === 'WAITING').length + SEED.portalRequests.filter(r => r.status === 'PENDING_REVIEW').length
    : id === 'BI' ? SEED.bills.filter(b => b.status !== 'CLOSED').length
    : id === 'IG' ? SEED.excelLogs.filter(l => ['QUEUED', 'RUNNING'].includes(l.status)).length : 0;
  function setModule({ module, on, role, enabled = SEED.warehouseModules[SEED.warehouse.code] }) {
    const stop = RULES.deny('modules.edit', { role });
    if (stop) return no(stop);
    const m = modOf(module);
    if (!m) return no('MODULE_UNKNOWN');
    if (on) { const lack = m.needs.filter(x => !enabled.includes(x)); return lack.length ? no('MODULE_DEP_OFF', { lack }) : yes('OK', { enabled: [...new Set([...enabled, module])] }); }
    if (m.core) return no('MODULE_CORE');
    const users = SEED.modules.filter(x => enabled.includes(x.id) && x.needs.includes(module)).map(x => x.id);
    if (users.length) return no('MODULE_NEEDED', { by: users });
    if (openDocs(module)) return no('MODULE_IN_USE', { open: openDocs(module) });
    return yes('OK', { enabled: enabled.filter(x => x !== module) });
  }
  // Menu của một vai trò: module kho đã bật và vai trò có quyền xem
  const menuFor = ({ role, enabled }) => yes('OK', { modules: SEED.modules.map(m => m.id).filter(m => seesModule(role, m, enabled)) });

  // AD-02: thêm hoặc bớt một quyền của vai trò
  function setPermission({ key, target, grant, role }) {
    const stop = RULES.deny('permissions.edit', { role });
    if (stop) return no(stop);
    const p = RULES.permOf(key);
    if (!p) return no('SETTING_FIXED');
    if (!ROLES.some(r => r[0] === target)) return no('ROLE_UNKNOWN');
    const screen = SCREENS.find(s => s.id === p.screen);
    if (grant && screen && !screen.roles.includes(target)) return no('ROLE_NOT_ON_SCREEN', { role: target, screen: screen.id });
    const roles = grant ? [...new Set([...p.roles, target])] : p.roles.filter(r => r !== target);
    // Quyền đổi quyền luôn ở Quản trị hệ thống, để không ai tự khóa mình khỏi màn hình này
    if (key === 'permissions.edit' && !roles.includes('ADMIN')) return no('PERMISSION_LAST_ROLE');
    return roles.length ? yes('OK', { roles }) : no('PERMISSION_LAST_ROLE');
  }
  // AD-02: giao một số việc của mình cho người khác trong vài ngày
  function delegate({ from, to, perms = [], start, end, by, on = SEED.today }) {
    if (by !== from && roleOf(by) !== 'ADMIN') return no('ROLE_NOT_ALLOWED');
    if (from === to || !roleOf(to)) return no('DELEGATION_PERSON_INVALID');
    if (!start || !end || start < on || end < start) return no('DELEGATION_DATE_INVALID');
    const lack = perms.find(k => !RULES.permOf(k)?.roles.some(r => RULES.rolesOf(from).includes(r)));
    if (!perms.length || lack) return no('DELEGATION_NOT_OWNED', lack ? { perm: lack } : {});
    return yes('OK', { perms, start, end });
  }
  // Một người có được làm việc này vào ngày đó không, và nhờ đâu mà được
  function canDo({ user, perm, on = SEED.today, managerPresent = false, createdBy, warehouse }) {
    const stop = RULES.deny(perm, { user, managerPresent, on, warehouse });
    if (stop) return no(stop);
    if (RULES.permOf(perm).type === 'APPROVE' && createdBy === user) return no('SOD_VIOLATION');
    return yes('OK', { via: RULES.permOf(perm).roles.some(r => RULES.rolesOf(user).includes(r)) ? 'ROLE' : 'DELEGATION' });
  }
  // AD-03: bộ phận quyết định người đó được nhận vai trò nào, mở phần mềm thấy gì trước và có thấy số tiền không
  const deptOf = code => SEED.departments.find(d => d.code === code), userOf = id => SEED.users.find(u => u.id === id);
  // Hai vai trò mà kho lúc nào cũng phải còn người giữ
  const KEY_ROLES = ['MANAGER', 'ADMIN'];
  const lastHolder = (user, keep = []) => KEY_ROLES.find(r => RULES.rolesOf(user).includes(r) && !keep.includes(r) && !SEED.users.some(u => u.id !== user && RULES.rolesOf(u.id).includes(r)));
  // Việc còn dở mà chỉ vai trò này làm tiếp được: bảng phí chưa chốt do người này lập
  const openWork = user => SEED.bills.filter(b => b.by === user && b.status !== 'CLOSED').map(b => b.code);
  const revoked = user => SEED.delegations.filter(d => (d.from === user || d.to === user) && d.end >= SEED.today).map(d => d.code);
  // Thêm người mới, hoặc đổi bộ phận và vai trò của người đang có. Vai trò đầu tiên là vai trò chính.
  function assignUser({ user, dept, roles = [], handoverTo, role }) {
    const stop = RULES.deny('users.edit', { role });
    if (stop) return no(stop);
    const d = deptOf(dept);
    if (!d) return no('DEPT_UNKNOWN');
    if (!roles.length) return no('USER_ROLE_REQUIRED');
    const out = roles.find(r => !d.roles.includes(r));
    if (out) return no('ROLE_NOT_IN_DEPT', { role: out });
    const old = RULES.rolesOf(user), moving = userOf(user) && userOf(user).dept !== dept, last = lastHolder(user, roles);
    if (last) return no('LAST_KEY_USER', { role: last });
    const lost = old.filter(r => !roles.includes(r)), work = lost.length ? openWork(user) : [];
    if (work.length && !validHandover(user, handoverTo)) return no('USER_HAS_OPEN_WORK', { open: work.length });
    return yes('OK', { added: roles.filter(r => !old.includes(r)), removed: lost, ...(moving ? { revoked: revoked(user) } : {}) });
  }
  const validHandover = (user, to) => !!to && to !== user && !!userOf(to) && userOf(to).dept === userOf(user).dept;
  // Khóa tài khoản khi nghỉ việc. Lịch sử thao tác giữ nguyên tên người cũ.
  function lockUser({ user, handoverTo, role }) {
    const stop = RULES.deny('users.edit', { role });
    if (stop) return no(stop);
    if (!userOf(user)) return no('USER_UNKNOWN');
    const last = lastHolder(user), work = openWork(user);
    if (last) return no('LAST_KEY_USER', { role: last });
    if (work.length && !validHandover(user, handoverTo)) return no('USER_HAS_OPEN_WORK', { open: work.length });
    return yes('USER_LOCKED', { revoked: revoked(user), moved: work.length });
  }
  // Tạo hoặc sửa bộ phận. users: danh sách người dùng để thử tình huống khác.
  function setDepartment({ code, name, roles = [], home = {}, role }) {
    const stop = RULES.deny('departments.edit', { role });
    if (stop) return no(stop);
    if (!code?.trim() || !name?.trim()) return no('DEPT_NAME_REQUIRED');
    if (!roles.length || roles.some(r => !SEED.departments.some(d => d.roles.includes(r)))) return no('DEPT_ROLE_INVALID');
    const users = SEED.users.filter(u => u.dept === code && RULES.rolesOf(u.id).some(r => !roles.includes(r))).map(u => u.id);
    if (users.length) return no('DEPT_ROLE_IN_USE', { users });
    // Màn hình mở đầu phải là màn hình mà vai trò đó được dùng
    const bad = roles.find(r => !SCREENS.some(s => s.id === home[r] && s.roles.includes(r)));
    return bad ? no('DEPT_HOME_INVALID', { role: bad }) : yes('OK', { isNew: !deptOf(code) });
  }
  // Những gì một người thấy khi đăng nhập: màn hình mở đầu, menu cộng từ mọi vai trò, có thấy số tiền không
  function landing({ user, enabled }) {
    const u = userOf(user);
    if (!u) return no('USER_UNKNOWN');
    const d = deptOf(u.dept), roles = RULES.rolesOf(user);
    return yes('OK', { home: d.home[u.role], modules: SEED.modules.map(m => m.id).filter(m => roles.some(r => seesModule(r, m, enabled))), money: d.money });
  }
  // Bộ phận không được thấy tiền thì máy chủ bỏ hẳn các trường giá và số tiền khỏi kết quả, không chỉ ẩn trên màn hình
  // Có user thì xét bộ phận của người đó, chỉ có role thì xét bộ phận được cấp vai trò đó
  const seesMoney = ({ user, role }) => !!(user ? deptOf(userOf(user)?.dept) : SEED.departments.find(d => d.roles.includes(role)))?.money;
  // Response schema là nguồn duy nhất: trường không được khai báo hoặc có money=true đều không trả cho người không được xem tiền.
  const visible = (data, schema) => {
    if (Array.isArray(data)) return data.map(x => visible(x, schema?.items || schema));
    if (!data || typeof data !== 'object') return data;
    const fields = schema?.fields || {};
    return Object.fromEntries(Object.entries(data).filter(([k]) => fields[k] && !fields[k].money).map(([k, v]) => [k, visible(v, fields[k])]));
  };
  const viewAs = ({ user, data, schema }) => {
    if (!userOf(user)) return no('USER_UNKNOWN');
    if (seesMoney({ user })) return yes('OK', { data });
    return schema?.fields ? yes('OK', { data: visible(data, schema) }) : no('MONEY_SCHEMA_REQUIRED');
  };
  return { assignUser, lockUser, setDepartment, landing, seesMoney, viewAs, settingImpact, setWarehouseSetting, readSetting, effective, setModule, menuFor, setPermission, delegate, canDo };
})());
