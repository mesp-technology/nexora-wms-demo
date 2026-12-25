// Xuất hướng dẫn demo: node tools/guide-pdf.cjs [file-ra.pdf]
const { open } = require('./chrome.cjs'), fs = require('fs'), path = require('path');
(async () => {
  const out = path.resolve(process.argv[2] || path.join(__dirname, '../NexoraWMS-huong-dan-demo.pdf'));
  const b = await open();
  try {
    await b.go('file://' + path.join(__dirname, '../guide/demo-guide.html'), 794, 1123);
    const report = await b.js(`[...document.querySelectorAll('.page')].map((p,i)=>{const bd=p.querySelector('.bd');return {page:i+1,vertical:bd.scrollHeight-bd.clientHeight,horizontal:bd.scrollWidth-bd.clientWidth,badImages:[...p.querySelectorAll('img')].filter(x=>!x.complete||!x.naturalWidth).map(x=>x.src)}})`);
    const bad = report.filter(p => p.vertical > 2 || p.horizontal > 2 || p.badImages.length);
    if (bad.length) { console.error('Trang cần chỉnh:', JSON.stringify(bad)); process.exitCode = 1; }
    if (b.errors.length) { console.error('Lỗi runtime:', b.errors.join('\n')); process.exitCode = 1; }
    if (process.exitCode) return;
    const { data } = await b.send('Page.printToPDF', { printBackground: true, preferCSSPageSize: true });
    fs.writeFileSync(out, Buffer.from(data, 'base64'));
    console.log(`Đã ghi ${out} · ${report.length} trang · không tràn hoặc thiếu ảnh`);
  } finally { b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
