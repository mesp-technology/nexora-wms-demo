// Module nền Dữ liệu gốc (MD-01..03) và Sơ đồ kho (LO-01..03).
Object.assign(LABELS, {
  MD_SKU_REQUIRED: 'Cần nhập đầy đủ mã hàng, tên hàng và đơn vị gốc.', MD_UOM_INVALID: 'Hệ số quy đổi phải là số nguyên dương và đơn vị gốc bằng 1.',
  MD_WEIGHT_INVALID: 'Khối lượng một đơn vị gốc phải lớn hơn 0.', MD_GROUP_INVALID: 'Chọn một nhóm hàng có trong danh mục. Nhóm này quyết định hàng nào không được để cạnh nhau.', MD_SERIAL_EXPIRY_CONFLICT: 'Bản này chưa hỗ trợ SKU vừa quản lý serial vừa quản lý hạn dùng cùng lúc.',
  MD_TRACKING_LOCKED: 'Mã hàng đã có tồn kho nên không đổi được cách theo dõi lô, hạn dùng, serial hoặc đơn vị gốc.',
  MD_PARTNER_REQUIRED: 'Cần nhập mã đối tác và tên đầy đủ.', MD_PARTNER_HAS_STOCK: 'Đối tác vẫn còn hàng trong kho nên chưa thể ngừng hoạt động.',
  MD_PARTNER_ACTIVE_CONTRACT: 'Đối tác vẫn còn hợp đồng hiệu lực nên chưa thể khóa.', MD_SKU_DUPLICATE: 'Mã hàng bị trùng trong cùng file nạp.',
  LO_CODE_INVALID: 'Mã ô phải đúng chuẩn Khu-Dãy-Tầng-Ô, ví dụ A-01-2-03.', LO_ZONE_INVALID: 'Loại khu không hợp lệ.',
  LO_TEMP_INVALID: 'Nhiệt độ ô phải là Thường hoặc Mát.', LO_MAXKG_INVALID: 'Tải trọng tối đa của ô phải lớn hơn 0.',
  LO_OCCUPIED_CHANGE: 'Ô đang chứa pallet nên không đổi được khu hoặc nhiệt độ.', LO_NO_CODES: 'Chọn ít nhất một ô để in nhãn.',
  LO_NOT_FOUND: 'Không tìm thấy mã ô này trong kho.', IG_FILE_EMPTY: 'File tải lên chưa có dòng dữ liệu nào.',
  EXCEL_HAS_ERRORS: 'File Excel có dòng bị lỗi. Sửa hết các dòng báo đỏ rồi nạp lại.',
  LOC_TEMP_MISMATCH: 'Nhiệt độ ô đích không khớp với yêu cầu bảo quản của hàng.'
});
Object.assign(RULES_IN, {
  MD01: { t: 'Đơn vị gốc và nhóm hàng không đổi khi đã có tồn', d: 'Mọi SKU lưu tồn bằng đơn vị nhỏ nhất (hộp, bao, cái). Mỗi SKU còn thuộc một nhóm như Thực phẩm, Hóa phẩm gia dụng hoặc Hàng thông thường. Khi đã phát sinh tồn kho, hệ thống khóa cách theo dõi, đơn vị gốc và nhóm hàng để lịch sử không bị lệch.' },
  MD02: { t: 'Mỗi đối tác có một mã, dùng cho cả mua bán và gửi kho', d: 'Đối tác vừa bán hàng cho công ty vừa thuê kho vẫn dùng một mã NCC. Không khóa được đối tác khi còn hàng trong kho, còn hợp đồng đang chạy hoặc hợp đồng đã ký chờ hiệu lực.' },
  MD03: { t: 'Nạp Excel theo nguyên tắc đúng hết mới lưu', d: 'Khi nạp danh mục mã hàng (SKU) từ Excel, hệ thống kiểm tra từng dòng (trùng mã, thiếu tên, sai hệ số, sai khối lượng). Chỉ cần một dòng lỗi là dừng cả file và chỉ ra đúng các dòng cần sửa.' },
  LO01: { t: 'Mã vị trí thống nhất Khu–Dãy–Tầng–Ô', d: 'Mỗi ô trong kho có một mã duy nhất như A-01-2-03. Nhãn kệ, máy quét và mọi module khác đều tham chiếu đúng mã này.' },
  LO02: { t: 'Không đổi khu hoặc nhiệt độ khi ô đang có pallet', d: 'Mỗi ô có loại khu (Lưu trữ, Cách ly, Khu nhận), nhiệt độ và tải trọng tối đa; có thể gán dành riêng cho một đối tác. Khi đang có hàng thì không được đổi nhiệt độ hoặc khu để tránh xếp sai chuẩn.' },
  LO03: { t: 'In nhãn vị trí gắn kèm mã kho', d: 'Nhãn dán trên kệ luôn in kèm mã kho (ví dụ HCM1-A-01-2-03) dưới dạng chữ lớn và mã vạch để máy quét nhận nhanh từ xa.' }
});
TESTS.push(...[
  ['TC-8101', 'MD-01', 'Thêm SKU mới hợp lệ', 'saveSku', { sku: 'TEA-500', name: 'Trà xanh 500 ml', base: 'chai', uoms: { chai: 1, thùng: 24 }, lot: true, expiry: true, kgBase: 0.55, role: 'ADMIN' }, { code: 'OK', isNew: true }, 'MD01', 'ok'],
  ['TC-8102', 'MD-01', 'Đổi cách theo dõi SKU đã có tồn: bị khóa', 'saveSku', { sku: 'MILK-1L', name: 'Sữa tươi 1 L', base: 'hộp', uoms: { hộp: 1, thùng: 12 }, lot: false, expiry: true, kgBase: 1.05, role: 'ADMIN' }, { code: 'MD_TRACKING_LOCKED' }, 'MD01', 'chan'],
  ['TC-8103', 'MD-01', 'Hệ số quy đổi lẻ: bị chặn', 'saveSku', { sku: 'TEA-500', name: 'Trà xanh', base: 'chai', uoms: { chai: 1, thùng: 12.5 }, kgBase: 0.5, role: 'ADMIN' }, { code: 'MD_UOM_INVALID' }, 'MD01', 'chan'],
  ['TC-8104', 'MD-01', 'Nhóm hàng không có trong danh mục: bị chặn', 'saveSku', { sku: 'TEA-500', name: 'Trà xanh', base: 'chai', uoms: { chai: 1, thùng: 12 }, kgBase: 0.5, group: 'UNKNOWN', role: 'ADMIN' }, { code: 'MD_GROUP_INVALID' }, 'MD01', 'chan'],
  ['TC-8201', 'MD-02', 'Thêm đối tác mới', 'savePartner', { code: 'NCC-007', name: 'Thực phẩm Phương Nam', role: 'ADMIN' }, { code: 'OK', isNew: true }, 'MD02', 'ok'],
  ['TC-8202', 'MD-02', 'Khóa đối tác vẫn còn hàng trong kho: bị chặn', 'savePartner', { code: 'NCC-001', name: 'Thực phẩm Minh Phát', active: false, role: 'ADMIN' }, { code: 'MD_PARTNER_HAS_STOCK' }, 'MD02', 'chan'],
  ['TC-8203', 'MD-02', 'Khóa đối tác không còn hàng nhưng hợp đồng đang chạy: bị chặn', 'savePartner', { code: 'NCC-004', name: 'Gia dụng Tân Hòa', active: false, role: 'ADMIN' }, { code: 'MD_PARTNER_ACTIVE_CONTRACT' }, 'MD02', 'chan'],
  ['TC-8301', 'MD-03', 'Nạp file SKU hợp lệ', 'importSkuRows', { rows: [{ sku: 'TEA-500', name: 'Trà xanh', factor: 24, kgBase: 0.55 }], role: 'ADMIN' }, { code: 'OK', count: 1 }, 'MD03', 'ok'],
  ['TC-8302', 'MD-03', 'File SKU có dòng sai hệ số: dừng cả file', 'importSkuRows', { rows: [{ sku: 'TEA-500', name: 'Trà xanh', factor: 24, kgBase: 0.55 }, { sku: 'TEA-1L', name: 'Trà 1L', factor: 0, kgBase: 1.1 }], role: 'ADMIN' }, { code: 'EXCEL_HAS_ERRORS' }, 'MD03', 'loi'],
  ['TC-8401', 'LO-02', 'Cấu hình ô mới khu riêng cho NCC-002', 'saveLocation', { code: 'B-01-1-03', zone: 'STORAGE', temp: 'AMBIENT', maxKg: 1000, dedicatedTo: 'NCC-002', role: 'MANAGER' }, { code: 'OK', isNew: true }, 'LO01 LO02', 'ok'],
  ['TC-8402', 'LO-02', 'Đổi nhiệt độ ô đang chứa pallet: bị chặn', 'saveLocation', { code: 'A-01-1-01', zone: 'STORAGE', temp: 'COOL', maxKg: 1000, role: 'MANAGER' }, { code: 'LO_OCCUPIED_CHANGE' }, 'LO02', 'chan'],
  ['TC-8403', 'LO-02', 'Mã ô sai định dạng', 'saveLocation', { code: 'A1-02', zone: 'STORAGE', temp: 'AMBIENT', maxKg: 800, role: 'ADMIN' }, { code: 'LO_CODE_INVALID' }, 'LO01', 'chan'],
  ['TC-8501', 'LO-03', 'In nhãn mã vạch 3 ô kệ', 'printLocationLabels', { codes: ['A-01-1-01', 'A-01-1-02', 'C-01-1-03'], role: 'MANAGER' }, { code: 'OK', labels: 3, prefix: 'HCM1' }, 'LO03', 'ok']
].map(asTest));
SCREENS.push(
  { id: 'MD-01', name: 'SKU & đơn vị quy đổi', one: 'Quản lý danh mục mã hàng, đơn vị tính, bảo quản và cờ theo dõi lô/hạn/serial.', dev: 'web', roles: ['PLANNER', 'RECEIVER', 'FORKLIFT', 'PICKER', 'QC', 'MANAGER', 'DEPUTY', 'ACCOUNTANT', 'CHIEF_ACC', 'LEGAL', 'ADMIN'], rules: ['MD01'], printFirst: 'ok',
    states: [['ok', 'Danh sách SKU'], ['chan', 'Bị khóa khi có tồn']],
    stories: [{ id: 'US-8101', as: 'Quản trị hệ thống', want: 'quản lý SKU và hệ số quy đổi tập trung một nơi', so: 'mọi module Nhập, Tồn, Xuất đều dùng đúng đơn vị gốc', p: 'Phải có', ac: [['chưa có tồn kho', 'tạo SKU mới', 'được lưu', 'TC-8101'], ['SKU đã có tồn', 'đổi cờ theo dõi lô', 'bị chặn', 'TC-8102']] }],
    fields: [['sku, name', 'string', 'x', 'Mã duy nhất toàn hệ thống'], ['base_uom, uoms', 'string, json', 'x', 'Đơn vị gốc hệ số = 1'], ['lot, expiry, serial', 'boolean', 'x', 'Khóa khi đã phát sinh tồn; không bật đồng thời expiry và serial'], ['temp, kg_base', 'enum, decimal', 'x', 'Nhiệt độ bảo quản và khối lượng'], ['group_code', 'string(30)', 'x', 'Nhóm hàng; khóa khi đã có tồn, dùng cho quy tắc kỵ nhau']],
    api: [['PUT', '/api/v1/items/TEA-500', { name: 'Trà xanh 500 ml', base_uom: 'chai', uoms: { chai: 1, thùng: 24 }, kg_base: 0.55 }, { code: 'OK', is_new: true }, 'ROLE_NOT_ALLOWED MD_SKU_REQUIRED MD_UOM_INVALID MD_WEIGHT_INVALID MD_TRACKING_LOCKED']] },
  { id: 'MD-02', name: 'Đối tác & chủ hàng', one: 'Danh mục nhà cung cấp và đối tác gửi kho, dùng chung một mã NCC.', dev: 'web', roles: ['PLANNER', 'RECEIVER', 'FORKLIFT', 'PICKER', 'QC', 'MANAGER', 'DEPUTY', 'ACCOUNTANT', 'CHIEF_ACC', 'LEGAL', 'ADMIN'], rules: ['MD02'], printFirst: 'ok',
    states: [['ok', 'Danh sách đối tác'], ['chan', 'Không khóa được']],
    stories: [{ id: 'US-8201', as: 'Quản trị hệ thống', want: 'giữ một mã đối tác cho cả mua bán và gửi kho', so: 'không tách trùng dữ liệu giữa Nhập kho, Hợp đồng và Tính phí', p: 'Phải có', ac: [['thêm đối tác mới', 'bấm Lưu', 'hiện ngay ở Hợp đồng và Nhập kho', 'TC-8201'], ['đối tác còn tồn kho', 'bấm Khóa', 'bị chặn', 'TC-8202'], ['đối tác hết hàng nhưng hợp đồng còn chạy', 'bấm Khóa', 'bị chặn cho tới khi hợp đồng hết hoặc thanh lý', 'TC-8203']] }],
    fields: [['partner_code, name', 'string', 'x', 'Dùng chung BUY và STORE'], ['active', 'boolean', 'x', 'Chỉ khóa khi hết tồn và hết hợp đồng']],
    api: [['PUT', '/api/v1/partners/NCC-007', { name: 'Thực phẩm Phương Nam', active: true }, { code: 'OK', is_new: true }, 'ROLE_NOT_ALLOWED MD_PARTNER_REQUIRED MD_PARTNER_HAS_STOCK MD_PARTNER_ACTIVE_CONTRACT']] },
  { id: 'MD-03', name: 'Nhập dữ liệu gốc từ Excel', one: 'Nạp hàng loạt SKU và hệ số quy đổi từ Excel; lỗi dòng nào báo đúng dòng đó.', dev: 'web', roles: ['PLANNER', 'RECEIVER', 'FORKLIFT', 'PICKER', 'QC', 'MANAGER', 'DEPUTY', 'ACCOUNTANT', 'CHIEF_ACC', 'LEGAL', 'ADMIN'], rules: ['MD03'], printFirst: 'ok',
    states: [['ok', 'File hợp lệ'], ['loi', 'Có dòng lỗi']],
    stories: [{ id: 'US-8301', as: 'Quản trị hệ thống', want: 'nạp nhanh nhiều SKU từ file Excel', so: 'không phải gõ tay khi mở kho mới', p: 'Nên có', ac: [['file có dòng sai hệ số', 'bấm Nạp', 'dừng cả file và chỉ đúng dòng lỗi', 'TC-8302']] }],
    fields: [['file_id', 'uuid', 'x', 'Tệp .xlsx theo mẫu SKU_IMPORT'], ['errors[]', 'json', '', 'Danh sách dòng lỗi và lý do']],
    api: [['POST', '/api/v1/items/import', { file: 'SKU-moi-2027.xlsx' }, { code: 'EXCEL_HAS_ERRORS' }, 'ROLE_NOT_ALLOWED IG_FILE_EMPTY EXCEL_HAS_ERRORS']] },
  { id: 'LO-01', name: 'Sơ đồ khu & ô', one: 'Nhìn tổng quan sức chứa, ô trống, ô mát và ô dành riêng của từng đối tác.', dev: 'web', roles: ['PLANNER', 'RECEIVER', 'FORKLIFT', 'PICKER', 'QC', 'MANAGER', 'DEPUTY', 'ADMIN'], rules: ['LO01'], printFirst: 'ok',
    printFirst: 'ok@1', printAlso: ['ok@2'], states: [['ok', 'Sơ đồ kệ HCM1']],
    stories: [{ id: 'US-8401', as: 'Quản lý kho', want: 'xem ngay ô nào trống, đầy, mát hay dành riêng cho đối tác', so: 'điều phối cất hàng và mở thêm diện tích cho thuê', p: 'Phải có', ac: [['mở sơ đồ HCM1', 'lọc theo khu', 'thấy rõ mã ô, nhiệt độ và pallet đang đặt', null]] }],
    fields: [['location_code', 'string(16)', 'x', 'Chuẩn Khu-Dãy-Tầng-Ô'], ['zone, temp, max_kg', 'enum, enum, int', 'x', ''], ['dedicated_to', 'string(20)', '', 'Mã đối tác thuê khu riêng'], ['pick_face', 'boolean', 'x', 'Ô lấy hàng. Chỉ nhận hàng do lệnh bổ sung đưa xuống']],
    api: [['GET', '/api/v1/warehouses/HCM1/locations', null, { items: SEED.locations.slice(0, 2).map(l => ({ location_code: l.code, zone: l.zone, temp: l.temp, occupied: !!l.lpn })), next_cursor: null, has_next: false }]] },
  { id: 'LO-02', name: 'Cấu hình ô & cửa nhận/xuất', one: 'Thêm ô kệ, đặt tải trọng, nhiệt độ và gán khu riêng cho đối tác.', dev: 'web', roles: ['MANAGER', 'DEPUTY', 'ADMIN'], rules: ['LO01', 'LO02'], printFirst: 'ok',
    states: [['ok', 'Thêm ô khu riêng'], ['chan', 'Ô đang chứa hàng']],
    stories: [{ id: 'US-8402', as: 'Quản lý kho', want: 'gán ô kệ dành riêng cho đối tác thuê m²', so: 'gợi ý cất hàng xếp đúng khu đã ký', p: 'Phải có', ac: [['ô mới cho NCC-002', 'bấm Lưu', 'được tạo', 'TC-8401'], ['ô đang có pallet', 'đổi sang nhiệt độ Mát', 'bị chặn', 'TC-8402']] }],
    fields: [['code', 'string(16)', 'x', 'Đúng chuẩn A-01-2-03'], ['zone, temp, max_kg', 'enum, enum, int', 'x', 'zone: STORAGE, QUARANTINE, RECEIVING; temp: AMBIENT, COOL; max_kg > 0'], ['dedicated_to', 'string(20)', '', 'Đối tác hợp lệ'], ['pick_face', 'boolean', 'x', 'Mặc định là không. Chọn có thì gợi ý cất hàng bỏ qua ô này']],
    api: [['PUT', '/api/v1/locations/B-01-1-03', { zone: 'STORAGE', temp: 'AMBIENT', max_kg: 1000, dedicated_to: 'NCC-002' }, { code: 'OK', is_new: true }, 'ROLE_NOT_ALLOWED LO_CODE_INVALID LO_OCCUPIED_CHANGE LO_MAXKG_INVALID OWNER_UNKNOWN']] },
  { id: 'LO-03', name: 'In nhãn vị trí', one: 'In hàng loạt nhãn mã vạch dán trên kệ kèm mã kho.', dev: 'web', roles: ['MANAGER', 'DEPUTY', 'ADMIN'], rules: ['LO03'], printFirst: 'ok',
    states: [['ok', 'Xem trước nhãn']],
    stories: [{ id: 'US-8501', as: 'Quản lý kho', want: 'in nhãn vị trí kèm mã kho và mã vạch', so: 'nhân viên quét nhanh khi cất và lấy hàng', p: 'Nên có', ac: [['chọn 3 ô', 'bấm In nhãn', 'xuất đúng 3 tem có tiền tố HCM1', 'TC-8501']] }],
    fields: [['codes[]', 'string[]', 'x', 'Ít nhất 1 ô hợp lệ']],
    api: [['POST', '/api/v1/locations/labels', { codes: ['A-01-1-01', 'A-01-1-02', 'C-01-1-03'] }, { code: 'OK', labels: 3, prefix: 'HCM1' }, 'ROLE_NOT_ALLOWED LO_NO_CODES LO_NOT_FOUND']] }
);
TABLES.push(
  ['warehouse', 'Danh sách kho', [['warehouse_code', 'varchar(10)', 'PK'], ['name', 'varchar(80)', ''], ['role', 'varchar(40)', 'Kho chính / chi nhánh']]],
  ['partner', 'Đối tác (mua bán và gửi kho)', [['partner_code', 'varchar(20)', 'PK'], ['name', 'varchar(100)', ''], ['active', 'boolean', 'chỉ tắt khi hết tồn và hợp đồng']]],
  ['item_group', 'Nhóm hàng để kiểm soát xếp cạnh nhau', [['group_code', 'varchar(30)', 'PK'], ['name', 'varchar(100)', ''], ['active', 'boolean', '']]],
  ['item_group_incompatibility', 'Cặp nhóm hàng kỵ nhau', [['rule_code', 'varchar(20)', 'PK'], ['group_a, group_b', 'varchar(30)', 'FK item_group; cặp không thứ tự là duy nhất'], ['reason', 'text', 'Hiện cho người cất hàng'], ['created_by, approved_by', 'varchar', 'Quản lý kho duyệt thay đổi']]]
);
SPEC.push(
  { id: 'MD', page: 'du-lieu-goc', group: 'Module Dữ liệu gốc', home: 'Tổng quan dữ liệu gốc' },
  { id: 'LO', page: 'so-do-kho', group: 'Module Sơ đồ kho', home: 'Tổng quan sơ đồ kho' }
);
