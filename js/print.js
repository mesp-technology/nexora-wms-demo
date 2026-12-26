// Dựng các trang A4 ngang từ cùng nội dung với bản web
{
  const pages = [], CUSTOMER = new URLSearchParams(location.search).get('mode') !== 'full';
  document.body.classList.add(CUSTOMER ? 'customer' : 'full');
  const docDate = new Date().toLocaleDateString('vi-VN');
  const add = (sec, t, d, body, mark = '') => { if (!body || !String(body).trim()) return; pages.push(`<section class="page" ${mark}><header class="hd"><div><small>${sec}</small><h1>${t}</h1><p>${d}</p></div>${SYM('#DAB660')}</header><div class="bd"><div class="in">${body}</div></div>`); };
  const h2 = (t, b) => `<h2>${t}</h2>${b}`;
  pages.push(`<section class="page cover"><div class="hero"><div class="ht">${SYM('#DAB660')}<h1>Catalog nghiệp vụ<br>NexoraWMS</h1><p>${CUSTOMER ? 'Quy tắc nghiệp vụ, giao diện chính và nhu cầu người dùng của hệ thống quản lý kho. Chi tiết ca kiểm, API và mô hình dữ liệu nằm trên bản web.' : 'Quy tắc, giao diện, nhu cầu người dùng, ca kiểm và đặc tả API của hệ thống quản lý kho. Bản này có đủ 14 module, từ dữ liệu gốc đến cổng chủ hàng.'}</p><p class="doc-meta">${CUSTOMER ? 'Bản khách hàng' : 'Bản kỹ thuật đầy đủ'} · Phát hành ${docDate} · Tài liệu thảo luận, chưa phải nghiệm thu.</p></div>${V.rack()}</div>`);
  if (CUSTOMER) {
    add('Bắt đầu', 'Đọc nhanh trong 20 phút', 'Dành cho người mới tiếp nhận tài liệu: hiểu giá trị, xem quy trình chính rồi chọn phần cần đi sâu.', h2('NexoraWMS giúp gì?', `<div class="cols4">${[['Biết hàng đang ở đâu', 'Theo dõi hàng theo chủ hàng, LPN, lô, hạn dùng và vị trí; mọi thay đổi đều có sổ ghi lại.'], ['Kiểm soát ai làm gì', 'Tách người làm và người duyệt; giới hạn theo vai trò, bộ phận, kho và chủ hàng.'], ['Chốt bằng chứng, không sửa ngược', 'Biên bản đã ký và chứng từ đã chốt giữ snapshot; thay đổi sau đó phải qua điều chỉnh có kiểm soát.'], ['Tính phí theo thỏa thuận', 'Mỗi hợp đồng có cách tính, đơn giá và chính sách riêng; vẫn phải nằm trong giới hạn cho phép.']].map(([t, d]) => `<div><h3>${t}</h3><p>${d}</p></div>`).join('')}</div>`) + h2('Lộ trình đọc đề xuất', `<table class="stack"><thead><tr><th>Thời gian</th><th>Đọc phần nào</th><th>Mục đích</th></tr></thead><tbody>${[['5 phút', '<a href="#nen-chung">Nền chung</a>', 'Hiểu hai loại hàng, bốn lớp giá trị và bản đồ module.'], ['5 phút', '<a href="#module-IN">Nhập kho</a> → <a href="#module-OU">Xuất kho</a>', 'Hình dung hành trình hàng từ xe tới kệ rồi giao trả.'], ['5 phút', '<a href="#module-CT">Hợp đồng</a> → <a href="#module-BI">Tính phí</a>', 'Kiểm tra cách áp chính sách, giá và đối soát.'], ['5 phút', DECISIONS_OPEN.length ? '<a href="#can-chot">Điểm cần chốt</a>' : 'Các module bạn quan tâm', DECISIONS_OPEN.length ? 'Ghi quyết định còn mở và chuẩn bị câu hỏi cho buổi trao đổi.' : 'Chuẩn bị câu hỏi nghiệp vụ cho buổi trao đổi.']].map(r => `<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table>`) + `<p class="cap">Bản PDF dùng khổ A4 ngang. Mở <a class="web-link" href="https://demo-wms.mespdevlab.tech">demo trên web</a> để phóng to mockup, đổi trạng thái và chạy 885 ca kiểm. Đây là dữ liệu mẫu, chưa phải kết quả nghiệm thu.</p>`, 'id="doc-start"');
    add('Điều hướng', 'Mục lục theo module', 'Bấm vào tên module để tới màn hình đầu tiên; số trang được cập nhật sau khi chia bố cục.', `<table class="stack toc"><thead><tr><th>Module</th><th>Nội dung chính</th><th class="n">Trang bắt đầu</th></tr></thead><tbody>${MODULES.map(m => `<tr><td><a href="#module-${m.id}"><code>${m.id}</code> <b>${m.name}</b></a></td><td>${m.job}</td><td class="n"><b data-page-for="${m.id}">…</b></td></tr>`).join('')}</tbody></table><p class="cap">${DECISIONS_OPEN.length ? '<a href="#can-chot">Điểm cần chốt</a> · ' : ''}<a href="#thuat-ngu">Thuật ngữ</a> · <a class="web-link" href="https://demo-wms.mespdevlab.tech">Mở bản web</a></p>`, 'id="muc-luc"');
    if (DECISIONS_OPEN.length) add('Trao đổi với khách', 'Điểm cần chốt trước khi triển khai', 'Các giá trị trong giao diện mẫu là đề xuất cho tới khi được khách xác nhận.', V.decisions(), 'id="can-chot"');
  }
  add('Nền chung', 'Cách đọc catalog', CUSTOMER ? 'Mỗi màn hình có một giao diện chính, quy tắc nghiệp vụ và nhu cầu người dùng. Ca kiểm, các trạng thái giao diện phụ và đặc tả kỹ thuật được xem trên bản web.' : 'Mỗi màn hình mở đầu bằng giao diện mẫu, sau đó là quy tắc nghiệp vụ, nhu cầu người dùng, ca kiểm và đặc tả kỹ thuật cho đội phát triển. Người không làm kỹ thuật vẫn đọc được phần nghiệp vụ và nhu cầu người dùng.', h2('Mỗi nhóm đọc phần nào', V.teams()) + h2('Tám bước của một phiếu nhập', V.flow()) + `<p class="cap">Tên công ty, người dùng, mã hàng và số liệu đều là dữ liệu mẫu, lấy ngày 12/01/2027 làm ngày vận hành.</p>`, CUSTOMER ? 'id="nen-chung"' : '');
  add('Nền chung', 'Một kho, hai loại hàng', 'Hai loại dùng chung cửa nhận, đồng kiểm, kiểm chất lượng và cất hàng. Khác nhau ở những việc dưới đây.', V.kinds());
  add('Nền chung', 'Một giá trị được lấy từ đâu', 'Hợp đồng ghi thì dùng mức của hợp đồng, không ghi thì dùng mức chung của kho. Cả hai phải nằm trong giới hạn của luật.', V.layers() + '<br>' + h2(`${SEED.fixedRules.length} quy tắc cứng`, V.hard()));
  add('Nền chung', 'Bản đồ module', 'Tầng dưới phải xong trước thì tầng trên mới chạy được.', V.modules());
  add('Nền chung', 'Nguyên tắc dữ liệu', 'Bảy điều mọi module phải tuân theo, để số tồn ở đâu cũng khớp nhau.', V.principles());
  add('Nền chung', 'Bộ phận sử dụng', 'Bảy bộ phận mẫu lúc mở kho. Mỗi kho tự thêm, gộp hoặc đổi tên ở AD-03.', V.departments());
  add('Nền chung', 'Vai trò & quyền', 'Người làm và người duyệt luôn tách nhau ở các bước ảnh hưởng tới số tồn.', V.matrix());
  if (!CUSTOMER) add('Nền chung', 'Ai được làm gì', 'Quyền lúc mở kho. Quản trị hệ thống bật tắt được từng việc ở AD-02.', V.actions(), 'data-paginate="rows" data-paginate-base="Nền chung, ai được làm gì"');
  add('Nhập kho', 'Theo chân phiếu ASN-270112-001', 'Một phiếu báo hàng đến (ASN) gồm ba dòng hàng sinh ra năm mã LPN định danh từng pallet, trong đó 102 và 104 là pallet hỗn hợp. Thùng hỏng đã trả theo xe nên không có LPN; hàng có vấn đề dừng đúng chỗ cần quyết định.', V.track());
  for (const s of SCREENS) {
    if (s.id === 'CT-01') add('Hợp đồng đối tác', 'Một hợp đồng đi qua các bước', 'Giá mua, phí dịch vụ kho, hạn dùng tối thiểu và bồi thường đều lấy từ hợp đồng. Hết hợp đồng thì kho không nhận hàng, trừ phiếu đã ký biên bản trước ngày hết hạn; phiếu đó vẫn được nhận tiếp theo hợp đồng cũ.', V.contractFlow() + '<br>' + h2('Các module dùng hợp đồng ở đâu', V.contractUse()));
    if (s.id === 'CT-07') add('Hợp đồng đối tác', 'Sáu kiểu hợp tác có sẵn mẫu', 'Pháp lý chọn mẫu gần nhất rồi sửa. Kho thêm được mẫu mới, và sửa mẫu không làm đổi hợp đồng đã ký.', V.partnerTypes());
    if (s.id === 'IV-01') add('Tồn kho', 'Hàng đổi trạng thái ra sao', 'Tồn kho luôn tách theo chủ hàng; mọi thay đổi đều ghi thêm một dòng vào sổ biến động.', V.invFlow());
    if (s.id === 'OU-01') add('Xuất kho', 'Năm bước của một đơn xuất', 'Phân bổ đúng chủ hàng, ưu tiên xuất lô hết hạn trước (FEFO), ký bàn giao hai bên mới chốt trừ tồn.', V.outFlow());
    if (s.id === 'BI-01') { add('Tính phí & đối soát', 'Năm bước của một kỳ tính phí', 'Tính tiền giữ hàng theo đúng hợp đồng của từng chủ hàng, hai bên cùng xem rồi mới chốt.', V.billFlow() + '<br>' + h2('Cùng một tháng, mỗi hợp đồng áp dụng bảng phí riêng', V.billCompare())); add('Tính phí & đối soát', 'Cài đặt của Tính phí', 'Mục nào hợp đồng không ghi thì dùng mức chung của kho.', V.settings(['BI']), 'data-paginate="rows" data-paginate-base="Tính phí & đối soát, cài đặt"'); }
    if (s.id === 'CC-01') { add('Kiểm kê & điều chỉnh', 'Bốn bước của một đợt kiểm kê', 'Người đếm không thấy số sổ, lệch nhiều thì người khác đếm lại, Quản lý kho duyệt rồi chốt phiếu điều chỉnh.', V.ccFlow()); add('Kiểm kê & điều chỉnh', 'Cài đặt của Kiểm kê', 'Mục nào hợp đồng không ghi thì dùng mức chung của kho.', V.settings(['CC']), 'data-paginate="rows" data-paginate-base="Kiểm kê & điều chỉnh, cài đặt"'); }
    if (s.id === 'AD-01') { add('Quản trị', 'Cài đặt của Nhập kho', 'Mỗi cài đặt thuộc đúng một module. Module khác chỉ đọc.', V.settings(['IN']), 'data-paginate="rows" data-paginate-base="Quản trị, cài đặt Nhập kho"'); add('Quản trị', 'Cài đặt của các module khác', 'Mỗi cài đặt thuộc đúng một module. Module khác chỉ đọc.', V.settings(['IV', 'OU', 'CT', 'IG']), 'data-paginate="rows" data-paginate-base="Quản trị, cài đặt các module khác"'); add('Quản trị', 'Cài đặt vận hành & cổng chủ hàng', 'Cài đặt theo kho hoặc hợp đồng, tùy định nghĩa của từng mục.', V.settings(['CC', 'TR', 'RT', 'RP', 'PT']), 'data-paginate="rows" data-paginate-base="Quản trị, cài đặt vận hành & cổng chủ hàng"'); }
    if (s.id === 'IN-12') add('Nhập kho', 'Quy trình riêng cho hàng cận hạn', 'Dùng khi hạn dùng còn lại ngắn hơn mức trong hợp đồng. Hàng đã hết hạn thì luôn từ chối, không vào quy trình này.', V.shortFlow() + '<br>' + h2('Ví dụ: 480 hũ sữa chua giao ngày 12/01', V.shortExample()));
    CUR = s; const who = s.roles.map(roleName).join(', '), sec = CUSTOMER ? `${s.id}, ${DEV[s.dev].toLowerCase()}` : `${s.id}, ${who}, ${DEV[s.dev].toLowerCase()}`, live = !s.states;
    const body = live ? `<div class="phones">${s.id === 'IN-04' ? ph4a(T(s.print[0]).input) : ph5a()}${s.print.map(id => { const i = T(id).input, r = RULES.receive(i); return s.id === 'IN-04' ? ph4b(i, r) : ph5b(i, r); }).join('')}</div>` : MOCK[s.id](s.printFirst || s.states[0][0]);
    add(sec, s.name, s.one, `<div class="mk">${body}</div>`, SCREENS.find(x => x.id.split('-')[0] === s.id.split('-')[0]) === s ? `id="module-${s.id.split('-')[0]}" data-module="${s.id.split('-')[0]}"` : '');
    if (!CUSTOMER) for (const st of s.printAlso || []) { const [base, part] = st.split('@'); add(sec, `${s.name}: ${s.states.find(x => x[0] === base)[1].replace('excel', 'Excel')}${part ? isNaN(part) ? `, nhóm ${part}` : `, phần ${part}` : ''}`, s.one, `<div class="mk">${MOCK[s.id](st)}</div>`); }
    const biz = `<div class="duo"><div>${h2('Quy tắc nghiệp vụ', V.rules(s))}</div><div>${h2('Nhu cầu người dùng & tiêu chí nghiệm thu', V.stories(s))}</div></div>`, ts = TESTS.filter(t => t.screen === s.id), dev = CUSTOMER ? '' : `<div class="duo"><div>${h2('Trường dữ liệu', V.fields(s))}</div><div>${h2('API đề xuất', V.api(s, false))}</div></div>`;
    if (!ts.length) { add(`${s.id}, nghiệp vụ${CUSTOMER ? '' : ' và đặc tả kỹ thuật'}`, s.name, s.one, CUSTOMER ? biz : biz + '<br>' + dev); continue; }
    if (s.rules.length + s.stories.flatMap(u => u.ac).length > 15) { add(`${s.id}, quy tắc`, s.name, s.one, `<div class="two-col">${V.rules(s)}</div>`); add(`${s.id}, nhu cầu người dùng`, s.name, s.one, `<div class="two-col">${V.stories(s)}</div>`); }
    else add(`${s.id}, nghiệp vụ`, s.name, s.one, biz);
    if (CUSTOMER) continue;
    // Bản kỹ thuật: một trang tạm chứa toàn bộ bảng; paginateTables() chia theo chiều cao thật.
    add(`${s.id}, ca kiểm`, s.name, `${ts.length} ca kiểm.`, V.tests(ts, false), `data-paginate="rows" data-paginate-base="${s.id}, ca kiểm"`);
    const errorCount = s.api.flatMap(a => (a[4] || '').split(' ')).filter(Boolean).length;
    if (s.api.length >= 2 || errorCount >= 10) {
      add(`${s.id}, đặc tả kỹ thuật`, s.name, 'Trường dữ liệu.', h2('Trường dữ liệu', V.fields(s)), `data-paginate="rows" data-paginate-base="${s.id}, trường dữ liệu"`);
      s.api.forEach((a, k) => {
        const errors = (a[4] || '').split(' ').filter(Boolean).length;
        add(`${s.id}, API ${k + 1}/${s.api.length}`, s.name, 'Yêu cầu và kết quả trả về.', V.api(s, false, [a], errors > 8 ? 'payload' : 'all'));
        if (errors > 8) add(`${s.id}, mã lỗi API ${k + 1}/${s.api.length}`, s.name, 'Mã nghiệp vụ và cách hiểu.', V.api(s, false, [a], 'errors'));
      });
    } else add(`${s.id}, đặc tả kỹ thuật`, s.name, 'Trường dữ liệu và API đề xuất.', dev);
  }
  if (!CUSTOMER) {
    const tableGroups = Array.from({ length: Math.ceil(TABLES.length / 5) }, (_, k) => TABLES.slice(k * 5, (k + 1) * 5));
    tableGroups.forEach((t, k) => add('Dữ liệu', `Mô hình dữ liệu ${k + 1}/${tableGroups.length}`, TABLES.length + ' bảng của cả 14 module. Tên bảng và kiểu dữ liệu là đề xuất.', V.tables(t)));
  }
  add('Dữ liệu', 'Dữ liệu nền', 'Năm SKU phủ đủ kiểu theo dõi. Bản JSON đầy đủ chép được từ trang web.', V.items());
  if (!CUSTOMER) add('Dữ liệu', 'Quy ước cho đội phát triển', 'Áp dụng cho mọi module.', V.conventions());
  add('Kiểm thử & góp ý', 'Tổ chức kiểm thử nghiệm thu với người dùng (UAT) theo bộ phận', `${UAT_SCENARIOS.length} kịch bản cho ${UAT_GROUPS.length} nhóm. Đây là kế hoạch đề xuất, chưa phải kết quả nghiệm thu thật.`, V.uatSummary() + '<br>' + h2('Ai kiểm phần nào, ai ký', V.uatGroups()));
  if (!CUSTOMER) {
    UAT_GROUPS.forEach(g => add('Kiểm thử & góp ý', g.name, `${g.goal} Người phụ trách: ${g.external ? 'đại diện từng chủ hàng' : uatName(g.lead)}.`, V.uatGroup(g), `data-paginate="rows" data-paginate-base="Kiểm thử & góp ý, ${g.name}"`));
    add('Kiểm thử & góp ý', 'Quy trình xử lý góp ý và lỗi', 'Một vấn đề một phiếu; người báo kiểm lại trước khi đóng.', V.uatWorkflow());
    add('Kiểm thử & góp ý', 'Mức độ và thời hạn xử lý', 'Phân loại theo tác động nghiệp vụ, không trộn đề xuất mới với lỗi chặn nghiệm thu.', V.uatSeverity());
    add('Kiểm thử & góp ý', 'Mẫu ghi góp ý hoặc báo lỗi', 'Catalog tĩnh không gửi dữ liệu lên máy chủ; chép mẫu vào công cụ quản lý lỗi chung của nhóm.', V.uatFeedback());
    add('Kiểm thử & góp ý', 'Sổ theo dõi góp ý và lỗi', 'Mỗi dòng một vấn đề; người phụ trách kiểm thử (QA) gộp trùng nhưng giữ người báo để kiểm lại.', V.uatLog());
    add('Kiểm thử & góp ý', 'Điều kiện đóng đợt UAT và bảng ký', 'Chỉ ký khi toàn bộ kịch bản được phân công đã chạy đạt và không còn lỗi BLOCKER hoặc HIGH mở.', V.uatSignoff());
  }
  if (!CUSTOMER && DECISIONS_OPEN.length) add('Theo dõi', 'Điểm cần chốt', 'Các giá trị trong giao diện mẫu và ca kiểm là đề xuất cho tới khi được chốt.', V.decisions(), 'id="can-chot"');
  if (!CUSTOMER) {
    const per = 16, parts = Math.ceil(DECISIONS_DONE.length / per);
    for (let k = 0; k < parts; k++) add('Theo dõi', `Đã chốt ${k + 1}/${parts}`, 'Quyết định của người phụ trách và phần đã sửa theo.', V.decided(DECISIONS_DONE.slice(k * per, (k + 1) * per)));
  }
  const gn = Math.ceil(GLOSSARY.length / 2);
  [GLOSSARY.slice(0, gn), GLOSSARY.slice(gn)].forEach((g, k) => add('Theo dõi', `Thuật ngữ ${k + 1}/2`, 'Cách gọi thống nhất trên giao diện, tài liệu và trong mã nguồn.', V.glossary(g), k === 0 ? 'id="thuat-ngu"' : ''));
  document.body.insertAdjacentHTML('beforeend', pages.map(p => p + '<footer class="ft"><span>Catalog nghiệp vụ NexoraWMS</span><span></span></footer></section>').join(''));

  // Chia bảng theo chiều cao thực tế ở cỡ 100%. Một ca quá cao vẫn được giữ nguyên một trang để không cắt ngữ cảnh.
  function paginateTables() {
    for (const original of [...document.querySelectorAll('.page[data-paginate="rows"]')]) {
      const table = original.querySelector('.bd table'), rows = [...(table?.tBodies[0]?.rows || [])];
      if (!table || rows.length < 2) continue;
      const body = original.querySelector('.bd'), content = body.querySelector('.in');
      const fixed = content.offsetHeight - table.offsetHeight, head = table.tHead?.offsetHeight || 0;
      const budget = body.clientHeight - 26 - fixed - head - 4, chunks = [];
      let chunk = [], used = 0;
      for (const row of rows) {
        const height = row.offsetHeight;
        if (chunk.length && used + height > budget) { chunks.push(chunk); chunk = []; used = 0; }
        chunk.push(row); used += height;
      }
      if (chunk.length) chunks.push(chunk);
      const fragment = document.createDocumentFragment(), base = original.dataset.paginateBase;
      chunks.forEach((part, i) => {
        const page = original.cloneNode(true);
        page.querySelector('tbody').replaceChildren(...part.map(row => row.cloneNode(true)));
        if (chunks.length > 1) page.querySelector('.hd small').textContent = `${base} ${i + 1}/${chunks.length}`;
        fragment.append(page);
      });
      original.replaceWith(fragment);
    }
    const all = [...document.querySelectorAll('.page')];
    all.forEach((p, i) => { const pageNo = p.querySelector('.ft span:last-child'); if (pageNo) pageNo.textContent = `${i + 1} / ${all.length}`; });
    document.querySelectorAll('[data-page-for]').forEach(el => {
      const target = document.getElementById(`module-${el.dataset.pageFor}`), page = target?.closest('.page');
      if (page) el.textContent = all.indexOf(page) + 1;
    });
  }
  paginateTables();
  // Chọn cỡ vừa trang nhưng tránh phóng quá lớn ở trang ít nội dung; trang co dưới 0,6 hoặc tràn bị tools/pdf.cjs báo lỗi.
  window.fitPages = () => [...document.querySelectorAll('.bd')].map((b, i) => { const n = b.firstElementChild, w = b.clientWidth - 80, h = b.clientHeight - 26, mk = n.querySelector('.mk');
    if (mk) { n.style.width = 'max-content'; const z = Math.min(1.08, w / n.offsetWidth, h / n.offsetHeight); n.style.transform = `translate(${(w - n.offsetWidth * z) / 2}px,0) scale(${z})`; return [i + 2, +z.toFixed(2)]; }
    let z = 1.18; do { z -= .02; n.style.width = w / z + 'px'; } while (n.offsetHeight * z > h && z > .6); n.style.transform = `scale(${z})`; return [i + 2, +z.toFixed(2), n.offsetHeight * z > h ? 'TRÀN' : '']; });
}
