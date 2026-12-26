// Tạo openapi.json từ các API trong catalog: node tools/openapi.cjs
const fs = require('fs'), vm = require('vm'), path = require('path');
const files = ['seed.js', 'seed-flex.js', 'rules-inbound.js', 'rules-inventory.js', 'rules-outbound.js', 'rules-billing.js', 'rules-cyclecount.js', 'rules-master.js', 'rules-ops.js', 'rules-edge.js', 'rules-admin.js', 'rules-legal.js', 'rules-flex.js', 'rules-trip.js', 'rules-leftover.js', 'rules-run.js', 'rules-trial.js', 'data-core.js', 'data-inbound.js', 'data-contract.js', 'data-legal.js', 'data-flex.js', 'data-inventory.js', 'data-outbound.js', 'data-trip.js', 'data-leftover.js', 'data-billing.js', 'data-cyclecount.js', 'data-master.js', 'data-ops.js', 'data-edge.js', 'data-admin.js', 'data-uat.js', 'openapi.js'];
const ctx = vm.createContext({ console });
for (const file of files) vm.runInContext(fs.readFileSync(path.join(__dirname, '../js', file), 'utf8'), ctx, { filename: file });
vm.runInContext('globalThis.X={OPENAPI,OPENAPI_ENDPOINTS,LABELS}', ctx);
const { OPENAPI, OPENAPI_ENDPOINTS, LABELS } = ctx.X;
const errors = [], operations = Object.entries(OPENAPI.paths).flatMap(([route, methods]) => Object.entries(methods).map(([method, op]) => ({ route, method, op })));
const ids = [...operations.map(x => x.op.operationId), ...Object.values(OPENAPI.webhooks).map(x => x.post.operationId)];
if (new Set(ids).size !== ids.length) errors.push('operationId không duy nhất');
const uniqueRoutes = new Set(OPENAPI_ENDPOINTS.filter(x => x.method !== 'EVENT').map(x => `${x.method} ${x.path}`));
if (operations.length !== uniqueRoutes.size) errors.push('Số operation không khớp số route duy nhất trong dữ liệu nguồn');
for (const { route, op } of operations) {
  const needed = [...route.matchAll(/\{([^}]+)\}/g)].map(x => x[1]);
  const declared = op.parameters.filter(x => x.in === 'path').map(x => x.name);
  if (needed.length !== declared.length || needed.some(x => !declared.includes(x))) errors.push(`${op.operationId}: path parameter lệch (${needed} / ${declared})`);
  if (/\/(ASN|PO|SO|BP|HD|LPN|KK|RT|TR|CX|EX|EXP|IMP|UQ)-[A-Z0-9]/.test(route)) errors.push(`${op.operationId}: còn mã mẫu cứng trong ${route}`);
  for (const code of op['x-business-error-codes'] || []) if (!LABELS[code]) errors.push(`${op.operationId}: thiếu LABELS.${code}`);
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
const out = path.join(__dirname, '../openapi.json');
fs.writeFileSync(out, JSON.stringify(OPENAPI, null, 2) + '\n');
console.log(`Đã ghi ${out}: ${operations.length} operation · ${Object.keys(OPENAPI.paths).length} path · ${Object.keys(OPENAPI.webhooks).length} webhook · ${ids.length} operationId duy nhất`);
