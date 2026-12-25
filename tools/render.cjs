// Kiểm render: node tools/render.cjs — mở mọi trang, màn hình và trạng thái bằng Chrome headless.
const { open } = require('./chrome.cjs'), path = require('path');
(async () => {
  const b = await open(), failures = [];
  try {
    const url = 'file://' + path.join(__dirname, '../index.html');
    await b.go(url, 1440, 1000);
    const meta = await b.js(`({ pages: ['tong-quan','chay-thu','ban-do','nguyen-tac','vai-tro',...SPEC.map(m=>m.page),'du-lieu','data-test','kiem-thu','can-chot','thuat-ngu'], screens: SCREENS.map(s=>({id:s.id,states:s.states?.map(x=>x[0])||[]})) })`);
    for (const page of meta.pages) {
      await b.js(`location.hash=${JSON.stringify(page)}`); await b.js('new Promise(r=>requestAnimationFrame(()=>r(1)))');
      const text = await b.js(`document.querySelector('#main').innerText.trim()`);
      if (!text || text.length < 40) failures.push(`${page}: nội dung rỗng`);
      if (page === 'kiem-thu') {
        const uat = await b.js(`({scenarios:UAT_SCENARIOS.every(s=>document.body.innerText.includes(s.id)),groups:UAT_GROUPS.every(g=>document.body.innerText.includes(g.name))})`);
        if (!uat.scenarios || !uat.groups) failures.push('kiem-thu: thiếu nhóm hoặc kịch bản UAT');
      }
    }
    let stateCount = 0;
    for (const s of meta.screens) {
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
    // Bấm hết trang Chạy thử một vòng như người dùng thật
    await b.js(`location.hash='chay-thu'`); await b.js('new Promise(r=>requestAnimationFrame(()=>r(1)))');
    for (const q of ['go=send', 'go=count', 'run=receiveAll', 'run=storeAll', 'go=close', 'go=order', 'go=pick', 'go=ship', 'run=bill', 'run=approve', 'run=confirm', 'run=finish'])
      if (!await b.js(`(()=>{const x=document.querySelector('#run [data-${q}]');x?.click();return !!x})()`)) failures.push(`chay-thu: không có nút ${q}`);
    const last = await b.js(`document.querySelector('#run').innerText`);
    if (!last.includes('252.000') || !last.includes('Kỳ đã chốt') || /\b(undefined|NaN)\b/.test(last)) failures.push('chay-thu: vòng chạy mẫu không ra 252.000 đ hoặc có chữ hỏng');
    if (b.errors.length) failures.push(...b.errors.map(e => `Runtime: ${e}`));
    console.log(`${meta.pages.length} trang · ${meta.screens.length} màn hình · ${stateCount} lượt render`);
    if (failures.length) { console.error('LỖI:\n- ' + failures.join('\n- ')); process.exitCode = 1; }
    else console.log('Không có lỗi runtime, nội dung rỗng hoặc mockup bị thiếu.');
  } finally { b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
