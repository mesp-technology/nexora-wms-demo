// Kiểm render: node tools/render.cjs — mở mọi trang, màn hình và trạng thái bằng Chrome headless.
// Chia việc cho bốn cửa sổ Chrome chạy cùng lúc: một cửa sổ mở các trang và bấm thử, ba cửa sổ chia nhau các màn hình.
const { open } = require('./chrome.cjs'), path = require('path');
const PARTS = 3;
async function part(k) {
  const b = await open(), failures = [], pagesOnly = k === PARTS;
  try {
    const url = 'file://' + path.join(__dirname, '../index.html');
    await b.go(url, 1440, 1000);
    const meta = await b.js(`({ pages: ['tong-quan','chay-thu','doi-tac-moi','ban-do','nguyen-tac','vai-tro',...SPEC.map(m=>m.page),'du-lieu','data-test','openapi','kiem-thu','can-chot','thuat-ngu'], screens: SCREENS.map(s=>({id:s.id,states:s.states?.map(x=>x[0])||[]})) })`);
    if (pagesOnly) for (const page of meta.pages) {
      await b.js(`location.hash=${JSON.stringify(page)}`); await b.js('new Promise(r=>requestAnimationFrame(()=>r(1)))');
      const text = await b.js(`document.querySelector('#main').innerText.trim()`);
      if (!text || text.length < 40) failures.push(`${page}: nội dung rỗng`);
      if (page === 'kiem-thu') {
        const uat = await b.js(`({scenarios:UAT_SCENARIOS.every(s=>document.body.innerText.includes(s.id)),groups:UAT_GROUPS.every(g=>document.body.innerText.includes(g.name))})`);
        if (!uat.scenarios || !uat.groups) failures.push('kiem-thu: thiếu nhóm hoặc kịch bản UAT');
      }
    }
    let stateCount = 0;
    if (!pagesOnly) for (const s of meta.screens.filter((_, i) => i % PARTS === k)) {
      await b.js(`location.hash=${JSON.stringify(s.id.toLowerCase())}`); await b.js('new Promise(r=>requestAnimationFrame(()=>r(1)))');
      for (const st of s.states.length ? s.states : ['']) {
        if (st) await b.js(`document.querySelector('[data-st='+${JSON.stringify(st)}+']')?.click()`);
        const r = await b.js(`({text:document.querySelector('#main').innerText.trim(),mock:!!document.querySelector('.mock'),states:[...document.querySelectorAll('[data-st]')].map(x=>x.dataset.st)})`);
        stateCount++;
        if (!r.text || !r.mock) failures.push(`${s.id}/${st || 'live'}: thiếu nội dung hoặc mockup`);
        if (/\b(undefined|NaN)\b|\[object /.test(r.text)) failures.push(`${s.id}/${st || 'live'}: chữ hỏng trên màn hình`);
        if (st && !r.states.includes(st)) failures.push(`${s.id}: không có trạng thái ${st}`);
      }
    }
    if (pagesOnly) {
    // Bấm hết trang Chạy thử một vòng như người dùng thật
    await b.js(`location.hash='chay-thu'`); await b.js('new Promise(r=>requestAnimationFrame(()=>r(1)))');
    for (const q of ['go=send', 'go=count', 'run=receiveAll', 'run=storeAll', 'go=close', 'go=order', 'go=pick', 'go=ship', 'run=bill', 'run=approve', 'run=confirm', 'run=finish'])
      if (!await b.js(`(()=>{const x=document.querySelector('#run [data-${q}]');x?.click();return !!x})()`)) failures.push(`chay-thu: không có nút ${q}`);
    const last = await b.js(`document.querySelector('#run').innerText`);
    if (!last.includes('252.000') || !last.includes('Kỳ đã chốt') || /\b(undefined|NaN)\b/.test(last)) failures.push('chay-thu: vòng chạy mẫu không ra 252.000 đ hoặc có chữ hỏng');
    // Bấm trang Thử một đối tác mới: đổi mẫu, thêm phí, bỏ một bước, bị giữ hàng vì nợ rồi mở bằng phiếu ngoại lệ
    await b.js(`location.hash='doi-tac-moi'`); await b.js('new Promise(r=>requestAnimationFrame(()=>r(1)))');
    const tap = async q => { if (!await b.js(`(()=>{const x=document.querySelector(${JSON.stringify('#partner ' + q)});x?.click();return !!x})()`)) failures.push(`doi-tac-moi: không có nút ${q}`); };
    const set = async (id, v) => { if (!await b.js(`(()=>{const x=document.getElementById(${JSON.stringify(id)});if(!x)return false;x.type==='checkbox'?x.checked=${JSON.stringify(v)}:x.value=${JSON.stringify(String(v))};x.dispatchEvent(new Event('change',{bubbles:true}));return true})()`)) failures.push(`doi-tac-moi: không có ô ${id}`); };
    const see = async (what, ...need) => { const t = await b.js(`document.querySelector('#partner').innerText`); if (need.some(n => !t.includes(n)) || /\b(undefined|NaN)\b|\[object /.test(t)) failures.push(`doi-tac-moi, ${what}: thiếu ${need.filter(n => !t.includes(n)).join(', ') || 'gì đó, có chữ hỏng'}`); };
    for (const [type, total] of [['PALLET', '282.500'], ['AREA', '9.870.000'], ['ALL_IN', '15.000.000'], ['RETAIL', '527.000'], ['XDOCK', '260.000'], ['SELL', '42.840.000']]) { await tap(`#p-type-${type}`); await tap('#p-run-now'); await see(type, total); }
    // Đã sửa thì hỏi trước khi bỏ; đổi bước làm phí mất việc thì báo
    await tap('#p-type-XDOCK'); await tap('#p-step-PUTAWAY-REQUIRED'); await see('phí mất việc', '3 chỗ bước và phí chưa khớp', 'không còn việc để thu'); await tap('#p-type-PALLET'); await see('hỏi trước khi bỏ', 'Bạn đã sửa 1 chỗ'); await tap('[data-p=askNo]'); await see('giữ phần đã sửa', 'không còn việc để thu'); await tap('#p-type-PALLET'); await tap('#p-ask');
    await tap('#p-add'); await tap('[data-p=addOk]'); await set('p-v-hour', 19); await tap('#p-run'); await see('phụ phí 18 giờ', '432.500', 'Phụ phí xe đến từ 18 giờ');
    await tap('#p-step-RETURN-OFF'); await set('p-pol-overdueDebtMode', 'HOLD'); await set('p-v-debt', true); await tap('#p-run'); await see('giữ hàng vì nợ', 'Bị chặn', 'nợ quá hạn');
    await set('p-v-items', 50); await set('p-v-pass', 50); await tap('#p-run'); await see('phiếu ngoại lệ', 'xuất theo phiếu ngoại lệ');
    await set('p-v-pallets', 9); await tap('#p-run'); await see('nhập sai', 'Có ô chưa nhập đúng');
    }
    if (b.errors.length) failures.push(...b.errors.map(e => `Runtime: ${e}`));
    return { pages: meta.pages.length, screens: meta.screens.length, stateCount, failures };
  } finally { b.close(); }
}
Promise.all([...Array(PARTS + 1).keys()].map(part)).then(all => {
  const failures = all.flatMap(x => x.failures);
  console.log(`${all[0].pages} trang · ${all[0].screens} màn hình · ${all.reduce((a, x) => a + x.stateCount, 0)} lượt render`);
  if (failures.length) { console.error('LỖI:\n- ' + failures.join('\n- ')); process.exitCode = 1; }
  else console.log('Không có lỗi runtime, nội dung rỗng hoặc mockup bị thiếu.');
}).catch(e => { console.error(e); process.exit(1); });
