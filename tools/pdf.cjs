// Xuất PDF khách hàng: node tools/pdf.cjs [file-ra.pdf]. PDF_MODE=full để xuất bản kỹ thuật đầy đủ.
// Cần Chrome hoặc Chromium; đặt CHROME=<đường dẫn> nếu không tự tìm thấy.
const { open } = require('./chrome.cjs'), fs = require('fs'), path = require('path');
(async () => {
  const out = path.resolve(process.argv[2] || path.join(__dirname, '../NexoraWMS-catalog.pdf')), b = await open();
  try {
    const mode = process.env.PDF_MODE === 'full' ? '?mode=full' : '';
    await b.go('file://' + path.join(__dirname, '../print.html') + mode, 1122, 793);
    const fit = await b.js('fitPages()'), bad = fit.filter(f => f[2] || f[1] < .6);
    console.log('Tỉ lệ co từng trang:', fit.map(f => f.join(':')).join(' '));
    const { data } = await b.send('Page.printToPDF', { printBackground: true, preferCSSPageSize: true });
    fs.writeFileSync(out, Buffer.from(data, 'base64')); console.log('Đã ghi', out);
    if (bad.length) { console.error('Trang cần tách:', JSON.stringify(bad)); process.exitCode = 1; }
  } finally { b.close(); }
})();
