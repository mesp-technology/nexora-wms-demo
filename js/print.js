// Dựng các trang A4 ngang từ cùng nội dung với bản web
{
  const pages = [];
  const add = (sec, t, d, body) => { if (!body || !String(body).trim()) return; pages.push(`<section class="page"><header class="hd"><div><small>${sec}</small><h1>${t}</h1><p>${d}</p></div>${SYM('#DAB660')}</header><div class="bd"><div class="in">${body}</div></div>`); };
  const h2 = (t, b) => `<h2>${t}</h2>${b}`;
  pages.push(`<section class="page cover"><div class="hero"><div class="ht">${SYM('#DAB660')}<h1>Catalog nghiệp vụ<br>NexoraWMS</h1><p>Quy tắc, giao diện, nhu cầu người dùng, ca kiểm và đặc tả API của hệ thống quản lý kho. Bản này có đủ 14 module, từ dữ liệu gốc đến cổng chủ hàng.</p></div>${V.rack()}</div>`);
  add('Nền chung', 'Cách đọc catalog', 'Mỗi màn hình mở đầu bằng giao diện mẫu, sau đó là quy tắc nghiệp vụ, nhu cầu người dùng, ca kiểm và đặc tả kỹ thuật cho đội phát triển. Người không làm kỹ thuật vẫn đọc được phần nghiệp vụ và nhu cầu người dùng.', h2('Mỗi nhóm đọc phần nào', V.teams()) + h2('Tám bước của một phiếu nhập', V.flow()) + `<p class="cap">Tên công ty, người dùng, mã hàng và số liệu đều là dữ liệu mẫu, lấy ngày 12/01/2027 làm ngày vận hành.</p>`);
  add('Nền chung', 'Một kho, hai loại hàng', 'Hai loại dùng chung cửa nhận, đồng kiểm, kiểm chất lượng và cất hàng. Khác nhau ở những việc dưới đây.', V.kinds());
  add('Nền chung', 'Một giá trị được lấy từ đâu', 'Hợp đồng ghi thì dùng mức của hợp đồng, không ghi thì dùng mức chung của kho. Cả hai phải nằm trong giới hạn của luật.', V.layers() + '<br>' + h2(`${SEED.fixedRules.length} quy tắc cứng`, V.hard()));
  add('Nền chung', 'Bản đồ module', 'Tầng dưới phải xong trước thì tầng trên mới chạy được.', V.modules());
  add('Nền chung', 'Nguyên tắc dữ liệu', 'Bảy điều mọi module phải tuân theo, để số tồn ở đâu cũng khớp nhau.', V.principles());
  add('Nền chung', 'Bộ phận sử dụng', 'Bảy bộ phận mẫu lúc mở kho. Mỗi kho tự thêm, gộp hoặc đổi tên ở AD-03.', V.departments());
  add('Nền chung', 'Vai trò & quyền', 'Người làm và người duyệt luôn tách nhau ở các bước ảnh hưởng tới số tồn.', V.matrix());
  [0, 1, 2].forEach(k => { const n = Math.ceil(ACTIONS.length / 3); add('Nền chung', `Ai được làm gì ${k + 1}/3`, 'Quyền lúc mở kho. Quản trị hệ thống bật tắt được từng việc ở AD-02.', V.actions(ACTIONS.slice(k * n, (k + 1) * n))); });
  add('Nhập kho', 'Theo chân phiếu ASN-270112-001', 'Một phiếu báo hàng đến (ASN) gồm ba dòng hàng sinh ra năm mã LPN định danh từng pallet, trong đó 102 và 104 là pallet hỗn hợp. Thùng hỏng đã trả theo xe nên không có LPN; hàng có vấn đề dừng đúng chỗ cần quyết định.', V.track());
  for (const s of SCREENS) {
    if (s.id === 'CT-01') add('Hợp đồng đối tác', 'Một hợp đồng đi qua các bước', 'Giá mua, phí dịch vụ kho, hạn dùng tối thiểu và bồi thường đều lấy từ hợp đồng. Hết hợp đồng thì kho không nhận hàng, trừ phiếu đã ký biên bản trước ngày hết hạn; phiếu đó vẫn được nhận tiếp theo hợp đồng cũ.', V.contractFlow() + '<br>' + h2('Các module dùng hợp đồng ở đâu', V.contractUse()));
    if (s.id === 'CT-07') add('Hợp đồng đối tác', 'Sáu kiểu hợp tác có sẵn mẫu', 'Pháp lý chọn mẫu gần nhất rồi sửa. Kho thêm được mẫu mới, và sửa mẫu không làm đổi hợp đồng đã ký.', V.partnerTypes());
    if (s.id === 'IV-01') add('Tồn kho', 'Hàng đổi trạng thái ra sao', 'Tồn kho luôn tách theo chủ hàng; mọi thay đổi đều ghi thêm một dòng vào sổ biến động.', V.invFlow());
    if (s.id === 'OU-01') add('Xuất kho', 'Năm bước của một đơn xuất', 'Phân bổ đúng chủ hàng, ưu tiên xuất lô hết hạn trước (FEFO), ký bàn giao hai bên mới chốt trừ tồn.', V.outFlow());
    if (s.id === 'BI-01') { add('Tính phí & đối soát', 'Năm bước của một kỳ tính phí', 'Tính tiền giữ hàng theo đúng hợp đồng của từng chủ hàng, hai bên cùng xem rồi mới chốt.', V.billFlow() + '<br>' + h2('Cùng một tháng, mỗi hợp đồng áp dụng bảng phí riêng', V.billCompare())); add('Tính phí & đối soát', 'Cài đặt của Tính phí', 'Mục nào hợp đồng không ghi thì dùng mức chung của kho.', V.settings(['BI'])); }
    if (s.id === 'CC-01') { add('Kiểm kê & điều chỉnh', 'Bốn bước của một đợt kiểm kê', 'Người đếm không thấy số sổ, lệch nhiều thì người khác đếm lại, Quản lý kho duyệt rồi chốt phiếu điều chỉnh.', V.ccFlow()); add('Kiểm kê & điều chỉnh', 'Cài đặt của Kiểm kê', 'Mục nào hợp đồng không ghi thì dùng mức chung của kho.', V.settings(['CC'])); }
    if (s.id === 'AD-01') { add('Quản trị', 'Cài đặt của Nhập kho', 'Mỗi cài đặt thuộc đúng một module. Module khác chỉ đọc.', V.settings(['IN'])); add('Quản trị', 'Cài đặt của các module khác', 'Mỗi cài đặt thuộc đúng một module. Module khác chỉ đọc.', V.settings(['IV', 'OU', 'CT', 'IG'])); add('Quản trị', 'Cài đặt vận hành & cổng chủ hàng', 'Cài đặt theo kho hoặc hợp đồng, tùy định nghĩa của từng mục.', V.settings(['CC', 'TR', 'RT', 'RP', 'PT'])); }
    if (s.id === 'IN-12') add('Nhập kho', 'Quy trình riêng cho hàng cận hạn', 'Dùng khi hạn dùng còn lại ngắn hơn mức trong hợp đồng. Hàng đã hết hạn thì luôn từ chối, không vào quy trình này.', V.shortFlow() + '<br>' + h2('Ví dụ: 480 hũ sữa chua giao ngày 12/01', V.shortExample()));
    CUR = s; const who = s.roles.map(roleName).join(', '), sec = `${s.id}, ${who}, ${DEV[s.dev].toLowerCase()}`, live = !s.states;
    const body = live ? `<div class="phones">${s.id === 'IN-04' ? ph4a(T(s.print[0]).input) : ph5a()}${s.print.map(id => { const i = T(id).input, r = RULES.receive(i); return s.id === 'IN-04' ? ph4b(i, r) : ph5b(i, r); }).join('')}</div>` : MOCK[s.id](s.printFirst || s.states[0][0]);
    add(sec, s.name, s.one, `<div class="mk">${body}</div>`);
    for (const st of s.printAlso || []) { const [base, part] = st.split('@'); add(sec, `${s.name}: ${s.states.find(x => x[0] === base)[1].replace('excel', 'Excel')}${part ? isNaN(part) ? `, nhóm ${part}` : `, phần ${part}` : ''}`, s.one, `<div class="mk">${MOCK[s.id](st)}</div>`); }
    const biz = `<div class="duo"><div>${h2('Quy tắc nghiệp vụ', V.rules(s))}</div><div>${h2('Nhu cầu người dùng & tiêu chí nghiệm thu', V.stories(s))}</div></div>`, ts = TESTS.filter(t => t.screen === s.id), dev = `<div class="duo"><div>${h2('Trường dữ liệu', V.fields(s))}</div><div>${h2('API đề xuất', V.api(s, false))}</div></div>`;
    if (!ts.length) { add(`${s.id}, nghiệp vụ và đặc tả kỹ thuật`, s.name, s.one, biz + '<br>' + dev); continue; }
    if (s.stories.flatMap(u => u.ac).length > 15) { add(`${s.id}, quy tắc`, s.name, s.one, `<div class="two-col">${V.rules(s)}</div>`); add(`${s.id}, nhu cầu người dùng`, s.name, s.one, `<div class="two-col">${V.stories(s)}</div>`); }
    else add(`${s.id}, nghiệp vụ`, s.name, s.one, biz);
    if (ts.length > 6 || s.api.length >= 3 || ['IN-09', 'TR-03'].includes(s.id)) {
      const n = Math.ceil(ts.length / (ts.some(t => t.input.lines) ? 5 : s.id === 'CT-09' ? 3 : s.id === 'OU-06' ? 6 : 12)), per = Math.ceil(ts.length / n);
      for (let k = 0; k < n; k++) add(`${s.id}, ca kiểm${n > 1 ? ` ${k + 1}/${n}` : ''}`, s.name, `${ts.length} ca kiểm.`, V.tests(ts.slice(k * per, (k + 1) * per), false));
      if (s.api.length < 4 && s.api.flatMap(a => (a[4] || '').split(' ')).length < 17 && !['OU-06', 'CT-09', 'BI-05'].includes(s.id)) add(`${s.id}, đặc tả kỹ thuật`, s.name, 'Trường dữ liệu và API đề xuất.', dev);
      else if (['OU-06', 'CT-09'].includes(s.id)) {
        const total = s.api.length + 1;
        add(`${s.id}, đặc tả kỹ thuật 1/${total}`, s.name, 'Trường dữ liệu.', h2('Trường dữ liệu', V.fields(s)));
        s.api.forEach((a, k) => add(`${s.id}, đặc tả kỹ thuật ${k + 2}/${total}`, s.name, `API đề xuất ${k + 1}/${s.api.length}.`, V.api(s, false, [a])));
      } else {
        add(`${s.id}, đặc tả kỹ thuật${s.api.length > 2 ? ' 1/2' : ''}`, s.name, 'Trường dữ liệu và API đề xuất.', `<div class="duo"><div>${h2('Trường dữ liệu', V.fields(s))}</div><div>${h2('API đề xuất', V.api(s, false, s.api.slice(0, 2)))}</div></div>`);
        if (s.api.length > 2) add(`${s.id}, đặc tả kỹ thuật 2/2`, s.name, 'API đề xuất, phần còn lại.', V.api(s, false, s.api.slice(2)));
      }
    }
    else add(`${s.id}, ca kiểm và đặc tả kỹ thuật`, s.name, `${ts.length} ca kiểm, trường dữ liệu và API đề xuất.`, V.tests(ts, false) + '<br>' + dev);
  }
  [TABLES.slice(0, 9), TABLES.slice(9, 18), TABLES.slice(18, 26), TABLES.slice(26, 33), TABLES.slice(33, 40), TABLES.slice(40, 45), TABLES.slice(45, 51), TABLES.slice(51, 60), TABLES.slice(60, 67), TABLES.slice(67)].forEach((t, k) => add('Dữ liệu', `Mô hình dữ liệu ${k + 1}/10`, TABLES.length + ' bảng của cả 14 module. Tên bảng và kiểu dữ liệu là đề xuất.', V.tables(t)));
  add('Dữ liệu', 'Dữ liệu nền', 'Năm SKU phủ đủ kiểu theo dõi. Bản JSON đầy đủ chép được từ trang web.', V.items());
  add('Dữ liệu', 'Quy ước cho đội phát triển', 'Áp dụng cho mọi module.', V.conventions());
  add('Kiểm thử & góp ý', 'Tổ chức kiểm thử nghiệm thu với người dùng (UAT) theo bộ phận', `${UAT_SCENARIOS.length} kịch bản cho ${UAT_GROUPS.length} nhóm. Đây là kế hoạch đề xuất, chưa phải kết quả nghiệm thu thật.`, V.uatSummary() + '<br>' + h2('Ai kiểm phần nào, ai ký', V.uatGroups()));
  UAT_GROUPS.forEach(g => add('Kiểm thử & góp ý', g.name, `${g.goal} Người phụ trách: ${g.external ? 'đại diện từng chủ hàng' : uatName(g.lead)}.`, V.uatGroup(g)));
  add('Kiểm thử & góp ý', 'Quy trình xử lý góp ý và lỗi', 'Một vấn đề một phiếu; người báo kiểm lại trước khi đóng.', V.uatWorkflow());
  add('Kiểm thử & góp ý', 'Mức độ và thời hạn xử lý', 'Phân loại theo tác động nghiệp vụ, không trộn đề xuất mới với lỗi chặn nghiệm thu.', V.uatSeverity());
  add('Kiểm thử & góp ý', 'Mẫu ghi góp ý hoặc báo lỗi', 'Catalog tĩnh không gửi dữ liệu lên máy chủ; chép mẫu vào công cụ quản lý lỗi chung của nhóm.', V.uatFeedback());
  add('Kiểm thử & góp ý', 'Sổ theo dõi góp ý và lỗi', 'Mỗi dòng một vấn đề; người phụ trách kiểm thử (QA) gộp trùng nhưng giữ người báo để kiểm lại.', V.uatLog());
  add('Kiểm thử & góp ý', 'Điều kiện đóng đợt UAT và bảng ký', 'Chỉ ký khi toàn bộ kịch bản được phân công đã chạy đạt và không còn lỗi BLOCKER hoặc HIGH mở.', V.uatSignoff());
  if (DECISIONS_OPEN.length) add('Theo dõi', 'Điểm cần chốt', 'Các giá trị trong giao diện mẫu và ca kiểm là đề xuất cho tới khi được chốt.', V.decisions());
  const per = 16, parts = Math.ceil(DECISIONS_DONE.length / per);
  for (let k = 0; k < parts; k++) add('Theo dõi', `Đã chốt ${k + 1}/${parts}`, 'Quyết định của người phụ trách và phần đã sửa theo.', V.decided(DECISIONS_DONE.slice(k * per, (k + 1) * per)));
  const gn = Math.ceil(GLOSSARY.length / 2);
  [GLOSSARY.slice(0, gn), GLOSSARY.slice(gn)].forEach((g, k) => add('Theo dõi', `Thuật ngữ ${k + 1}/2`, 'Cách gọi thống nhất trên giao diện, tài liệu và trong mã nguồn.', V.glossary(g)));
  document.body.insertAdjacentHTML('beforeend', pages.map((p, i) => p + `<footer class="ft"><span>Catalog nghiệp vụ NexoraWMS</span><span>${i + 1} / ${pages.length}</span></footer></section>`).join(''));
  // Chọn cỡ lớn nhất vừa trang; trang phải co dưới 0,6 hoặc tràn sẽ bị tools/pdf.cjs báo lỗi
  window.fitPages = () => [...document.querySelectorAll('.bd')].map((b, i) => { const n = b.firstElementChild, w = b.clientWidth - 80, h = b.clientHeight - 26, mk = n.querySelector('.mk');
    if (mk) { n.style.width = 'max-content'; const z = Math.min(1, w / n.offsetWidth, h / n.offsetHeight); n.style.transform = `translate(${(w - n.offsetWidth * z) / 2}px,0) scale(${z})`; return [i + 2, +z.toFixed(2)]; }
    let z = 1.36; do { z -= .02; n.style.width = w / z + 'px'; } while (n.offsetHeight * z > h && z > .6); n.style.transform = `scale(${z})`; return [i + 2, +z.toFixed(2), n.offsetHeight * z > h ? 'TRÀN' : '']; });
}
