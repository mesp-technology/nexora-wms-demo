// Kiểm catalog: node tools/check.cjs — chạy toàn bộ data test và soát liên kết giữa màn hình, quy tắc, story, ca kiểm.
const fs = require('fs'), vm = require('vm'), path = require('path');
const js = f => fs.readFileSync(path.join(__dirname, '../js', f), 'utf8');
const ctx = vm.createContext({ console });
vm.runInContext(['seed.js', 'seed-flex.js', 'rules-inbound.js', 'rules-inventory.js', 'rules-outbound.js', 'rules-billing.js', 'rules-cyclecount.js', 'rules-master.js', 'rules-ops.js', 'rules-edge.js', 'rules-admin.js', 'rules-legal.js', 'rules-flex.js', 'rules-trip.js', 'rules-leftover.js', 'rules-run.js', 'rules-trial.js', 'data-core.js', 'data-inbound.js', 'data-contract.js', 'data-legal.js', 'data-flex.js', 'data-inventory.js', 'data-outbound.js', 'data-trip.js', 'data-leftover.js', 'data-billing.js', 'data-cyclecount.js', 'data-master.js', 'data-ops.js', 'data-edge.js', 'data-admin.js', 'data-uat.js', 'openapi.js'].map(js).join('\n') + '\n;globalThis.X={RUN,TRIAL,SEED,RULES,RULES_IN,TESTS,SCREENS,LABELS,DECISIONS_OPEN,FLOW,MATRIX,MODULES,ROLES,ACTIONS,seesModule,runTest,STOCK_STATUS,DECISION_LABEL,DSC_LABEL,ruleCode,UAT_GROUPS,UAT_SCENARIOS,UAT_FEEDBACK_FIELDS,UAT_EXIT,OPENAPI,OPENAPI_ENDPOINTS};', ctx);
const X = ctx.X, bad = [], must = (c, m) => c || bad.push(m);
let n = 0;
for (const t of X.TESTS) {
  const { r, pass } = X.runTest(t); pass ? n++ : bad.push(`${t.id} sai: ${JSON.stringify(r)}`);
  must(X.LABELS[r.code], `${t.id}: mã ${r.code} chưa có câu thông báo`);
  const s = X.SCREENS.find(s => s.id === t.screen);
  must(s, `${t.id}: không có màn hình`);
  t.br.forEach(b => must(s.rules.includes(b), `${t.id}: quy tắc ${b} không thuộc ${s.id}`));
  if (s.states) must(s.states.some(x => x[0] === t.st), `${t.id}: trạng thái ${t.st} không có ở ${s.id}`);
}
X.SCREENS.forEach(s => { const list = s.states || X.TESTS.filter(t => t.screen === s.id && t.st === t.id).map(t => [t.id, t.chip]); must(list.every(x => x[1] && x[1].trim()), `${s.id}: có trạng thái chưa đặt tên nút`); });
const usedRules = new Set(X.SCREENS.flatMap(s => s.rules)), tested = new Set(X.TESTS.flatMap(t => t.br)), inAc = new Set();
for (const s of X.SCREENS) {
  (s.printAlso || []).forEach(p => must(s.states.some(x => x[0] === p.split('@')[0]), `${s.id}: trạng thái in ${p} không có`));
  s.rules.forEach(r => must(X.RULES_IN[r], `${s.id}: quy tắc ${r} không tồn tại`));
  s.stories.forEach(u => u.ac.forEach(a => { if (a[3]) { inAc.add(a[3]); must(X.TESTS.some(t => t.id === a[3] && t.screen === s.id), `${u.id}: ${a[3]} không tồn tại ở ${s.id}`); } }));
  s.api.forEach(a => (a[4] || '').split(' ').filter(Boolean).forEach(c => must(X.LABELS[c], `${s.id}: lỗi ${c} chưa có thông báo`)));
}
// OpenAPI: mọi route từ catalog phải có operation duy nhất và khai báo đủ path parameter.
const apiOps = Object.entries(X.OPENAPI.paths).flatMap(([route, methods]) => Object.entries(methods).map(([method, op]) => ({ route, op })));
const apiIds = [...apiOps.map(x => x.op.operationId), ...Object.values(X.OPENAPI.webhooks).map(x => x.post.operationId)];
must(new Set(apiIds).size === apiIds.length, 'OpenAPI: trùng operationId');
const uniqueApiRoutes = new Set(X.OPENAPI_ENDPOINTS.filter(x => x.method !== 'EVENT').map(x => `${x.method} ${x.path}`));
must(apiOps.length === uniqueApiRoutes.size, 'OpenAPI: số operation lệch số route duy nhất trong dữ liệu nguồn');
apiOps.forEach(({ route, op }) => {
  const needed = [...route.matchAll(/\{([^}]+)\}/g)].map(x => x[1]), declared = op.parameters.filter(x => x.in === 'path').map(x => x.name);
  must(needed.length === declared.length && needed.every(x => declared.includes(x)), `OpenAPI ${op.operationId}: path parameter lệch`);
});
Object.entries(X.RULES_IN).forEach(([k, r]) => { must(usedRules.has(k), `Quy tắc ${k} không dùng ở màn hình nào`); if (r.q) must(X.DECISIONS_OPEN.some(q => q.id === r.q), `Quy tắc ${k}: thiếu ${r.q}`); });
usedRules.forEach(r => { const raw = (r.match(/^[A-Z]+/) || [''])[0], p = raw === 'C' ? 'CT' : raw || 'IN', cut = p === 'CT' ? 1 : p === 'IN' ? 0 : p.length; must(X.ruleCode(r) === `BR-${p}-${r.slice(cut)}`, `Mã quy tắc ${r} hiển thị sai: ${X.ruleCode(r)}`); });
Object.entries(X.MATRIX).forEach(([k, v]) => must(v.split(' ').length === X.ROLES.length, `Ma trận ${k} sai số cột`));
// Sổ cài đặt: mỗi khóa một lần, thuộc module có thật, mức khởi đầu và mọi mức đã đặt đều hợp lệ
const defs = X.SEED.policyDefs, modIds = X.MODULES.map(m => m.id);
must(new Set(defs.map(d => d.key)).size === defs.length, 'Sổ cài đặt: trùng khóa');
defs.forEach(d => { must(modIds.includes(d.module), `Cài đặt ${d.key}: module ${d.module} không có`); must(['CONTRACT', 'WAREHOUSE'].includes(d.level), `Cài đặt ${d.key}: thiếu cấp`); must(X.RULES.validPolicyValue(d, d.def), `Cài đặt ${d.key}: mức khởi đầu sai`); });
X.SEED.warehouseSettings.forEach(w => must(X.RULES.validPolicyValue(defs.find(d => d.key === w.key), w.value), `Mức chung ${w.key} từ ${w.from}: sai giá trị`));
X.SEED.contracts.forEach(c => [c, ...(c.annexes || [])].forEach(t => Object.entries(t.policy || {}).forEach(([k, v]) => { const d = defs.find(x => x.key === k); must(X.RULES.policyFits(d, c.kind) && X.RULES.validPolicyValue(d, v), `${c.contract}: chính sách ${k} sai`); })));
// Quyền: vai trò và màn hình có thật; ai được làm trên màn hình nào thì phải nằm trong danh sách người dùng của màn hình đó
X.SEED.permissions.forEach(p => { const s = X.SCREENS.find(s => s.id === p.screen); must(s, `Quyền ${p.key}: không có ${p.screen}`); p.roles.forEach(r => { must(X.ROLES.some(x => x[0] === r), `Quyền ${p.key}: vai trò ${r} không có`); must(!s || s.roles.includes(r), `Quyền ${p.key}: ${r} không thuộc ${p.screen}`); }); });
X.SCREENS.forEach(s => s.roles.forEach(r => must(X.seesModule(r, s.id.slice(0, 2)), `${s.id}: ${r} không thấy module trong menu`)));
must(modIds.every(m => X.SEED.modules.some(x => x.id === m)) && X.SEED.modules.every(m => modIds.includes(m.id)), 'Danh sách module lệch nhau');
// Bộ phận, người dùng và ủy quyền: đồng bộ với ROLES, SCREENS và SEED.permissions
const roleCodes = X.ROLES.map(r => r[0]), deptCodes = X.SEED.departments.map(d => d.code);
must(new Set(deptCodes).size === deptCodes.length, 'Bộ phận: trùng mã');
const coveredRoles = new Set();
X.SEED.departments.forEach(d => {
  must(d.name && d.name.trim(), `Bộ phận ${d.code}: thiếu tên`);
  must(typeof d.money === 'boolean', `Bộ phận ${d.code}: thiếu cờ money`);
  // Module hiện trong menu thì vai trò đó phải mở được ít nhất một màn hình
  d.roles.forEach(r => X.SEED.modules.forEach(m => must(X.seesModule(r, m.id) === X.SCREENS.some(s => s.id.startsWith(m.id) && s.roles.includes(r)), `Vai trò ${r}: menu ${m.id} không khớp với màn hình được mở`)));
  must(Array.isArray(d.roles) && d.roles.length > 0, `Bộ phận ${d.code}: chưa có vai trò`);
  d.roles.forEach(r => {
    must(roleCodes.includes(r), `Bộ phận ${d.code}: vai trò ${r} không tồn tại`);
    coveredRoles.add(r);
    const home = d.home?.[r], scr = X.SCREENS.find(s => s.id === home);
    must(scr, `Bộ phận ${d.code}: màn hình mở đầu ${home} của ${r} không tồn tại`);
    if (scr) must(scr.roles.includes(r), `Bộ phận ${d.code}: ${r} không có quyền vào ${home}`);
  });
});
roleCodes.forEach(r => must(coveredRoles.has(r), `Vai trò ${r}: chưa thuộc bộ phận nào`));
const userIds = X.SEED.users.map(u => u.id);
must(new Set(userIds).size === userIds.length, 'Người dùng: trùng mã');
X.SEED.users.forEach(u => {
  const d = X.SEED.departments.find(x => x.code === u.dept);
  must(d, `Người dùng ${u.id}: bộ phận ${u.dept} không tồn tại`);
  if (d) {
    must(d.roles.includes(u.role), `Người dùng ${u.id}: vai trò chính ${u.role} không thuộc ${d.code}`);
    const also = u.also || [];
    must(new Set(also).size === also.length, `Người dùng ${u.id}: trùng vai trò kiêm nhiệm`);
    also.forEach(r => {
      must(r !== u.role, `Người dùng ${u.id}: vai trò kiêm ${r} trùng vai trò chính`);
      must(d.roles.includes(r), `Người dùng ${u.id}: vai trò kiêm ${r} không thuộc ${d.code}`);
    });
  }
});
['MANAGER', 'ADMIN'].forEach(kr => must(X.SEED.users.some(u => X.RULES.rolesOf(u.id).includes(kr)), `Thiếu người giữ vai trò trọng yếu ${kr}`));
X.SEED.delegations.forEach(dg => {
  must(dg.from !== dg.to, `Ủy quyền ${dg.code}: tự ủy quyền cho chính mình`);
  must(userIds.includes(dg.from), `Ủy quyền ${dg.code}: không có ${dg.from}`);
  must(userIds.includes(dg.to), `Ủy quyền ${dg.code}: không có ${dg.to}`);
  must(dg.start && dg.end && dg.start <= dg.end, `Ủy quyền ${dg.code}: khoảng ngày sai`);
  must(Array.isArray(dg.perms) && dg.perms.length > 0, `Ủy quyền ${dg.code}: chưa có quyền`);
  (dg.perms || []).forEach(pk => {
    const p = X.SEED.permissions.find(x => x.key === pk);
    must(p, `Ủy quyền ${dg.code}: quyền ${pk} không tồn tại`);
    if (p && userIds.includes(dg.from)) must(p.roles.some(r => X.RULES.rolesOf(dg.from).includes(r)), `Ủy quyền ${dg.code}: ${dg.from} không có quyền ${pk}`);
  });
});
// Đối chiếu dữ liệu Tính phí & đối soát (BI)
const supCodes = X.SEED.suppliers.map(s => s.code);
X.SEED.bills.forEach(b => {
  must(supCodes.includes(b.supplier), `Bảng phí ${b.code}: đối tác ${b.supplier} không tồn tại`);
  if (b.by) must(userIds.includes(b.by), `Bảng phí ${b.code}: người lập ${b.by} không tồn tại`);
  if (b.approvedBy) must(userIds.includes(b.approvedBy), `Bảng phí ${b.code}: người duyệt ${b.approvedBy} không tồn tại`);
});
X.SEED.palletStays.forEach(ps => {
  must(supCodes.includes(ps.owner), `Lưu kho ${ps.lpn}: chủ hàng ${ps.owner} không tồn tại`);
  must(ps.in && (!ps.out || ps.in <= ps.out), `Lưu kho ${ps.lpn}: ngày vào/ra sai`);
});
X.SEED.feeEvents.forEach(fe => {
  must(supCodes.includes(fe.owner), `Phát sinh phí ${fe.doc}: chủ hàng ${fe.owner} không tồn tại`);
  must(fe.qty > 0, `Phát sinh phí ${fe.doc}: số lượng phải dương`);
});
X.SEED.compensations.forEach(cp => {
  must(supCodes.includes(cp.supplier), `Bồi thường ${cp.code}: đối tác ${cp.supplier} không tồn tại`);
  must(cp.amount > 0, `Bồi thường ${cp.code}: số tiền phải dương`);
});
// Đối chiếu dữ liệu Kiểm kê & điều chỉnh (CC)
const locCodes = X.SEED.locations.map(l => l.code), ccCodes = X.SEED.cycleCounts.map(c => c.code);
must(new Set(ccCodes).size === ccCodes.length, 'Kiểm kê: trùng mã đợt');
X.SEED.cycleCounts.forEach(cc => {
  must(userIds.includes(cc.createdBy), `Kiểm kê ${cc.code}: người lập ${cc.createdBy} không tồn tại`);
  if (cc.approvedBy) must(userIds.includes(cc.approvedBy), `Kiểm kê ${cc.code}: người duyệt ${cc.approvedBy} không tồn tại`);
  cc.locations.forEach(l => must(locCodes.includes(l), `Kiểm kê ${cc.code}: ô ${l} không tồn tại`));
  cc.lines.forEach(ln => {
    must(cc.locations.includes(ln.location), `Kiểm kê ${cc.code}/${ln.id}: ô ${ln.location} không nằm trong đợt`);
    must(ln.owner === 'OWN' || supCodes.includes(ln.owner), `Kiểm kê ${cc.code}/${ln.id}: chủ hàng ${ln.owner} không tồn tại`);
    must(X.RULES.item(ln.sku), `Kiểm kê ${cc.code}/${ln.id}: SKU ${ln.sku} không tồn tại`);
    if (ln.count1By && ln.count2By) must(ln.count1By !== ln.count2By, `Kiểm kê ${cc.code}/${ln.id}: người đếm lại trùng lần 1`);
    if (ln.decidedBy) must(![ln.count1By, ln.count2By].includes(ln.decidedBy), `Kiểm kê ${cc.code}/${ln.id}: người đếm tự duyệt`);
  });
});
const openLocs = X.SEED.cycleCounts.filter(c => !['CLOSED', 'CANCELLED'].includes(c.status)).flatMap(c => c.locations);
must(new Set(openLocs).size === openLocs.length, 'Kiểm kê: một ô nằm trong hai đợt chưa chốt');
X.SEED.cycleCounts.filter(c => !['CLOSED', 'CANCELLED'].includes(c.status)).forEach(c => c.lines.forEach(l => { const r = X.SEED.inventory.find(r => r.lpn === l.lpn && r.sku === l.sku && r.lot === l.lot); must(r && r.location === l.location && r.onHand === l.bookBase && r.owner === l.owner, `Kiểm kê ${c.code}/${l.id}: số sổ không khớp tồn`); }));
X.SEED.adjustments.forEach(adj => {
  must(ccCodes.includes(adj.countCode), `Điều chỉnh ${adj.code}: đợt ${adj.countCode} không tồn tại`);
  must(userIds.includes(adj.closedBy), `Điều chỉnh ${adj.code}: người chốt ${adj.closedBy} không tồn tại`);
});
// Đối chiếu dữ liệu TR, RT, IG, PT: FK, quyền, trạng thái và chứng từ gốc
const trCodes = X.SEED.transfers.map(t => t.code), rtCodes = X.SEED.returns.map(r => r.code);
must(new Set(trCodes).size === trCodes.length, 'Chuyển kho: trùng mã lệnh');
must(new Set(rtCodes).size === rtCodes.length, 'Hàng trả: trùng mã phiếu');
X.SEED.transfers.forEach(tr => {
  must(Number.isInteger(tr.qtyBase) && tr.qtyBase > 0, `Chuyển ${tr.code}: số lượng phải là số nguyên dương`);
  must(tr.owner === 'OWN' || supCodes.includes(tr.owner), `Chuyển ${tr.code}: chủ hàng ${tr.owner} không tồn tại`);
  const it = X.RULES.item(tr.sku);
  must(it, `Chuyển ${tr.code}: SKU ${tr.sku} không tồn tại`);
  must(!it?.lot || tr.lot, `Chuyển ${tr.code}: thiếu lô`);
  must(userIds.includes(tr.by) && !X.RULES.deny('tr.plan', { user: tr.by }), `Chuyển ${tr.code}: người tạo ${tr.by} không có quyền`);
  must(['OPEN', 'IN_PROGRESS', 'PENDING_APPROVAL', 'IN_TRANSIT', 'DONE', 'CANCELLED'].includes(tr.status), `Chuyển ${tr.code}: trạng thái lạ`);
  if (tr.type === 'INTER_WH') {
    must(X.SEED.warehouses.some(w => w.code === tr.fromWh) && X.SEED.warehouses.some(w => w.code === tr.toWh) && tr.fromWh !== tr.toWh, `Chuyển ${tr.code}: kho nguồn/đích sai`);
    if (tr.approvedBy) must(tr.approvedBy !== tr.by && !X.RULES.deny('tr.approve', { user: tr.approvedBy }), `Chuyển ${tr.code}: người duyệt không hợp lệ`);
  } else {
    const src = X.SEED.locations.find(l => l.code === tr.fromLoc), dst = X.SEED.locations.find(l => l.code === tr.toLoc);
    must(src && dst && src.code !== dst.code, `Chuyển ${tr.code}: ô nguồn/đích sai`);
    const row = X.SEED.inventory.find(r => r.lpn === tr.lpn && r.sku === tr.sku && r.lot === tr.lot && r.owner === tr.owner);
    must(row && row.location === (tr.status === 'DONE' ? tr.toLoc : tr.fromLoc), `Chuyển ${tr.code}: vị trí không khớp tồn`);
    if (tr.type === 'REPLENISH') must(+tr.fromLoc.split('-')[2] > +tr.toLoc.split('-')[2], `Chuyển ${tr.code}: bổ sung phải đi từ tầng trên xuống`);
  }
});
// Tổng các lệnh chưa xong trên một dòng tồn không vượt số hàng còn trống; hàng đang đi đường không còn trong tồn kho nguồn
const heldQty = {};
X.SEED.transfers.filter(t => ['OPEN', 'IN_PROGRESS', 'PENDING_APPROVAL'].includes(t.status)).forEach(t => { const k = [t.lpn, t.owner, t.sku, t.lot].join('|'); heldQty[k] = (heldQty[k] || 0) + t.qtyBase; });
Object.entries(heldQty).forEach(([k, q]) => { const [lpn, owner, sku, lot] = k.split('|'), r = X.SEED.inventory.find(r => r.lpn === lpn && r.owner === owner && r.sku === sku && (r.lot || '') === lot); must(r && q <= r.onHand - r.allocated - r.blocked, `Chuyển kho: các lệnh trên ${lpn} giữ ${q} ${sku}, vượt tồn`); });
X.SEED.transfers.filter(t => t.status === 'IN_TRANSIT').forEach(t => must(!X.SEED.inventory.some(r => r.lpn === t.lpn), `Chuyển ${t.code}: hàng đang đi đường nhưng còn trong tồn`));
X.SEED.returns.forEach(rt => {
  must(Number.isInteger(rt.qtyBase) && rt.qtyBase > 0, `Hàng trả ${rt.code}: số lượng phải là số nguyên dương`);
  must(rt.owner === 'OWN' || supCodes.includes(rt.owner), `Hàng trả ${rt.code}: chủ hàng ${rt.owner} không tồn tại`);
  const it = X.RULES.item(rt.sku);
  must(it, `Hàng trả ${rt.code}: SKU ${rt.sku} không tồn tại`);
  must(userIds.includes(rt.createdBy) && !X.RULES.deny('rt.request', { user: rt.createdBy }), `Hàng trả ${rt.code}: người tạo không có quyền`);
  if (rt.classifiedBy) must(userIds.includes(rt.classifiedBy) && !X.RULES.deny('rt.inspect', { user: rt.classifiedBy }), `Hàng trả ${rt.code}: người phân loại không có quyền`);
  if (['PENDING_QC', 'RECEIVED'].includes(rt.status)) must(rt.goodBase + rt.damagedBase === 0 && rt.qcStatus === 'PENDING', `Hàng trả ${rt.code}: chưa phân loại nhưng đã có kết quả`);
  else {
    must(rt.goodBase + rt.damagedBase === rt.qtyBase, `Hàng trả ${rt.code}: đạt + hỏng không bằng tổng trả`);
    must(rt.qcStatus === 'DONE', `Hàng trả ${rt.code}: đã phân loại nhưng QC chưa DONE`);
  }
  if (['CUSTOMER_RETURN', 'OWNER_RETURN'].includes(rt.type)) {
    const ref = X.SEED.shippedRefs.find(s => s.order === rt.refOrder && s.owner === rt.owner && s.sku === rt.sku);
    must(ref && (!it?.lot || ref.lot === rt.lot), `Hàng trả ${rt.code}: đơn xuất gốc không khớp`);
    if (ref) {
      const returned = X.SEED.returns.filter(r => r.refOrder === rt.refOrder && r.sku === rt.sku && r.status !== 'CANCELLED').reduce((a, r) => a + r.qtyBase, 0);
      must(returned <= ref.qty, `Hàng trả ${rt.code}: tổng trả lũy kế vượt chứng từ gốc`);
    }
  } else {
    const ref = X.SEED.discrepancies.find(d => d.code === rt.refDoc);
    must(ref && ref.type === 'DAMAGED' && ref.foundAt === 'AFTER_SIGN' && ref.decision !== 'RETURN_TRUCK' && ref.sku === rt.sku && ref.base >= rt.qtyBase, `Hàng trả ${rt.code}: biên bản lỗi gốc không hợp lệ`);
  }
});
X.SEED.excelLogs.forEach(l => {
  must(userIds.includes(l.by), `Excel log ${l.code}: người làm ${l.by} không tồn tại`);
  must(l.storageKey && /^[a-f0-9]{64}$/.test(l.sha256), `Excel log ${l.code}: thiếu storage key/hash`);
  if (l.status === 'FAILED') must(l.postedRows === 0, `Excel log ${l.code}: file lỗi nhưng vẫn ghi một phần`);
  if (l.tpl === 'BILL_EXPORT') must(X.SEED.bills.some(b => b.code === l.documentId), `Excel log ${l.code}: thiếu bảng phí gốc`);
  if (l.tpl === 'GRN_EXPORT') must(X.SEED.asns.some(a => a.code === l.documentId) && l.sourceStatus === 'CLOSED', `Excel log ${l.code}: thiếu snapshot phiếu nhập đã chốt`);
});
const portalUsers = X.SEED.portalAccounts.map(a => a.userId);
must(new Set(portalUsers).size === portalUsers.length, 'Portal: trùng tài khoản');
X.SEED.portalAccounts.forEach(a => must(supCodes.includes(a.owner) && ['ACTIVE', 'LOCKED'].includes(a.status), `Portal ${a.userId}: chủ hàng/trạng thái sai`));
X.SEED.portalConsents.forEach(pc => {
  must(supCodes.includes(pc.owner), `Portal ${pc.code}: chủ hàng ${pc.owner} không tồn tại`);
  must(pc.dueOn && ['WAITING', 'APPROVED', 'REJECTED'].includes(pc.status), `Portal ${pc.code}: thiếu hạn hoặc trạng thái lạ`);
});
X.SEED.portalRequests.forEach(pr => {
  const a = X.SEED.portalAccounts.find(a => a.userId === pr.createdBy);
  must(a && a.owner === pr.owner, `Portal request ${pr.code}: người tạo không khớp chủ hàng`);
});
must(modIds.every(m => X.SEED.warehouseModules.HCM1.includes(m)), 'Kho mẫu HCM1 chưa bật đủ 14 module đã đặc tả');
// Số liệu xuyên suốt của phiếu mẫu
const sum = (sku, f) => X.SEED.lpns.filter(f).flatMap(l => l.items).filter(i => i.sku === sku).reduce((a, i) => a + i.base, 0);
// Mọi LPN mẫu phải đúng luật xếp chung: không quá 100% và cùng nhiệt độ
X.SEED.lpns.forEach(l => { must(X.RULES.fill(l.items) <= 100.0001, `${l.code}: quá sức chứa`); must(new Set(l.items.map(i => X.RULES.item(i.sku).temp)).size === 1, `${l.code}: lẫn nhiệt độ`); });
// Cũng kiểm toàn bộ SEED.inventory, không chỉ các LPN của phiếu mẫu: sức chứa, nhiệt độ, chủ hàng và back-reference ô
const invByLpn = new Map();
X.SEED.inventory.forEach(r => { if (!invByLpn.has(r.lpn)) invByLpn.set(r.lpn, []); invByLpn.get(r.lpn).push(r); });
for (const [code, rows] of invByLpn) {
  must(X.RULES.fill(rows.map(r => ({ sku: r.sku, base: r.onHand }))) <= 100.0001, `${code}: quá sức chứa`);
  must(new Set(rows.map(r => X.RULES.item(r.sku).temp)).size === 1, `${code}: lẫn nhiệt độ`);
  must(new Set(rows.map(r => r.owner)).size === 1, `${code}: lẫn chủ hàng`);
  must(new Set(rows.map(r => r.status)).size === 1, `${code}: lẫn trạng thái`);
  must(!X.RULES.itemConflict(rows.map(r => ({ sku: r.sku, base: r.onHand }))), `${code}: chứa nhóm hàng kỵ nhau`);
  rows.forEach(r => {
    const near = X.RULES.locationGroupConflicts({ items: [{ sku: r.sku, base: r.onHand }], location: r.location, currentLpn: r.lpn });
    must(!near.length, `${code}: ${r.sku} tại ${r.location} cạnh hàng kỵ nhau ở ${near.map(x => x.location).join(', ')}`);
    const loc = X.SEED.locations.find(l => l.code === r.location);
    must(loc, `${code}: ô ${r.location} không tồn tại`);
    if (loc) must(loc.lpn === code, `${code}: ô ${r.location} đang trỏ ${loc.lpn || 'trống'}`);
    must(r.onHand >= r.allocated + r.blocked, `${code}: onHand nhỏ hơn allocated + blocked`);
    must(!X.RULES.item(r.sku).lot || r.lot, `${code}: thiếu lô cho ${r.sku}`);
    must(!X.RULES.item(r.sku).expiry || r.expiry, `${code}: thiếu hạn dùng cho ${r.sku}`);
  });
}
// FK: mọi phiếu nhập hàng nội bộ phải tham chiếu PO có thật và cùng nhà cung cấp
X.SEED.asns.filter(a => a.kind === 'BUY').forEach(a => {
  const po = X.SEED.purchaseOrders.find(p => p.code === a.po);
  must(po, `${a.code}: PO ${a.po} không tồn tại`);
  if (po) must(po.supplier === a.supplier, `${a.code}: PO ${a.po} khác nhà cung cấp`);
});
const xl = X.SCREENS.find(s => s.id === 'IN-09').api[1][3].lines, bb = X.TESTS.find(t => t.id === 'TC-1101').expect.lines;
xl.forEach((l, k) => {
  must(l.accepted === sum(l.sku, x => x.final === 'AVAILABLE'), `File Excel ${l.sku}: số đạt lệch LPN`); must(sum(l.sku, x => x.final === 'DAMAGED') === 0, `${l.sku}: hàng trả theo xe không được có LPN`);
  must(l.accepted === bb[k].good && l.returned === bb[k].damaged && l.short === bb[k].short, `File Excel ${l.sku}: lệch biên bản đồng kiểm`);
  must(l.pay === X.RULES.payable({ po: 'PO-2701-0042', sku: l.sku, accepted: l.accepted, warehouseDamaged: l.warehouse_damaged }).pay, `File Excel ${l.sku}: sai tiền`);
});
must(xl[0].accepted + xl[0].returned + xl[0].short === 1440, 'Sữa không khớp dự kiến');
// Cất lần lượt các LPN: ô gợi ý phải trùng dữ liệu mẫu
for (const l of X.SEED.lpns) {
  const st = l.final === 'AVAILABLE' ? 'RECEIVED' : l.final, g = X.RULES.suggest({ items: l.items, status: st, currentLpn: l.code });
  must(g.location === l.to, `${l.code}: gợi ý ${g.location}, dữ liệu ghi ${l.to}`);
  const o = X.SEED.locations.find(o => o.code === l.to); if (o) o.lpn = l.code;
}
// Kế hoạch UAT: mọi màn hình có nhóm phụ trách; người, quyền, màn hình và ca kiểm tham chiếu đều phải có thật
const uatGroupIds = X.UAT_GROUPS.map(g => g.code), uatScenarioIds = X.UAT_SCENARIOS.map(s => s.id);
must(new Set(uatGroupIds).size === uatGroupIds.length, 'UAT: trùng mã nhóm');
must(new Set(uatScenarioIds).size === uatScenarioIds.length, 'UAT: trùng mã kịch bản');
X.UAT_GROUPS.forEach(g => {
  must(g.external ? Array.isArray(g.owners) && g.owners.length > 0 : userIds.includes(g.lead), `UAT ${g.code}: thiếu người phụ trách`);
  if (g.external) g.owners.forEach(o => must(supCodes.includes(o), `UAT ${g.code}: chủ hàng ${o} không tồn tại`));
  else {
    must(deptCodes.includes(g.code), `UAT ${g.code}: không khớp bộ phận`);
    must(g.members.includes(g.lead), `UAT ${g.code}: người phụ trách không nằm trong nhóm`);
    g.members.forEach(u => { const x = X.SEED.users.find(x => x.id === u); must(x && x.dept === g.code, `UAT ${g.code}: ${u} không thuộc bộ phận`); });
  }
  g.screens.forEach(id => {
    const s = X.SCREENS.find(s => s.id === id);
    must(s, `UAT ${g.code}: màn hình ${id} không tồn tại`);
    if (s && !g.external) must(g.members.some(u => X.RULES.rolesOf(u).some(r => s.roles.includes(r))), `UAT ${g.code}: không có người đủ vai trò kiểm ${id}`);
  });
});
X.UAT_SCENARIOS.forEach(sc => {
  const g = X.UAT_GROUPS.find(g => g.code === sc.group);
  must(g, `UAT ${sc.id}: nhóm ${sc.group} không tồn tại`);
  must(sc.steps.length > 0 && sc.expect && sc.evidence, `UAT ${sc.id}: thiếu bước, kỳ vọng hoặc bằng chứng`);
  sc.who.forEach(u => must(g && (g.external ? g.owners.includes(u) : g.members.includes(u)), `UAT ${sc.id}: người ${u} không thuộc nhóm`));
  (sc.support || []).forEach(u => must(userIds.includes(u), `UAT ${sc.id}: người hỗ trợ ${u} không tồn tại`));
  sc.screens.forEach(id => must(g?.screens.includes(id), `UAT ${sc.id}: màn hình ${id} chưa được giao cho nhóm`));
  sc.tests.forEach(id => { const t = X.TESTS.find(t => t.id === id); must(t, `UAT ${sc.id}: ca ${id} không tồn tại`); if (t) must(sc.screens.includes(t.screen), `UAT ${sc.id}: ca ${id} thuộc ${t.screen}, chưa có trong kịch bản`); });
});
const uatScreens = new Set(X.UAT_GROUPS.flatMap(g => g.screens));
X.SCREENS.forEach(s => must(uatScreens.has(s.id), `UAT: màn hình ${s.id} chưa có nhóm kiểm thử`));
must(X.UAT_FEEDBACK_FIELDS.some(f => f[0] === 'evidence') && X.UAT_EXIT.length >= 5, 'UAT: thiếu trường bằng chứng hoặc tiêu chí đóng đợt');
const runDone = require('./check-run.cjs')(X, must);
const untested = Object.keys(X.RULES_IN).filter(k => !tested.has(k));
console.log(`${n}/${X.TESTS.length} ca đạt · ${X.SCREENS.length} màn hình · ${Object.keys(X.RULES_IN).length} quy tắc · ${X.SCREENS.flatMap(s => s.stories).length} story`);
console.log(runDone);
if (untested.length) console.log('Quy tắc chưa có ca tự động:', untested.join(', '));
console.log('Ca chưa được story nhắc tới:', X.TESTS.filter(t => !inAc.has(t.id)).map(t => t.id).join(', '));
if (bad.length) { console.error('LỖI:\n- ' + bad.join('\n- ')); process.exit(1); }
