// Nội dung dùng chung cho mọi module
const ASN_STATUS = { DRAFT: ['Nháp', 'n'], SCHEDULED: ['Đã hẹn cửa', 'b'], ARRIVED: ['Xe đã đến', 'b'], RECEIVING: ['Đang nhận', 'o'], RECEIVED: ['Đã nhận xong', 'o'], CLOSED: ['Đã chốt', 'g'], REJECTED: ['Không tiếp nhận', 'r'], CANCELLED: ['Đã hủy', 'n'] };
const STOCK_STATUS = {
  RECEIVED: ['Chờ cất', 'b', 'Đã đếm, còn nằm ở khu nhận. Chưa bán được.'],
  PENDING_QC: ['Chờ kiểm', 'o', 'SKU bắt buộc kiểm chất lượng, chưa có kết quả.'],
  AVAILABLE: ['Khả dụng', 'g', 'Đã nằm đúng ô lưu trữ. Chỉ trạng thái này được phân bổ cho đơn xuất.'],
  HOLD: ['Tạm giữ', 'n', 'Vượt số lượng, cận hạn hoặc không đạt kiểm. Chờ Quản lý kho hoặc Phó quyết định.'],
  DAMAGED: ['Hỏng', 'r', 'Phát hiện sau khi ký biên bản, nằm ở khu cách ly. Chờ chuyến xe sau trả bên giao, hoặc chờ hủy nếu hỏng do kho.'],
  SCRAPPED: ['Đã hủy', 'n', 'Hàng đã được hủy sau khi duyệt. Không còn trong tồn khả dụng và không thể khôi phục.']
};
// Kho giữ hai loại hàng; một phiếu nhập và một pallet chỉ thuộc một loại
const KIND = { BUY: ['Hàng nội bộ', 'n'], STORE: ['Hàng gửi', 'b'] };
const CONTRACT_KIND = { BUY: ['Mua bán', 'n'], STORE: ['Gửi kho', 'b'] };
// [việc, hàng nội bộ, hàng gửi]
const KINDS = [
  ['Chủ hàng', 'Công ty', 'Đối tác gửi hàng'],
  ['Chứng từ để nhập', 'PO, nạp từ file Excel', 'Yêu cầu gửi hàng của đối tác'],
  ['Hợp đồng áp dụng', 'Mua bán: giá mua, hạn dùng tối thiểu', 'Gửi kho: phí dịch vụ, giá trị khai báo, bồi thường, hạn dùng tối thiểu'],
  ['Giao thiếu', 'Giữ PO mở hoặc đóng phần thiếu', 'Ghi theo số thực nhận'],
  ['Giao vượt, hàng cận hạn', 'Quản lý kho quyết định (Phó thay khi Quản lý kho vắng)', 'Theo hợp đồng: chờ chủ hàng đồng ý hoặc chỉ cần báo, rồi Quản lý kho (Phó thay khi vắng) duyệt nhận'],
  ['Hỏng do bên giao', 'Trả lại nhà cung cấp', 'Trả lại chủ hàng'],
  ['Hỏng do kho', 'Công ty ghi hao hụt, nhà cung cấp vẫn nhận đủ tiền', 'Kho bồi thường chủ hàng theo hợp đồng'],
  ['Khi chốt phiếu', 'File Excel để trả tiền nhà cung cấp', 'Biên nhận gửi kho và số pallet để tính phí'],
  ['Hết hợp đồng', 'Không nhận hàng', 'Không nhận thêm, hàng còn lại để trong kho tới khi xuất hết']
];
// Phí dịch vụ kho: [tên, đơn giá tính cho, đơn vị khối lượng]
const FEE_LABEL = {
  PALLET_DAY: ['Lưu kho theo pallet', 'mỗi pallet, mỗi ngày', 'pallet × ngày'], M2_MONTH: ['Lưu kho theo diện tích', 'mỗi m², mỗi tháng', 'm²'], MONTH_FLAT: ['Lưu kho trọn gói', 'mỗi tháng', 'tháng'],
  PALLET_IN: ['Phí nhập', 'mỗi pallet', 'pallet'], PALLET_OUT: ['Phí xuất', 'mỗi pallet', 'pallet'],
  ORDER_CANCEL: ['Phí hủy đơn xuất', 'mỗi đơn', 'đơn'], RETURN_IN: ['Phí nhận và phân loại hàng trả', 'mỗi phiếu', 'phiếu']
};
const MODULES = [
  { id: 'RP', name: 'Báo cáo & cảnh báo', level: 4, job: 'Tồn hiện tại, tuổi hàng, cận hạn và độ chính xác kiểm kê.', screens: null, needs: 'Đọc sổ biến động tồn', ready: true, page: 'bao-cao' },
  { id: 'AD', name: 'Quản trị & phân quyền', level: 4, job: 'Mức chung của kho, bật tắt module, bộ phận và người dùng, quyền theo từng việc, ủy quyền có thời hạn.', screens: null, more: ['Nhật ký thao tác'], needs: 'Mọi module dùng chung', ready: true, page: 'quan-tri' },
  { id: 'IG', name: 'Trao đổi file Excel', level: 4, job: 'Nạp PO và SKU từ Excel; xuất kết quả nhập và bảng phí cho kế toán.', screens: null, needs: 'PO, đơn xuất, phiếu nhập đã chốt', ready: true, page: 'trao-doi-excel' },
  { id: 'PT', name: 'Cổng chủ hàng', level: 4, job: 'Đối tác gửi hàng tự tạo yêu cầu nhập, xuất, xem tồn và phí của mình.', screens: null, needs: 'Tồn kho, tính phí', ready: true, page: 'cong-chu-hang' },
  { id: 'TR', name: 'Điều chuyển & bổ sung', level: 3, job: 'Chuyển giữa kho, chuyển ô, bổ sung hàng xuống ô lấy lẻ.', screens: null, needs: 'Tồn kho, sơ đồ kho', ready: true, page: 'dieu-chuyen' },
  { id: 'CC', name: 'Kiểm kê & điều chỉnh', level: 3, job: 'Kiểm kê xoay vòng theo ô, mã hàng, chủ hàng; người đếm không thấy số sổ, đếm lại khác người, duyệt chênh lệch rồi chốt phiếu điều chỉnh.', screens: null, needs: 'Tồn kho', ready: true, page: 'kiem-ke' },
  { id: 'RT', name: 'Hàng trả', level: 3, job: 'Đại lý trả về, trả nhà cung cấp, phân loại và nhập lại kho.', screens: null, needs: 'Nhập kho, xuất kho', ready: true, page: 'hang-tra' },
  { id: 'BI', name: 'Tính phí & đối soát', level: 3, job: 'Cộng phí lưu kho, nhập, xuất và dịch vụ riêng của hàng gửi theo kỳ, đối soát với chủ hàng rồi chốt kỳ.', screens: null, needs: 'Hợp đồng gửi kho, sổ biến động tồn', ready: true, page: 'tinh-phi' },
  { id: 'IN', name: 'Nhập kho', level: 2, job: 'Nhận hàng nội bộ và hàng gửi, từ phiếu nhập đến khi hàng nằm đúng ô.', screens: null, needs: 'PO hoặc yêu cầu gửi hàng, SKU, vị trí, hợp đồng', ready: true, page: 'nhap-kho' },
  { id: 'IV', name: 'Tồn kho', level: 2, job: 'Tồn theo chủ hàng, ô, LPN, lô, serial; tách/gộp pallet; thu hồi lô; khóa/mở hàng; truy xuất.', screens: null, needs: 'Sổ biến động tồn', ready: true, page: 'ton-kho' },
  { id: 'OU', name: 'Xuất kho', level: 2, job: 'Phân bổ FEFO theo chủ hàng, ưu tiên lô cận hạn, lấy hàng, đóng gói, bàn giao xe.', screens: null, needs: 'Tồn khả dụng', ready: true, page: 'xuat-kho' },
  { id: 'MD', name: 'Dữ liệu gốc', level: 1, job: 'SKU, đơn vị tính, nhà cung cấp, điểm nhận hàng.', screens: null, needs: 'Không phụ thuộc', ready: true, page: 'du-lieu-goc' },
  { id: 'CT', name: 'Hợp đồng đối tác', level: 1, job: 'Hợp đồng mua bán ghi giá mua; hợp đồng gửi kho ghi phí dịch vụ, bồi thường. Mẫu sẵn cho từng kiểu đối tác, và phiếu ngoại lệ khi cần làm khác một lần.', screens: null, needs: 'Đối tác, SKU', ready: true, page: 'hop-dong' },
  { id: 'LO', name: 'Sơ đồ kho', level: 1, job: 'Kho, khu, dãy, tầng, ô; tải trọng, nhiệt độ, cửa nhận.', screens: null, needs: 'Không phụ thuộc', ready: true, page: 'so-do-kho' }
];
const ROLES = [
  ['PLANNER', 'Điều phối nhập'], ['RECEIVER', 'Nhân viên nhận hàng'], ['FORKLIFT', 'Nhân viên xe nâng'], ['PICKER', 'Nhân viên xuất'], ['QC', 'Nhân viên QC'],
  ['MANAGER', 'Quản lý kho'], ['DEPUTY', 'Phó quản lý kho'], ['ACCOUNTANT', 'Kế toán kho'], ['CHIEF_ACC', 'Kế toán trưởng'], ['LEGAL', 'Nhân viên pháp lý'], ['ADMIN', 'Quản trị hệ thống']
];
// X xem · L làm · D duyệt · C cấu hình. LD là có cả hai quyền Làm và Duyệt.
// Module đã đặc tả: suy ra từ SEED.permissions, nên bảng này luôn khớp với quyền theo từng việc. Module dự kiến ghi tay.
const MATRIX = {};
const MODULE_VIEW = {
  MD: 'PLANNER RECEIVER FORKLIFT PICKER QC MANAGER DEPUTY ACCOUNTANT CHIEF_ACC LEGAL ADMIN',
  LO: 'PLANNER RECEIVER FORKLIFT PICKER QC MANAGER DEPUTY ADMIN',
  CT: 'PLANNER MANAGER DEPUTY ACCOUNTANT CHIEF_ACC LEGAL',
  IN: 'PLANNER RECEIVER QC FORKLIFT MANAGER DEPUTY ACCOUNTANT CHIEF_ACC',
  IV: 'PLANNER RECEIVER QC FORKLIFT PICKER MANAGER DEPUTY ACCOUNTANT CHIEF_ACC LEGAL',
  OU: 'PLANNER PICKER MANAGER DEPUTY ACCOUNTANT CHIEF_ACC',
  TR: 'PLANNER FORKLIFT PICKER MANAGER DEPUTY ACCOUNTANT CHIEF_ACC',
  CC: 'PLANNER RECEIVER FORKLIFT PICKER QC MANAGER DEPUTY ACCOUNTANT CHIEF_ACC LEGAL',
  RT: 'PLANNER RECEIVER QC MANAGER DEPUTY ACCOUNTANT CHIEF_ACC',
  BI: 'PLANNER MANAGER DEPUTY ACCOUNTANT CHIEF_ACC LEGAL',
  RP: 'PLANNER MANAGER DEPUTY ACCOUNTANT CHIEF_ACC ADMIN',
  IG: 'PLANNER ACCOUNTANT CHIEF_ACC MANAGER DEPUTY ADMIN',
  PT: 'PLANNER MANAGER DEPUTY ACCOUNTANT CHIEF_ACC ADMIN',
  AD: 'MANAGER DEPUTY ADMIN'
};
const ACTIONS = SEED.permissions.map(p => [p.label, p.roles.join(' '), p.screen, p.type]);
const PERM_TYPE = { VIEW: ['Xem', 'n', 'X'], DO: ['Làm', 'b', 'L'], APPROVE: ['Duyệt', 'g', 'D'], CONFIG: ['Cấu hình', 'o', 'C'] };
Object.entries(MODULE_VIEW).forEach(([m, view]) => { MATRIX[m] = ROLES.map(([r]) => { const t = ['DO', 'APPROVE', 'CONFIG'].filter(k => SEED.permissions.some(p => p.module === m && p.type === k && p.roles.includes(r))).map(k => PERM_TYPE[k][2]).join(''); return t || (view.split(' ').includes(r) ? 'X' : '-'); }).join(' '); });
// Module mà một vai trò thấy trong menu: kho đã bật và vai trò có ít nhất quyền xem
const seesModule = (role, m, on = SEED.warehouseModules[SEED.warehouse.code]) => on.includes(m) && MATRIX[m].split(' ')[ROLES.findIndex(r => r[0] === role)] !== '-';
const PRINCIPLES = [
  { t: 'Vị trí có một mã duy nhất', d: 'Kho → khu → dãy → tầng → ô. Nhãn dán trên kệ, máy quét và báo cáo đều dùng đúng mã này.', k: 'loc' },
  { t: 'Tồn luôn lưu bằng đơn vị gốc', d: 'Người dùng nhập thùng hay pallet tùy ý; hệ thống quy về đơn vị nhỏ nhất và giữ lại đơn vị đã nhập để đối chiếu.', k: 'uom' },
  { t: 'Mỗi kiện hàng mang một mã LPN', d: 'LPN là mã dán trên pallet hoặc thùng, giống biển số của kiện hàng. Một LPN chứa được nhiều mã hàng và nhiều lô, miễn là cùng chủ, cùng trạng thái, cùng nhiệt độ bảo quản và không thuộc các nhóm kỵ nhau. Quét một mã là di chuyển cả kiện.', k: 'lpn' },
  { t: 'Mỗi pallet có một chủ hàng', d: 'Chủ hàng là công ty hoặc một đối tác gửi hàng. Tồn, xuất kho, bồi thường và tính phí đều tách theo chủ. Không xếp chung hai chủ trên một pallet.', k: 'owner' },
  { t: 'Lô, hạn dùng và serial đi cùng hàng', d: 'Bật theo từng mã hàng. Khi đã bật thì bắt buộc ở mọi bước, để xuất hàng gần hết hạn trước (FEFO) và tra lại được nguồn gốc.', k: 'track' },
  { t: 'Trạng thái quyết định hàng có bán được không', d: 'Chỉ hàng Khả dụng mới được phân bổ cho đơn xuất.', k: 'status' },
  { t: 'Tồn chỉ đổi qua sổ biến động', d: 'Không module nào sửa thẳng số tồn. Mỗi thay đổi ghi một dòng: ai, lúc nào, từ đâu, đến đâu, bao nhiêu. Dòng đã ghi không sửa, không xóa.', k: 'ledger' }
];
const GLOSSARY = [
  ['WMS', 'Hệ thống quản lý kho: theo dõi hàng, vị trí, tồn, nhập/xuất, kiểm kê và các chứng từ liên quan.', 'Warehouse Management System'],
  ['UOM', 'Đơn vị đo của hàng, ví dụ hộp, thùng, pallet. Base UOM là đơn vị nhỏ nhất dùng để lưu tồn.', 'Unit of Measure'],
  ['QC', 'Kiểm soát chất lượng tại kho: kiểm hàng, ghi đạt/không đạt, tách hàng hỏng hoặc tạm giữ.', 'Quality Control — Kiểm soát chất lượng'],
  ['QA', 'Bảo đảm chất lượng của quá trình và phần mềm; trong catalog, QA phối hợp kiểm thử và theo dõi lỗi. Khác QC là kiểm trực tiếp hàng hóa.', 'Quality Assurance — Bảo đảm chất lượng'],
  ['UAT', 'Người dùng thật kiểm theo kịch bản trước khi nghiệm thu. Kế hoạch UAT trong catalog không đồng nghĩa đã nghiệm thu.', 'User Acceptance Testing — Kiểm thử chấp nhận với người dùng'],
  ['API', 'Cách hai hệ thống trao đổi dữ liệu theo quy ước rõ ràng: đường dẫn, dữ liệu gửi, kết quả và lỗi.', 'Application Programming Interface'],
  ['OpenAPI', 'Cách mô tả API thành một file chuẩn để review, tạo client/server stub và viết contract test. File trong catalog là concept, không phải API đang chạy.', 'OpenAPI Specification'],
  ['JSON', 'Định dạng dữ liệu dạng khóa–giá trị, dùng trong API, dữ liệu nền và snapshot của chứng từ.', 'JavaScript Object Notation'],
  ['UUID', 'Mã định danh ngẫu nhiên đủ duy nhất cho file, approval hoặc bản ghi; không chứa nghĩa nghiệp vụ như số chứng từ.', 'Universally Unique Identifier'],
  ['HTTP', 'Giao thức web dùng cho API. Method như GET/POST nói hành động; status như 200/403/409 nói nhóm kết quả, còn mã nghiệp vụ nằm trong body.', 'HyperText Transfer Protocol'],
  ['VAT', 'Thuế giá trị gia tăng. Catalog tính phí chưa gồm VAT; hóa đơn và thuế do phần mềm kế toán xử lý.', 'Value Added Tax — Thuế giá trị gia tăng'],
  ['SOD', 'Nguyên tắc tách người thực hiện và người duyệt. Một người không được tự duyệt công việc đã tạo.', 'Segregation of Duties — Tách bạch trách nhiệm'],
  ['CORS', 'Quy tắc trình duyệt kiểm soát một web ở domain này gọi API ở domain khác. Backend phải cấu hình trước khi mở API thật.', 'Cross-Origin Resource Sharing'],
  ['CSRF', 'Tấn công lợi dụng phiên đăng nhập để gửi lệnh trái phép. API dùng session cookie cần có biện pháp chống CSRF khi triển khai.', 'Cross-Site Request Forgery'],
  ['ASN', 'Phiếu nhập dự kiến: báo trước hàng gì, bao nhiêu và khi nào tới kho.', 'Advanced Shipping Notice — Thông báo giao hàng trước'], ['PO', 'Đơn mua hàng, nạp từ file Excel của bộ phận Mua hàng. Một PO có thể giao thành nhiều phiếu nhập (ASN).', 'Purchase Order — Đơn đặt mua'],
  ['Hàng nội bộ', 'Hàng công ty đã mua. Nhập theo PO và trả tiền theo giá mua trong hợp đồng.'], ['Hàng gửi', 'Hàng của đối tác nhờ kho giữ. Kho thu phí dịch vụ, không trả tiền hàng.'], ['Chủ hàng', 'Bên sở hữu hàng trên pallet: công ty hoặc đối tác gửi hàng.'],
  ['Mẫu hình thái đối tác', 'Bộ điền sẵn cho một kiểu hợp tác: các bước cần làm, chính sách và phí. Soạn hợp đồng thì chép từ mẫu rồi sửa.'], ['Phiếu ngoại lệ', 'Cho phép đúng một việc vượt mức hợp đồng, có số lượng, lý do và ngày hết hạn.'], ['Chuyển thẳng', 'Hàng vừa nhận được đưa sang xe giao luôn, không cất lên kệ. Còn gọi là cross-dock.'], ['Đối tác', 'Bên bán hàng cho công ty hoặc gửi hàng ở kho. Một đối tác có thể làm cả hai và dùng chung một mã NCC.'], ['Yêu cầu gửi hàng', 'Thông báo của chủ hàng: gửi hàng gì, bao nhiêu, khi nào tới. Dùng thay cho PO với hàng gửi.'],
  ['Giá trị khai báo', 'Giá trị một đơn vị hàng gửi, ghi trong hợp đồng gửi kho. Chỉ dùng để tính bồi thường.'], ['Biên nhận gửi kho', 'Chứng từ tạo khi chốt phiếu hàng gửi, ghi số lượng hàng kho đã nhận giữ cho chủ hàng.'],
  ['SKU', 'Mã phân biệt từng loại hàng được quản lý riêng, ví dụ MILK-1L. Không phải mã từng kiện hay từng chiếc.', 'Stock Keeping Unit — Mã hàng'], ['Đơn vị gốc', 'Đơn vị nhỏ nhất của mã hàng (hộp, bao, cái). Mọi số tồn được lưu theo đơn vị này.'],
  ['LPN', 'Mã dán trên pallet hoặc thùng để quét và theo dõi cả kiện. LPN là mã kiện, không phải mã loại hàng như SKU.', 'License Plate Number — Mã kiện hàng'], ['Lô', 'Nhóm hàng cùng đợt sản xuất, xác định bằng chủ hàng + mã hàng + số lô. Trong cùng tổ hợp đó, hàng phải có một hạn dùng.'],
  ['Pallet hỗn hợp', 'Pallet có từ hai dòng hàng trở lên, khác mã hàng hoặc khác lô. Tồn, FEFO và truy xuất tính theo từng dòng.'], ['Mức đầy', 'Tổng tỉ lệ số lượng so với pallet chuẩn của mọi dòng trên pallet. Không quá 100%.'],
  ['FEFO', 'Hàng có hạn dùng gần nhất được xuất trước. Trong catalog, hàng cận hạn còn được ưu tiên trước hàng thường theo chính sách hợp đồng.', 'First Expired, First Out — Hết hạn trước, xuất trước'],
  ['FIFO', 'Hàng nhập trước được xuất trước. Khác FEFO là không ưu tiên theo hạn dùng; hợp đồng Minh Phát trong ví dụ chọn FIFO.', 'First In, First Out — Nhập trước, xuất trước'], ['Serial', 'Mã riêng của từng chiếc, không trùng trong toàn hệ thống.'],
  ['Khu nhận', 'Nơi đặt tạm hàng vừa dỡ xuống, trước khi cất lên kệ.'], ['Cất hàng', 'Putaway: đưa pallet từ khu nhận vào ô lưu trữ.'],
  ['Khu cách ly', 'Khu chứa hàng tạm giữ hoặc hỏng, không dùng để phân bổ cho đơn xuất.'], ['Chênh lệch', 'Khác biệt giữa dự kiến và thực nhận: thiếu, thừa, hỏng, cận hạn, không đạt kiểm hoặc lệch nhiệt độ.'],
  ['Đồng kiểm', 'Nhân viên nhận hàng và người giao cùng đếm hàng, cùng xem tình trạng ngay tại cửa.'], ['Biên bản đồng kiểm', 'Kết quả đồng kiểm có chữ ký hai bên. Đây là mốc ghi nhận trách nhiệm về số lượng và tình trạng hàng tại cửa: trước khi ký, bên giao chịu trách nhiệm; sau khi ký, kho chịu trách nhiệm với phần hàng đã nhận, còn lỗi phát hiện sau phải được xác định nguyên nhân theo quy tắc xử lý chênh lệch. Mốc này không làm chuyển quyền sở hữu hàng gửi. Không có chữ ký người giao thì kho không nhận hàng.'],
  ['Người đủ thẩm quyền', 'Quản lý kho hoặc Phó quản lý kho. Quản lý kho được ưu tiên; Phó chỉ thay khi Quản lý kho vắng mặt. Mỗi khung giờ nhận hàng phải có ít nhất một người trực.'], ['Hạn dùng tối thiểu', 'Số ngày hạn dùng còn lại ít nhất khi hàng tới kho. Ghi trong hợp đồng của từng đối tác.'], ['Hàng cận hạn', 'Hàng chưa hết hạn nhưng còn ít ngày hơn mức trong hợp đồng. Không tự động nhận, phải qua quy trình ở IN-12.'], ['Ngày xuất chót', 'Ngày cuối cùng được xuất một lô cận hạn. Quản lý kho (Phó thay khi Quản lý kho vắng) đặt khi duyệt nhận.'], ['Mức chung của kho', 'Giá trị áp dụng cho mọi đối tác khi hợp đồng của họ không ghi mức riêng. Quản lý kho đặt ở màn hình Cài đặt kho.'], ['Mức riêng theo hợp đồng', 'Giá trị hai bên đã thỏa thuận, ghi trong hợp đồng hoặc phụ lục. Được dùng trước mức chung của kho, miễn là đúng luật.'], ['Mức pháp luật', 'Giới hạn do văn bản luật đặt, ví dụ kiểm ít nhất 10% số thùng. Pháp lý nhập, Quản lý kho duyệt. Hợp đồng và mức chung phải nằm trong giới hạn này.'], ['Quy tắc cứng', 'Điều kho luôn làm, không ai đổi được trong phần mềm. Màn hình hiện hình ổ khóa kèm lý do.'], ['Ủy quyền', 'Giao một số việc của mình cho người khác trong vài ngày. Hết ngày thì quyền tự thu lại.'], ['Đếm không thấy số', 'Người đếm chỉ thấy tên hàng, không thấy số dự kiến, để khỏi đếm theo số có sẵn.'], ['Bộ phận', 'Nhóm người dùng trong kho, ví dụ Vận hành kho hay Kế toán. Bộ phận quyết định người đó được nhận vai trò nào, mở phần mềm thấy màn hình nào trước và có thấy số tiền không.'], ['Kiêm vai trò', 'Một người giữ từ hai vai trò trong cùng bộ phận, ví dụ vừa nhận hàng vừa xuất hàng.'], ['Kỳ tính phí', 'Khoảng ngày gom vào một bảng phí. Mặc định là một tháng; hợp đồng có thể chọn ngày chốt khác, ví dụ ngày 25.'], ['Pallet × ngày', 'Cách đếm tiền lưu kho: 2 pallet nằm 10 ngày là 20 pallet × ngày.'], ['Bảng phí', 'Danh sách phí của một chủ hàng trong một kỳ: lưu kho, nhập, xuất, dịch vụ riêng và các khoản cộng trừ.'], ['Đối soát', 'Kho và chủ hàng cùng xem bảng phí, đồng ý từng dòng hoặc nêu số khác kèm chứng từ.'], ['Chốt kỳ', 'Khóa bảng phí sau khi hai bên đã thống nhất. Sai sót phát hiện sau ghi vào kỳ kế tiếp.'], ['Phí tối thiểu', 'Số tiền ít nhất chủ hàng trả mỗi kỳ. Phí thực tế thấp hơn thì thêm một dòng bù cho đủ.'], ['Phụ lục', 'Văn bản sửa giá hoặc điều khoản của hợp đồng đang chạy, có ngày bắt đầu riêng.'],
  ['Lỗi ẩn', 'Hỏng có từ trước nhưng không thấy được lúc đồng kiểm, ví dụ hộp rỉ bên trong thùng còn nguyên.'], ['Trả theo xe', 'Hàng hỏng thấy lúc đồng kiểm quay về ngay trên xe vừa giao, không vào kho và không có mã LPN.'], ['Điều khoản bồi thường', 'Cách tính tiền trong hợp đồng gửi kho, dùng khi kho làm hỏng hoặc làm mất hàng gửi.'],
  ['Phiếu bồi thường', 'Ghi số lượng và số tiền kho trả cho chủ hàng khi hàng gửi hỏng hoặc mất do lỗi của kho.'], ['Ghi hao hụt', 'Ghi phần hàng nội bộ bị kho làm hỏng thành chi phí của công ty.'],
  ['File nhập kho', 'File Excel hệ thống tạo khi chốt phiếu hàng nội bộ, để kế toán đối chiếu hóa đơn và trả tiền nhà cung cấp.']
];
