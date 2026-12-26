// Xuất PDF khách hàng: node tools/pdf.cjs [file-ra.pdf]. PDF_MODE=full để xuất bản kỹ thuật đầy đủ.
// Cần Chrome hoặc Chromium; đặt CHROME=<đường dẫn> nếu không tự tìm thấy.
const { open } = require('./chrome.cjs'), fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
(async () => {
  const out = path.resolve(process.argv[2] || path.join(__dirname, '../NexoraWMS-catalog.pdf')), b = await open();
  try {
    const mode = process.env.PDF_MODE === 'full' ? '?mode=full' : '';
    await b.go('file://' + path.join(__dirname, '../print.html') + mode, 1122, 793);
    const fit = await b.js('fitPages()'), bad = fit.filter(f => f[2] || f[1] < .6);
    console.log('Tỉ lệ co từng trang:', fit.map(f => f.join(':')).join(' '));
    const outline = await b.js(`(()=>{const pages=[...document.querySelectorAll('.page')],wanted=[{title:'Đọc nhanh trong 20 phút',id:'doc-start'},{title:'Mục lục theo module',id:'muc-luc'},{title:'Nền chung',id:'nen-chung'},...MODULES.map(m=>({title:m.id+' · '+m.name,id:'module-'+m.id})),{title:'Điểm cần chốt',id:'can-chot'},{title:'Thuật ngữ',id:'thuat-ngu'}];return {mode:document.body.classList.contains('customer')?'customer':'full',items:wanted.map(x=>{const el=document.getElementById(x.id),page=el?.closest('.page');return page?{title:x.title,page:pages.indexOf(page)+1}:null}).filter(Boolean)}})()`);
    const { data } = await b.send('Page.printToPDF', { printBackground: true, preferCSSPageSize: true });
    fs.writeFileSync(out, Buffer.from(data, 'base64')); console.log('Đã ghi', out);
    const marked = spawnSync('python3', [path.join(__dirname, 'pdf-outline.py'), out, JSON.stringify(outline)], { encoding: 'utf8' });
    if (marked.error || marked.status) throw Error(marked.stderr || marked.error?.message || 'Không thêm được bookmark');
    process.stdout.write(marked.stdout);
    if (bad.length) { console.error('Trang cần tách:', JSON.stringify(bad)); process.exitCode = 1; }
  } finally { b.close(); }
})();
