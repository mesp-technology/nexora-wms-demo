// Bộ dữ liệu mẫu dùng chung cho mockup, data test và ví dụ API. Mọi tên và số liệu đều là dữ liệu giả lập.
const SEED = {
  today: '2027-01-12',
  warehouse: { code: 'HCM1', name: 'Kho HCM1' },
  // Kho giữ hai loại hàng. BUY: hàng nội bộ, công ty đã mua. STORE: hàng gửi, vẫn thuộc về đối tác.
  // Chủ của hàng nội bộ ghi là OWN, chủ của hàng gửi là mã đối tác.
  suppliers: [
    { code: 'NCC-001', name: 'Thực phẩm Minh Phát' },
    { code: 'NCC-002', name: 'Thiết bị Đông Sơn' },
    { code: 'NCC-003', name: 'Hóa phẩm An Khê' },
    { code: 'NCC-004', name: 'Gia dụng Tân Hòa' },
    { code: 'NCC-005', name: 'Hóa phẩm Bình An' },
    { code: 'NCC-006', name: 'Thực phẩm An Thịnh' }
  ],
  items: [
    { sku: 'MILK-1L', name: 'Sữa tươi tiệt trùng 1 L', base: 'hộp', uoms: { 'hộp': 1, 'thùng': 12, 'pallet': 720 }, lot: true, expiry: true, serial: false, minDays: 120, temp: 'AMBIENT', qc: false, kgBase: 1.05, group: 'FOOD' },
    { sku: 'YOG-100', name: 'Sữa chua 100 g', base: 'hũ', uoms: { 'hũ': 1, 'thùng': 48, 'pallet': 3840 }, lot: true, expiry: true, serial: false, minDays: 30, temp: 'COOL', tempMin: 2, tempMax: 8, qc: true, kgBase: 0.11, group: 'FOOD' },
    { sku: 'RICE-5K', name: 'Gạo thơm 5 kg', base: 'bao', uoms: { 'bao': 1, 'pallet': 200 }, lot: true, expiry: true, serial: false, minDays: 240, temp: 'AMBIENT', qc: false, kgBase: 5, group: 'FOOD' },
    { sku: 'DET-3K8', name: 'Nước giặt 3,8 kg', base: 'can', uoms: { 'can': 1, 'thùng': 4, 'pallet': 180 }, lot: true, expiry: false, serial: false, minDays: 0, temp: 'AMBIENT', qc: false, kgBase: 4, group: 'CHEMICAL' },
    { sku: 'SCAN-X2', name: 'Máy quét cầm tay X2', base: 'cái', uoms: { 'cái': 1, 'thùng': 10, 'pallet': 200 }, lot: false, expiry: false, serial: true, minDays: 0, temp: 'AMBIENT', qc: false, kgBase: 0.6, group: 'GENERAL' }
  ],
  // Nhóm hàng và các cặp không được đặt cạnh nhau. Quản lý kho sửa danh mục này khi tiếp nhận loại hàng mới.
  itemGroups: [{ code: 'FOOD', name: 'Thực phẩm' }, { code: 'CHEMICAL', name: 'Hóa phẩm gia dụng' }, { code: 'GENERAL', name: 'Hàng thông thường' }],
  incompatibleGroups: [{ code: 'XC-01', groups: ['FOOD', 'CHEMICAL'], reason: 'Hóa phẩm có thể rò rỉ hoặc ám mùi sang thực phẩm.' }],
  // Sổ cài đặt dùng chung cho mọi module. Mỗi cài đặt thuộc đúng một module (module), module khác chỉ đọc.
  // level CONTRACT: hợp đồng được đặt mức riêng ở CT-05; không đặt thì lấy mức chung của kho.
  // level WAREHOUSE: chỉ đặt theo kho ở AD-01, hợp đồng không ghi đè.
  // kind: BOTH = cả hai loại hợp đồng, STORE = chỉ hợp đồng gửi kho.
  policyDefs: [
    { key: 'lateMinutes', module: 'IN', level: 'CONTRACT', label: 'Xe trễ tối đa trước khi mất cửa', kind: 'BOTH', type: 'int', unit: 'phút', min: 0, max: 240, def: 30 },
    { key: 'overTolerancePct', module: 'IN', level: 'CONTRACT', label: 'Được nhận dư so với dự kiến', kind: 'BOTH', type: 'num', unit: '%', min: 0, max: 20, def: 0 },
    { key: 'qcSamplePct', module: 'IN', level: 'CONTRACT', label: 'Tỉ lệ cỡ mẫu kiểm chất lượng', kind: 'BOTH', type: 'num', unit: '% số thùng', min: 1, max: 100, def: 5 },
    { key: 'hiddenDefectDays', module: 'IN', level: 'CONTRACT', label: 'Thời hạn báo lỗi ẩn sau ngày nhận', kind: 'BOTH', type: 'int', unit: 'ngày', min: 0, max: 90, def: 7 },
    { key: 'shortDatedMode', module: 'IN', level: 'CONTRACT', label: 'Khi hàng tới còn ít hạn dùng', kind: 'BOTH', type: 'enum', options: { REVIEW: 'Quản lý kho xét từng lô', REJECT: 'Luôn trả lại' }, def: 'REVIEW' },
    { key: 'ownerConsentMode', module: 'IN', level: 'CONTRACT', label: 'Nhận hàng gửi vượt hoặc cận hạn', kind: 'STORE', type: 'enum', options: { REQUIRED: 'Phải chờ chủ hàng đồng ý', NOTIFY_ONLY: 'Báo chủ hàng, không chặn' }, def: 'REQUIRED' },
    { key: 'consentChannel', module: 'IN', level: 'CONTRACT', label: 'Chủ hàng đồng ý bằng cách nào', kind: 'STORE', type: 'enum', options: { EMAIL_OR_DOC: 'Email hoặc văn bản', SIGNED_DOC: 'Chỉ văn bản đã ký' }, def: 'EMAIL_OR_DOC' },
    { key: 'ownerConsentDays', module: 'IN', level: 'CONTRACT', label: 'Thời hạn chờ chủ hàng trả lời', kind: 'STORE', type: 'int', unit: 'ngày làm việc', min: 1, max: 15, def: 2 },
    { key: 'consentTimeoutAction', module: 'IN', level: 'CONTRACT', label: 'Quá hạn chờ mà chưa trả lời', kind: 'STORE', type: 'enum', options: { RETURN_SUPPLIER: 'Trả lại hàng', KEEP_WAITING: 'Tiếp tục tạm giữ, nhắc mỗi ngày' }, def: 'RETURN_SUPPLIER' },
    { key: 'damagedOwnership', module: 'IV', level: 'CONTRACT', label: 'Hàng gửi hỏng sau khi đền đủ', kind: 'STORE', type: 'enum', options: { WAREHOUSE_AFTER_PAID: 'Thuộc về kho', OWNER_KEEPS: 'Trả lại chủ hàng' }, def: 'WAREHOUSE_AFTER_PAID' },
    { key: 'storageZoneMode', module: 'IV', level: 'CONTRACT', label: 'Chỗ để hàng gửi', kind: 'STORE', type: 'enum', options: { SHARED: 'Dùng chung kệ, mỗi pallet một chủ', DEDICATED: 'Khu riêng của đối tác', OVERFLOW: 'Khu riêng trước, hết ô thì ra kệ chung' }, def: 'SHARED' },
    { key: 'pickOrder', module: 'OU', level: 'CONTRACT', label: 'Lấy hàng nào trước khi xuất', kind: 'STORE', type: 'enum', options: { NEAR_FIRST_FEFO: 'Cận hạn, rồi ngày xuất chót, rồi hạn dùng', FEFO: 'Hạn dùng gần nhất', FIFO: 'Nhập trước xuất trước', OWNER_LOT: 'Chủ hàng chỉ định lô' }, def: 'NEAR_FIRST_FEFO' },
    { key: 'minOutDays', module: 'OU', level: 'CONTRACT', label: 'Hạn dùng còn lại ít nhất vào ngày giao', kind: 'STORE', type: 'int', unit: 'ngày', min: 1, max: 365, def: 1 },
    { key: 'ouCancelFeeMode', module: 'OU', level: 'CONTRACT', label: 'Phí khi chủ hàng hủy đơn xuất', kind: 'STORE', type: 'enum', options: { NONE: 'Không thu phí hủy', AFTER_PICK: 'Chỉ thu khi đã lấy hàng khỏi kệ, theo phí hủy ghi trong hợp đồng' }, def: 'NONE' },
    { key: 'overdueDebtMode', module: 'OU', level: 'CONTRACT', label: 'Khi chủ hàng còn nợ quá hạn', kind: 'STORE', type: 'enum', options: { ALLOW: 'Vẫn cho xuất, giao việc thu tiền cho kế toán', HOLD: 'Giữ hàng tới khi trả nợ, hoặc có phiếu ngoại lệ đã duyệt' }, def: 'ALLOW' },
    { key: 'ccBlindMode', module: 'CC', level: 'WAREHOUSE', label: 'Đếm kiểm kê có thấy số tồn trên sổ không', kind: 'BOTH', type: 'enum', options: { BLIND: 'Không thấy', SHOW: 'Có thấy' }, def: 'BLIND' },
    { key: 'ccRecountPct', module: 'CC', level: 'WAREHOUSE', label: 'Lệch quá bao nhiêu % thì bắt buộc đếm lại lần 2', kind: 'BOTH', type: 'num', unit: '%', min: 0, max: 100, def: 2 },
    { key: 'ccSecondApprovalAmount', module: 'CC', level: 'CONTRACT', label: 'Giá trị lệch kiểm kê cần người duyệt thứ hai', kind: 'BOTH', type: 'int', unit: 'đ', min: 0, max: 10000000000, def: 5000000 },
    { key: 'ccSecondBasis', module: 'CC', level: 'CONTRACT', label: 'Ngưỡng duyệt lần hai của kiểm kê tính theo số nào', kind: 'STORE', type: 'enum', options: { DIFF_VALUE: 'Giá trị phần hàng lệch', COMPENSATION: 'Số tiền kho phải đền' }, def: 'DIFF_VALUE' },
    { key: 'ccOwnerConsentMode', module: 'CC', level: 'CONTRACT', label: 'Điều chỉnh hàng gửi có cần chủ hàng đồng ý', kind: 'STORE', type: 'enum', options: { REQUIRED: 'Phải chờ chủ hàng đồng ý', NOTIFY_ONLY: 'Báo chủ hàng, không chặn' }, def: 'REQUIRED' },
    { key: 'ccOwnerConsentDays', module: 'CC', level: 'CONTRACT', label: 'Hạn chủ hàng phản hồi kết quả kiểm kê', kind: 'STORE', type: 'int', unit: 'ngày làm việc', min: 1, max: 15, def: 3 },
    { key: 'ccPriorFeeMode', module: 'CC', level: 'CONTRACT', label: 'Khi kho kiểm kê sai ảnh hưởng phí lưu kho kỳ trước', kind: 'STORE', type: 'enum', options: { CREDIT_NEXT_PERIOD: 'Tính lại và ghi dòng điều chỉnh vào kỳ đang chạy', SEPARATE_DEBIT_CREDIT: 'Lập biên bản hoàn/truy thu riêng', NO_RETRO_ADJUST: 'Không tính lại kỳ trước' }, def: 'CREDIT_NEXT_PERIOD' },
    { key: 'rtInspectDays', module: 'RT', level: 'CONTRACT', label: 'Thời hạn kiểm tra phân loại hàng trả về', kind: 'BOTH', type: 'int', unit: 'ngày làm việc', min: 1, max: 15, def: 3 },
    { key: 'rtRestockMode', module: 'RT', level: 'CONTRACT', label: 'Hàng trả còn tốt đưa lại tồn bán được', kind: 'BOTH', type: 'enum', options: { QC_REQUIRED: 'Phải qua QC duyệt rồi mới mở lại', MANAGER_APPROVAL: 'Quản lý kho xác nhận' }, def: 'QC_REQUIRED' },
    { key: 'rtFeeMode', module: 'RT', level: 'CONTRACT', label: 'Phí hàng trả thu vào lúc nào', kind: 'STORE', type: 'enum', options: { NONE: 'Không thu', ON_RECEIVE: 'Khi nhận hàng trả', ON_CLASSIFY: 'Khi phân loại xong, kể cả hàng hỏng hết', ON_RESTOCK: 'Khi hàng được nhập lại' }, def: 'NONE' },
    { key: 'rtShortLifeMode', module: 'RT', level: 'CONTRACT', label: 'Hàng trả còn hạn quá ngắn để giao tiếp', kind: 'STORE', type: 'enum', options: { KEEP_ASK: 'Giữ riêng, hỏi chủ hàng', RETURN_OWNER: 'Trả về chủ hàng', SCRAP: 'Hủy, có biên bản' }, def: 'KEEP_ASK' },
    { key: 'rtStorageFrom', module: 'RT', level: 'CONTRACT', label: 'Hàng trả nhập lại tính tiền lưu kho từ ngày nào', kind: 'STORE', type: 'enum', options: { RESTOCK_DATE: 'Từ ngày nhập lại, như hàng mới nhập', RETURN_DATE: 'Từ ngày kho nhận hàng trả', ORIGINAL_DATE: 'Từ ngày nhập lại, theo giá của lần nhập đầu' }, def: 'RESTOCK_DATE' },
    { key: 'rtFreeDaysMode', module: 'RT', level: 'CONTRACT', label: 'Ngày miễn phí của hàng trả nhập lại', kind: 'STORE', type: 'enum', options: { RESET: 'Cấp lại số ngày miễn theo mốc bắt đầu tính', KEEP_ORIGINAL: 'Đếm tiếp từ lần nhập đầu, không cấp lại' }, def: 'RESET' },
    { key: 'rtDelayFeeMode', module: 'RT', level: 'CONTRACT', label: 'Khi kho phân loại chậm quá hạn', kind: 'STORE', type: 'enum', options: { CHARGE: 'Vẫn tính theo mốc hợp đồng', WAIVE_AFTER_DUE: 'Miễn phần quá hạn do kho, chỉ khi chọn tính từ ngày nhận hàng trả' }, def: 'CHARGE' },
    { key: 'rtMergeMode', module: 'RT', level: 'CONTRACT', label: 'Có cho gộp hàng trả vào pallet đang có', kind: 'STORE', type: 'enum', options: { NEW_ONLY: 'Không gộp, luôn mở pallet mới', ALLOW_COMPATIBLE: 'Cho gộp nếu cùng chủ, tương thích và còn chỗ' }, def: 'ALLOW_COMPATIBLE' },
    { key: 'trCrossWarehouseApproval', module: 'TR', level: 'WAREHOUSE', label: 'Chuyển giữa hai kho có cần Quản lý duyệt', kind: 'BOTH', type: 'enum', options: { REQUIRED: 'Bắt buộc Quản lý duyệt', AUTO: 'Tự động cho phép' }, def: 'REQUIRED' },
    { key: 'rpExpiryWarnDays', module: 'RP', level: 'WAREHOUSE', label: 'Cảnh báo hàng sắp hết hạn trước bao nhiêu ngày', kind: 'BOTH', type: 'int', unit: 'ngày', min: 7, max: 180, def: 30 },
    { key: 'ptSelfServiceMode', module: 'PT', level: 'CONTRACT', label: 'Chủ hàng thao tác qua cổng đối tác', kind: 'STORE', type: 'enum', options: { REQUEST_AND_CONSENT: 'Gửi yêu cầu và duyệt hàng vượt/cận hạn', VIEW_ONLY: 'Chỉ xem tồn và phí' }, def: 'REQUEST_AND_CONSENT' },
    { key: 'postExpiryFeePct', module: 'BI', level: 'CONTRACT', label: 'Phí lưu kho sau khi hết hợp đồng', kind: 'STORE', type: 'num', unit: '% đơn giá cũ', min: 0, max: 200, def: 100 },
    { key: 'feeRateBasis', module: 'BI', level: 'CONTRACT', label: 'Căn cứ giá phí theo pallet', kind: 'STORE', type: 'enum', options: { RECEIPT_DATE: 'Theo ngày nhập hàng', ACTIVE_CONTRACT: 'Theo hợp đồng đang chạy' }, def: 'RECEIPT_DATE' },
    { key: 'missingFeeMode', module: 'BI', level: 'CONTRACT', label: 'Khi hợp đồng không ghi đơn giá phí nhập, phí xuất', kind: 'STORE', type: 'enum', options: { ALLOW_FLAG: 'Vẫn cho xuất, báo kế toán bổ sung', BLOCK: 'Chặn chốt xuất', NO_CHARGE: 'Không thu khoản đó' }, def: 'ALLOW_FLAG' },
    { key: 'flatFeeCovers', module: 'BI', level: 'CONTRACT', label: 'Phí trọn gói có gồm phí nhập, xuất không', kind: 'STORE', type: 'enum', options: { INCLUDED: 'Đã gồm', SEPARATE: 'Thu riêng' }, def: 'INCLUDED' },
    { key: 'billCutoffDay', module: 'BI', level: 'CONTRACT', label: 'Ngày chốt kỳ tính phí hằng tháng', kind: 'STORE', type: 'int', unit: 'hằng tháng', min: 0, max: 28, def: 0 },
    { key: 'storageDayMode', module: 'BI', level: 'CONTRACT', label: 'Ngày xuất có tính tiền lưu kho không', kind: 'STORE', type: 'enum', options: { IN_ONLY: 'Tính ngày nhập, không tính ngày xuất', BOTH: 'Tính cả ngày nhập và ngày xuất' }, def: 'IN_ONLY' },
    { key: 'freeStorageDays', module: 'BI', level: 'CONTRACT', label: 'Số ngày đầu được miễn tiền lưu kho', kind: 'STORE', type: 'int', unit: 'ngày', min: 0, max: 60, def: 0 },
    { key: 'palletCountMode', module: 'BI', level: 'CONTRACT', label: 'Pallet chưa đầy tính thế nào', kind: 'STORE', type: 'enum', options: { PER_LPN: 'Mỗi pallet tính một, đầy hay vơi', BY_FILL: 'Cộng dồn mức đầy rồi làm tròn lên' }, def: 'PER_LPN' },
    { key: 'minPeriodFee', module: 'BI', level: 'CONTRACT', label: 'Phí tối thiểu mỗi kỳ', kind: 'STORE', type: 'int', unit: 'đ', min: 0, max: 10000000000, def: 0 },
    { key: 'minPeriodFeeMode', module: 'BI', level: 'CONTRACT', label: 'Cách áp phí tối thiểu khi chốt một phần', kind: 'STORE', type: 'enum', options: { FULL_PERIOD_TRUE_UP: 'Giữ mức tối thiểu cả kỳ, bù/ghi có sau khi xử lý carried', CLOSED_ONLY: 'Áp trên phần đã chốt, carried cộng thêm và không true-up' }, def: 'FULL_PERIOD_TRUE_UP' },
    { key: 'compOffsetMode', module: 'BI', level: 'CONTRACT', label: 'Tiền kho bồi thường cho chủ hàng', kind: 'STORE', type: 'enum', options: { SEPARATE: 'Trả riêng', OFFSET: 'Trừ vào bảng phí' }, def: 'SEPARATE' },
    { key: 'statementDays', module: 'BI', level: 'CONTRACT', label: 'Hạn chủ hàng trả lời bảng phí', kind: 'STORE', type: 'int', unit: 'ngày làm việc', min: 1, max: 15, def: 5 },
    { key: 'statementTimeout', module: 'BI', level: 'CONTRACT', label: 'Quá hạn mà chủ hàng chưa trả lời', kind: 'STORE', type: 'enum', options: { KEEP_WAITING: 'Tiếp tục chờ, nhắc mỗi ngày', AUTO_CONFIRM: 'Coi như đồng ý' }, def: 'KEEP_WAITING' },
    { key: 'disputeMode', module: 'BI', level: 'CONTRACT', label: 'Khi chủ hàng không đồng ý một dòng phí', kind: 'STORE', type: 'enum', options: { HOLD_LINE: 'Chốt phần đã đồng ý, dòng còn lại sang kỳ sau', HOLD_ALL: 'Giữ cả bảng tới khi thống nhất' }, def: 'HOLD_LINE' },
    { key: 'paymentDays', module: 'BI', level: 'CONTRACT', label: 'Hạn thanh toán sau ngày chốt kỳ', kind: 'STORE', type: 'int', unit: 'ngày', min: 0, max: 90, def: 15 },
    { key: 'workWeek', module: 'CT', level: 'CONTRACT', label: 'Ngày làm việc dùng để đếm hạn trả lời', kind: 'BOTH', type: 'enum', options: { MON_FRI: 'Thứ Hai tới Thứ Sáu, bỏ ngày lễ', MON_SAT: 'Tính cả Thứ Bảy, bỏ ngày lễ' }, def: 'MON_FRI' },
    { key: 'cellsPer10m2', module: 'IV', level: 'CONTRACT', label: 'Thuê 10 m² thì dành mấy ô kệ', kind: 'STORE', type: 'int', unit: 'ô', min: 1, max: 30, def: 8 },
    { key: 'crossDockHours', module: 'IN', level: 'CONTRACT', label: 'Hàng chuyển thẳng được nằm ở khu chờ tối đa', kind: 'STORE', type: 'int', unit: 'giờ', min: 4, max: 72, def: 24 },
    { key: 'handoverDocMode', module: 'OU', level: 'CONTRACT', label: 'Khi một xe chở nhiều đơn thì ký thế nào', kind: 'STORE', type: 'enum', options: { TRIP: 'Ký một biên bản cho cả chuyến, kèm bảng kê từng đơn', ORDER: 'Ký riêng từng đơn' }, def: 'TRIP' },
    { key: 'leftoverGraceDays', module: 'CT', level: 'CONTRACT', label: 'Hết hợp đồng bao lâu thì được gửi thông báo về hàng còn lại', kind: 'STORE', type: 'int', unit: 'ngày', min: 0, max: 180, def: 30 },
    { key: 'leftoverNoticeDays', module: 'CT', level: 'CONTRACT', label: 'Hạn chủ hàng trả lời thông báo về hàng còn lại', kind: 'STORE', type: 'int', unit: 'ngày', min: 15, max: 180, def: 45 },
    { key: 'leftoverNoticeFrom', module: 'CT', level: 'CONTRACT', label: 'Hạn trả lời hàng còn lại tính từ', kind: 'STORE', type: 'enum', options: { RECEIVED: 'Ngày chủ hàng nhận thông báo', SENT: 'Ngày kho gửi thông báo' }, def: 'RECEIVED' },
    { key: 'leftoverPickupMode', module: 'CT', level: 'CONTRACT', label: 'Ngày hẹn lấy hàng có vượt hạn trả lời', kind: 'STORE', type: 'enum', options: { BEFORE_DEADLINE: 'Không vượt hạn', EXTEND_WITH_APPROVAL: 'Được vượt nếu Quản lý kho duyệt gia hạn' }, def: 'BEFORE_DEADLINE' },
    { key: 'leftoverDueDayMode', module: 'CT', level: 'CONTRACT', label: 'Khi nào được xử lý sau hạn trả lời', kind: 'STORE', type: 'enum', options: { NEXT_DAY: 'Được trả lời đến hết ngày hạn, xử lý từ hôm sau', SAME_DAY: 'Được xử lý ngay trong ngày hạn' }, def: 'NEXT_DAY' },
    { key: 'leftoverSaleMode', module: 'CT', level: 'CONTRACT', label: 'Cách bán hàng để trừ nợ', kind: 'STORE', type: 'enum', options: { FULL_ONLY: 'Mỗi lần phải đủ chi phí và nợ còn lại', ALLOW_PARTIAL: 'Cho bán từng phần, theo dõi phần còn lại' }, def: 'FULL_ONLY' },
    { key: 'leftoverAction', module: 'CT', level: 'CONTRACT', label: 'Quá hạn trả lời mà chủ hàng vẫn im lặng', kind: 'STORE', type: 'enum', options: { KEEP: 'Tiếp tục giữ hàng và tính phí', SELL: 'Kho được bán vừa đủ để trừ nợ' }, def: 'KEEP' },
    { key: 'exceptionMaxDays', module: 'CT', level: 'WAREHOUSE', label: 'Phiếu ngoại lệ dùng được tối đa bao lâu', kind: 'BOTH', type: 'int', unit: 'ngày', min: 1, max: 14, def: 3 },
    { key: 'renewRemindDays', module: 'CT', level: 'CONTRACT', label: 'Nhắc gia hạn trước ngày hết hạn', kind: 'BOTH', type: 'int', unit: 'ngày', min: 15, max: 180, def: 60 },
    { key: 'compTermDate', module: 'CT', level: 'CONTRACT', label: 'Bồi thường tính theo điều khoản của ngày nào', kind: 'STORE', type: 'enum', options: { RECEIPT_DATE: 'Ngày nhập hàng', INCIDENT_DATE: 'Ngày xảy ra sự cố' }, def: 'RECEIPT_DATE' },
    { key: 'compApprovalAmount', module: 'CT', level: 'CONTRACT', label: 'Ngưỡng bồi thường cần người thứ hai duyệt (mỗi sự cố)', kind: 'STORE', type: 'int', unit: 'đ', min: 0, max: 10000000000, def: 0 },
    { key: 'disputeDays', module: 'CT', level: 'CONTRACT', label: 'Hạn chủ hàng phản đối kết luận lỗi', kind: 'STORE', type: 'int', unit: 'ngày làm việc', min: 1, max: 30, def: 3 },
    { key: 'allowBackdatedAnnex', module: 'CT', level: 'CONTRACT', label: 'Cho phép nhập phụ lục lùi ngày', kind: 'BOTH', type: 'enum', options: { WITH_SECOND_APPROVAL: 'Cho phép, cần người thứ hai duyệt', DENIED: 'Không cho phép' }, def: 'WITH_SECOND_APPROVAL' },
    { key: 'allowBackdatedTermination', module: 'CT', level: 'CONTRACT', label: 'Cho phép thanh lý lùi ngày', kind: 'BOTH', type: 'enum', options: { WITH_SECOND_APPROVAL: 'Cho phép, cần người thứ hai duyệt', DENIED: 'Không cho phép' }, def: 'WITH_SECOND_APPROVAL' },
    { key: 'countView', module: 'IN', level: 'WAREHOUSE', label: 'Người đếm có thấy số dự kiến không', kind: 'BOTH', type: 'enum', options: { SHOW: 'Có thấy', BLIND: 'Không thấy, đếm xong mới hiện' }, def: 'SHOW' },
    { key: 'scanDedupHours', module: 'IN', level: 'WAREHOUSE', label: 'Nhớ mã lần quét để chống ghi trùng', kind: 'BOTH', type: 'int', unit: 'giờ', min: 1, max: 168, def: 24 },
    { key: 'docDedupDays', module: 'IN', level: 'WAREHOUSE', label: 'Nhớ lệnh chốt chứng từ để chống ghi trùng', kind: 'BOTH', type: 'int', unit: 'ngày', min: 1, max: 90, def: 7 },
    { key: 'recallReleaseMode', module: 'IV', level: 'WAREHOUSE', label: 'Thu hồi lô đang giữ cho đơn xuất', kind: 'BOTH', type: 'enum', options: { AUTO_RELEASE: 'Tự gỡ khỏi đơn và báo người phụ trách', ASK_FIRST: 'Chờ người phụ trách gỡ' }, def: 'AUTO_RELEASE' },
    { key: 'excelColumns', module: 'IG', level: 'WAREHOUSE', label: 'Cột trong file Excel nhập kho', kind: 'BOTH', type: 'list', options: { sku: 'Mã hàng', uom: 'Đơn vị', expected: 'Dự kiến', accepted: 'Đạt', returned: 'Trả NCC', short: 'Thiếu', warehouse_damaged: 'Kho làm hỏng/mất', unit_price: 'Đơn giá', pay: 'Phải trả NCC', name: 'Tên hàng', lot: 'Số lô', expiry: 'Hạn dùng', po_code: 'Số PO' }, required: ['sku', 'uom', 'accepted', 'unit_price', 'pay'], def: ['sku', 'uom', 'expected', 'accepted', 'returned', 'short', 'warehouse_damaged', 'unit_price', 'pay'] }
  ],
  // Mức chung của kho do Quản lý kho đặt, có ngày bắt đầu. Trước ngày đó, hoặc không có dòng nào, thì dùng mức khởi đầu (def) ở trên.
  warehouseSettings: [
    { warehouse: 'HCM1', key: 'qcSamplePct', value: 8, from: '2027-02-01', by: 'tri.mgr' },
    { warehouse: 'HCM1', key: 'countView', value: 'BLIND', from: '2027-02-01', by: 'tri.mgr' },
    { warehouse: 'HCM1', key: 'recallReleaseMode', value: 'ASK_FIRST', from: '2027-03-01', by: 'tri.mgr' }
  ],
  // Mức pháp luật (CT-06): giới hạn do văn bản luật đặt, đứng trên hợp đồng và mức chung. Pháp lý nhập, Quản lý kho duyệt. Số văn bản đều là giả lập.
  // min, max: giới hạn số; only: chỉ được chọn trong các phương án này. scope NEW: chỉ chứng từ từ ngày hiệu lực; OPEN: cả hàng và chứng từ còn dở.
  // replaces: văn bản cũ hết áp dụng từ ngày văn bản này bắt đầu.
  legalLimits: [
    { code: 'VB-2501-01', key: 'hiddenDefectDays', doc: 'Văn bản mẫu 01/2025', file: 'VB-2501-01.pdf', min: 14, from: '2025-01-01', scope: 'NEW', status: 'APPROVED', enteredBy: 'vy.leg', enteredOn: '2024-12-10', approvedBy: 'tri.mgr', approvedOn: '2024-12-12' },
    { code: 'VB-2606-01', key: 'hiddenDefectDays', doc: 'Văn bản mẫu 06/2026', file: 'VB-2606-01.pdf', min: 5, from: '2026-07-01', scope: 'NEW', replaces: 'VB-2501-01', status: 'APPROVED', enteredBy: 'vy.leg', enteredOn: '2026-06-15', approvedBy: 'tri.mgr', approvedOn: '2026-06-16' },
    { code: 'VB-2701-01', key: 'qcSamplePct', doc: 'Văn bản mẫu 01/2027', file: 'VB-2701-01.pdf', min: 10, from: '2027-03-01', scope: 'NEW', status: 'APPROVED', enteredBy: 'vy.leg', enteredOn: '2027-01-08', approvedBy: 'tri.mgr', approvedOn: '2027-01-08' },
    { code: 'VB-2701-02', key: 'statementTimeout', doc: 'Văn bản mẫu 02/2027', file: 'VB-2701-02.pdf', only: ['KEEP_WAITING'], from: '2027-04-01', scope: 'NEW', status: 'APPROVED', enteredBy: 'vy.leg', enteredOn: '2027-01-08', approvedBy: 'tri.mgr', approvedOn: '2027-01-11' },
    { code: 'VB-2701-03', key: 'hiddenDefectDays', doc: 'Văn bản mẫu 03/2027', file: 'VB-2701-03.pdf', min: 10, from: '2027-03-15', scope: 'OPEN', status: 'WAITING', enteredBy: 'vy.leg', enteredOn: '2027-01-12' }
  ],
  // Module bật cho từng kho. needs: module phải bật trước. core: phần nền, không tắt được.
  modules: [
    { id: 'MD', core: true, needs: [] }, { id: 'LO', core: true, needs: [] }, { id: 'CT', core: true, needs: ['MD'] }, { id: 'IN', core: true, needs: ['MD', 'LO', 'CT'] }, { id: 'IV', core: true, needs: ['IN'] }, { id: 'AD', core: true, needs: [] },
    { id: 'OU', needs: ['IV'] }, { id: 'BI', needs: ['CT', 'IV'] }, { id: 'CC', needs: ['IV'] }, { id: 'RT', needs: ['IN', 'OU'] }, { id: 'TR', needs: ['IV'] }, { id: 'RP', needs: ['IV'] }, { id: 'IG', needs: ['IN'] }, { id: 'PT', needs: ['IV', 'BI'] }
  ],
  warehouseModules: { HCM1: ['MD', 'LO', 'CT', 'IN', 'IV', 'OU', 'BI', 'CC', 'RT', 'TR', 'RP', 'IG', 'PT', 'AD'] },
  // Quyền theo từng việc. type: DO = làm, APPROVE = duyệt, CONFIG = cấu hình. Có quyền duyệt không có nghĩa là có quyền làm.
  permissions: [
    { key: 'asn.edit', module: 'IN', type: 'DO', label: 'Tạo, sửa phiếu nhập của cả hai loại hàng', roles: ['PLANNER', 'MANAGER', 'DEPUTY'], screen: 'IN-02' },
    { key: 'po.import', module: 'IN', type: 'DO', label: 'Nạp PO từ file Excel', roles: ['PLANNER'], screen: 'IN-02' },
    { key: 'dock.book', module: 'IN', type: 'DO', label: 'Đặt và đổi cửa nhận', roles: ['PLANNER', 'MANAGER', 'DEPUTY'], screen: 'IN-03' },
    { key: 'duty.edit', module: 'IN', type: 'DO', label: 'Xếp lịch trực người đủ thẩm quyền', roles: ['MANAGER', 'DEPUTY'], screen: 'IN-03' },
    { key: 'dock.checkin', module: 'IN', type: 'DO', label: 'Check-in xe', roles: ['PLANNER', 'RECEIVER'], screen: 'IN-03' },
    { key: 'joint.sign', module: 'IN', type: 'DO', label: 'Đồng kiểm và ký biên bản với người giao', roles: ['RECEIVER'], screen: 'IN-11' },
    { key: 'joint.condition', module: 'IN', type: 'APPROVE', label: 'Xác nhận tình trạng hàng hỏng lúc đồng kiểm', roles: ['MANAGER', 'DEPUTY'], screen: 'IN-11' },
    { key: 'joint.refuse', module: 'IN', type: 'DO', label: 'Ghi không tiếp nhận khi người giao không ký', roles: ['RECEIVER', 'MANAGER', 'DEPUTY'], screen: 'IN-11' },
    { key: 'receive', module: 'IN', type: 'DO', label: 'Xác nhận nhận hàng, in LPN', roles: ['RECEIVER'], screen: 'IN-04' },
    { key: 'receive.serial', module: 'IN', type: 'DO', label: 'Quét serial', roles: ['RECEIVER'], screen: 'IN-05' },
    { key: 'qc.record', module: 'IN', type: 'DO', label: 'Ghi kết quả kiểm', roles: ['QC'], screen: 'IN-06' },
    { key: 'discrepancy.decide', module: 'IN', type: 'APPROVE', label: 'Quyết định chênh lệch', roles: ['MANAGER', 'DEPUTY'], screen: 'IN-07' },
    { key: 'damage.warehouse', module: 'IN', type: 'APPROVE', label: 'Kết luận hỏng do kho, lập phiếu bồi thường hoặc ghi hao hụt', roles: ['MANAGER', 'DEPUTY'], screen: 'IN-07' },
    { key: 'compensation.second', module: 'IN', type: 'APPROVE', label: 'Duyệt lần hai khi tiền bồi thường vượt ngưỡng', roles: ['MANAGER', 'DEPUTY'], screen: 'IN-07' },
    { key: 'shortDated.decide', module: 'IN', type: 'APPROVE', label: 'Duyệt nhận hàng cận hạn, đổi ngày xuất chót', roles: ['MANAGER', 'DEPUTY'], screen: 'IN-12' },
    { key: 'putaway', module: 'IN', type: 'DO', label: 'Cất hàng', roles: ['FORKLIFT'], screen: 'IN-08' },
    { key: 'asn.close', module: 'IN', type: 'APPROVE', label: 'Chốt phiếu nhập', roles: ['MANAGER', 'DEPUTY'], screen: 'IN-09' },
    { key: 'asn.export', module: 'IN', type: 'VIEW', label: 'Tải file Excel hoặc biên nhận gửi kho', roles: ['MANAGER', 'DEPUTY', 'ACCOUNTANT', 'CHIEF_ACC'], screen: 'IN-09' },
    { key: 'contract.activate', module: 'CT', type: 'DO', label: 'Tạo, kích hoạt, thanh lý hợp đồng và thêm phụ lục', roles: ['LEGAL'], screen: 'CT-02' },
    { key: 'contract.second', module: 'CT', type: 'APPROVE', label: 'Duyệt lần hai phụ lục hoặc thanh lý lùi ngày', roles: ['MANAGER', 'DEPUTY'], screen: 'CT-02' },
    { key: 'contract.items', module: 'CT', type: 'DO', label: 'Nhập giá và hạn dùng tối thiểu theo hợp đồng', roles: ['LEGAL'], screen: 'CT-03' },
    { key: 'contract.fees', module: 'CT', type: 'DO', label: 'Nhập phí dịch vụ kho', roles: ['LEGAL'], screen: 'CT-04' },
    { key: 'contract.policy', module: 'CT', type: 'DO', label: 'Đặt chính sách riêng theo hợp đồng', roles: ['LEGAL'], screen: 'CT-05' },
    { key: 'type.edit', module: 'CT', type: 'DO', label: 'Thêm, sửa mẫu hình thái đối tác và dùng mẫu cho hợp đồng nháp', roles: ['LEGAL'], screen: 'CT-07' },
    { key: 'exception.request', module: 'CT', type: 'DO', label: 'Lập phiếu ngoại lệ một lần', roles: ['PLANNER', 'ACCOUNTANT'], screen: 'CT-08' },
    { key: 'exception.approve', module: 'CT', type: 'APPROVE', label: 'Duyệt, từ chối, thu hồi phiếu ngoại lệ', roles: ['MANAGER', 'DEPUTY'], screen: 'CT-08' },
    { key: 'exception.debt', module: 'CT', type: 'APPROVE', label: 'Cùng duyệt phiếu ngoại lệ về tiền nợ', roles: ['CHIEF_ACC'], screen: 'CT-08' },
    { key: 'legal.edit', module: 'CT', type: 'DO', label: 'Nhập mức pháp luật kèm văn bản', roles: ['LEGAL'], screen: 'CT-06' },
    { key: 'legal.approve', module: 'CT', type: 'APPROVE', label: 'Duyệt mức pháp luật', roles: ['MANAGER', 'DEPUTY'], screen: 'CT-06' },
    { key: 'leftover.handle', module: 'CT', type: 'DO', label: 'Gửi thông báo và ghi ngày hẹn lấy hàng còn lại sau hợp đồng', roles: ['LEGAL'], screen: 'CT-09' },
    { key: 'leftover.approve', module: 'CT', type: 'APPROVE', label: 'Duyệt bán hàng còn lại để trừ nợ', roles: ['MANAGER', 'DEPUTY'], screen: 'CT-09' },
    { key: 'leftover.debt', module: 'CT', type: 'APPROVE', label: 'Xác nhận số nợ và cùng duyệt bán hàng còn lại', roles: ['CHIEF_ACC'], screen: 'CT-09' },
    { key: 'inventory.view', module: 'IV', type: 'VIEW', label: 'Tra cứu tồn kho theo chủ hàng', roles: ['PLANNER', 'RECEIVER', 'QC', 'FORKLIFT', 'PICKER', 'MANAGER', 'DEPUTY', 'ACCOUNTANT', 'CHIEF_ACC', 'LEGAL'], screen: 'IV-01' },
    { key: 'lpn.edit', module: 'IV', type: 'DO', label: 'Tách và gộp LPN', roles: ['FORKLIFT'], screen: 'IV-02' },
    { key: 'lot.recall', module: 'IV', type: 'DO', label: 'Thu hồi lô', roles: ['QC', 'MANAGER', 'DEPUTY'], screen: 'IV-03' },
    { key: 'stock.status', module: 'IV', type: 'DO', label: 'Khóa, mở khóa, báo hỏng hàng trong kho', roles: ['QC', 'MANAGER', 'DEPUTY'], screen: 'IV-04' },
    { key: 'stock.scrap', module: 'IV', type: 'APPROVE', label: 'Hủy hàng (hàng gửi cần chủ đồng ý)', roles: ['MANAGER', 'DEPUTY'], screen: 'IV-04' },
    { key: 'order.create', module: 'OU', type: 'DO', label: 'Tạo đơn xuất, lệnh xuất hàng gửi', roles: ['PLANNER', 'MANAGER', 'DEPUTY'], screen: 'OU-01' },
    { key: 'order.cancel', module: 'OU', type: 'DO', label: 'Hủy đơn chưa xuất và trả hàng về kệ', roles: ['PLANNER', 'MANAGER', 'DEPUTY'], screen: 'OU-01' },
    { key: 'order.allocate', module: 'OU', type: 'DO', label: 'Phân bổ và gom đợt', roles: ['PLANNER', 'MANAGER', 'DEPUTY'], screen: 'OU-02' },
    { key: 'pick', module: 'OU', type: 'DO', label: 'Lấy hàng bằng máy quét', roles: ['PICKER'], screen: 'OU-03' },
    { key: 'pack', module: 'OU', type: 'DO', label: 'Đóng gói và kiểm đếm cuối', roles: ['PICKER'], screen: 'OU-04' },
    { key: 'handover', module: 'OU', type: 'APPROVE', label: 'Bàn giao vận chuyển và chốt xuất', roles: ['PICKER', 'MANAGER', 'DEPUTY'], screen: 'OU-05' },
    { key: 'outbound.export', module: 'OU', type: 'VIEW', label: 'Xem và tải chứng từ xuất', roles: ['PICKER', 'MANAGER', 'DEPUTY', 'ACCOUNTANT', 'CHIEF_ACC'], screen: 'OU-05' },
    { key: 'cc.view', module: 'CC', type: 'VIEW', label: 'Xem đợt kiểm kê và phiếu điều chỉnh', roles: ['PLANNER', 'RECEIVER', 'FORKLIFT', 'PICKER', 'QC', 'MANAGER', 'DEPUTY', 'ACCOUNTANT', 'CHIEF_ACC', 'LEGAL'], screen: 'CC-01' },
    { key: 'cc.plan', module: 'CC', type: 'DO', label: 'Tạo, sửa và hủy đợt kiểm kê', roles: ['PLANNER', 'MANAGER', 'DEPUTY'], screen: 'CC-01' },
    { key: 'cc.count', module: 'CC', type: 'DO', label: 'Đếm kiểm kê bằng máy quét', roles: ['RECEIVER', 'FORKLIFT', 'PICKER', 'QC'], screen: 'CC-02' },
    { key: 'cc.decide', module: 'CC', type: 'APPROVE', label: 'Duyệt chênh lệch kiểm kê', roles: ['MANAGER', 'DEPUTY'], screen: 'CC-03' },
    { key: 'cc.second', module: 'CC', type: 'APPROVE', label: 'Duyệt cấp hai khi lệch kiểm kê vượt ngưỡng', roles: ['CHIEF_ACC', 'MANAGER', 'DEPUTY'], screen: 'CC-03' },
    { key: 'cc.adjust', module: 'CC', type: 'APPROVE', label: 'Chốt phiếu điều chỉnh và mở khóa ô', roles: ['MANAGER', 'DEPUTY'], screen: 'CC-04' },
    { key: 'service.record', module: 'BI', type: 'DO', label: 'Ghi dịch vụ riêng đã làm cho chủ hàng', roles: ['PLANNER'], screen: 'BI-02' },
    { key: 'bill.view', module: 'BI', type: 'VIEW', label: 'Xem bảng phí của các chủ hàng', roles: ['ACCOUNTANT', 'CHIEF_ACC', 'MANAGER', 'DEPUTY', 'LEGAL'], screen: 'BI-01' },
    { key: 'bill.prepare', module: 'BI', type: 'DO', label: 'Lập, điều chỉnh và trình bảng phí', roles: ['ACCOUNTANT'], screen: 'BI-03' },
    { key: 'bill.approve', module: 'BI', type: 'APPROVE', label: 'Duyệt bảng phí trước khi gửi chủ hàng', roles: ['CHIEF_ACC'], screen: 'BI-03' },
    { key: 'bill.reconcile', module: 'BI', type: 'DO', label: 'Ghi phản hồi của chủ hàng, xử lý dòng không đồng ý', roles: ['ACCOUNTANT'], screen: 'BI-04' },
    { key: 'bill.settle', module: 'BI', type: 'APPROVE', label: 'Duyệt kết quả xử lý dòng không đồng ý', roles: ['CHIEF_ACC'], screen: 'BI-04' },
    { key: 'bill.close', module: 'BI', type: 'APPROVE', label: 'Chốt kỳ tính phí', roles: ['CHIEF_ACC'], screen: 'BI-05' },
    { key: 'bill.export', module: 'BI', type: 'VIEW', label: 'Tải file Excel bảng phí', roles: ['ACCOUNTANT', 'CHIEF_ACC', 'MANAGER', 'DEPUTY'], screen: 'BI-05' },
    { key: 'users.edit', module: 'AD', type: 'CONFIG', label: 'Thêm người dùng, đổi bộ phận, khóa tài khoản', roles: ['ADMIN'], screen: 'AD-03' },
    { key: 'departments.edit', module: 'AD', type: 'CONFIG', label: 'Tạo, sửa bộ phận và vai trò của bộ phận', roles: ['ADMIN'], screen: 'AD-03' },
    { key: 'settings.edit', module: 'AD', type: 'CONFIG', label: 'Đặt mức chung của kho', roles: ['MANAGER'], screen: 'AD-01' },
    { key: 'modules.edit', module: 'AD', type: 'CONFIG', label: 'Bật, tắt module của kho', roles: ['ADMIN'], screen: 'AD-01' },
    { key: 'permissions.edit', module: 'AD', type: 'CONFIG', label: 'Đổi quyền của vai trò', roles: ['ADMIN'], screen: 'AD-02' },
    { key: 'md.view', module: 'MD', type: 'VIEW', label: 'Xem SKU, đơn vị tính và đối tác', roles: ['PLANNER', 'RECEIVER', 'FORKLIFT', 'PICKER', 'QC', 'MANAGER', 'DEPUTY', 'ACCOUNTANT', 'CHIEF_ACC', 'LEGAL', 'ADMIN'], screen: 'MD-01' },
    { key: 'md.edit', module: 'MD', type: 'CONFIG', label: 'Thêm, sửa SKU, đơn vị quy đổi và đối tác', roles: ['ADMIN'], screen: 'MD-01' },
    { key: 'lo.view', module: 'LO', type: 'VIEW', label: 'Xem sơ đồ khu, ô và cửa nhận/xuất', roles: ['PLANNER', 'RECEIVER', 'FORKLIFT', 'PICKER', 'QC', 'MANAGER', 'DEPUTY', 'ADMIN'], screen: 'LO-01' },
    { key: 'lo.edit', module: 'LO', type: 'APPROVE', label: 'Cấu hình ô, cửa nhận/xuất và in nhãn vị trí', roles: ['MANAGER', 'DEPUTY', 'ADMIN'], screen: 'LO-02' },
    { key: 'tr.plan', module: 'TR', type: 'DO', label: 'Tạo lệnh chuyển kho và bổ sung ô lấy hàng', roles: ['PLANNER', 'MANAGER', 'DEPUTY'], screen: 'TR-01' },
    { key: 'tr.approve', module: 'TR', type: 'APPROVE', label: 'Duyệt lệnh chuyển giữa hai kho', roles: ['MANAGER', 'DEPUTY'], screen: 'TR-01' },
    { key: 'tr.move', module: 'TR', type: 'DO', label: 'Quét chuyển ô, xuất sang kho khác và nhận tại kho đến', roles: ['FORKLIFT', 'PICKER'], screen: 'TR-02' },
    { key: 'rt.request', module: 'RT', type: 'DO', label: 'Tạo yêu cầu hàng trả và trả nhà cung cấp', roles: ['PLANNER', 'MANAGER', 'DEPUTY'], screen: 'RT-01' },
    { key: 'rt.inspect', module: 'RT', type: 'DO', label: 'Nhận và phân loại hàng trả về', roles: ['RECEIVER', 'QC'], screen: 'RT-02' },
    { key: 'rt.approve', module: 'RT', type: 'APPROVE', label: 'Duyệt nhập lại hoặc trả lại nhà cung cấp', roles: ['MANAGER', 'DEPUTY'], screen: 'RT-03' },
    { key: 'rp.view', module: 'RP', type: 'VIEW', label: 'Xem bảng điều hành, báo cáo NXT và cảnh báo cận hạn', roles: ['PLANNER', 'MANAGER', 'DEPUTY', 'ACCOUNTANT', 'CHIEF_ACC', 'ADMIN'], screen: 'RP-01' },
    { key: 'ig.manage', module: 'IG', type: 'DO', label: 'Nạp, xem lịch sử lỗi và tải file Excel trao đổi', roles: ['PLANNER', 'ACCOUNTANT', 'CHIEF_ACC', 'MANAGER', 'DEPUTY', 'ADMIN'], screen: 'IG-02' },
    { key: 'pt.manage', module: 'PT', type: 'VIEW', label: 'Quản trị và xem trước Cổng chủ hàng', roles: ['PLANNER', 'MANAGER', 'DEPUTY', 'ACCOUNTANT', 'CHIEF_ACC', 'ADMIN'], screen: 'PT-01' }
  ],
  // Bộ phận sử dụng của kho. roles: vai trò được cấp cho người trong bộ phận. home: màn hình mở đầu theo vai trò. money: có thấy giá và số tiền không.
  // Đây là dữ liệu, không phải mã: mỗi kho tự thêm, đổi tên hoặc gộp bộ phận ở AD-03.
  departments: [
    { code: 'DIEU-PHOI', name: 'Điều phối', job: 'Tạo phiếu nhập, đơn xuất, xếp lịch xe', roles: ['PLANNER'], home: { PLANNER: 'IN-01' }, money: false },
    { code: 'VAN-HANH', name: 'Vận hành kho', job: 'Nhận, cất, lấy, đóng gói và giao hàng', roles: ['RECEIVER', 'FORKLIFT', 'PICKER'], home: { RECEIVER: 'IN-11', FORKLIFT: 'IN-08', PICKER: 'OU-03' }, money: false },
    { code: 'CHAT-LUONG', name: 'Chất lượng', job: 'Kiểm hàng, khóa và thu hồi lô', roles: ['QC'], home: { QC: 'IN-06' }, money: false },
    { code: 'QUAN-LY', name: 'Ban quản lý kho', job: 'Duyệt chênh lệch, chốt phiếu, đặt mức chung, duyệt mức pháp luật', roles: ['MANAGER', 'DEPUTY'], home: { MANAGER: 'IN-01', DEPUTY: 'IN-01' }, money: true },
    { code: 'KE-TOAN', name: 'Kế toán', job: 'Lập bảng phí, đối soát, chốt kỳ, tải file Excel', roles: ['ACCOUNTANT', 'CHIEF_ACC'], home: { ACCOUNTANT: 'BI-01', CHIEF_ACC: 'BI-01' }, money: true },
    { code: 'PHAP-LY', name: 'Pháp lý', job: 'Hợp đồng, phụ lục, mức riêng của đối tác, mức pháp luật', roles: ['LEGAL'], home: { LEGAL: 'CT-01' }, money: true },
    { code: 'HE-THONG', name: 'Quản trị hệ thống', job: 'Tài khoản, bộ phận, quyền, bật tắt module', roles: ['ADMIN'], home: { ADMIN: 'AD-03' }, money: false }
  ],
  // Ủy quyền có thời hạn: người vắng giao đúng những việc của mình cho người khác
  delegations: [{ code: 'UQ-2701-01', from: 'bao.flt', to: 'nam.dep', perms: ['lpn.edit', 'putaway'], start: '2027-01-14', end: '2027-01-16', reason: 'Nghỉ phép' }],
  // Quy tắc cứng của kho: không hợp đồng nào được ghi đè
  fixedRules: [
    'Bắt buộc đồng kiểm và có đủ chữ ký hai bên trước khi nhận hàng',
    'Người giao không ký thì không tiếp nhận, toàn bộ hàng theo xe về',
    'Ký xong là khóa biên bản, không sửa ngược lại',
    'Một pallet chỉ chứa hàng của một chủ hàng',
    'Hàng đã hết hạn luôn bị từ chối nhận vào tồn bán được',
    'Người đã nhận lô hàng không được tự duyệt chênh lệch của lô đó',
    'Hết hợp đồng thì không nhận thêm hàng mới',
    'Giá mua chốt theo ngày đặt mua trên PO',
    'Kho làm hỏng hàng nội bộ thì công ty chịu, nhà cung cấp vẫn nhận đủ tiền',
    'Một sự cố chỉ lập một lần bồi thường, không tách nhỏ để tránh bước duyệt',
    'Phiếu đã chốt không sửa, chỉ thêm chứng từ điều chỉnh',
    'Phụ lục lùi ngày thì phiếu chưa chốt phải duyệt lại',
    'Chỉ xuất nguyên pallet khi đơn lấy hết hàng trên pallet',
    'Lô bị thu hồi thì khóa ngay, kể cả khi nằm trên pallet nhiều loại hàng',
    'Hàng đã hủy không khôi phục được',
    'Phiếu ngoại lệ không mở được hàng hết hạn, hàng đang thu hồi hoặc phiếu thiếu chữ ký',
    'Ô đang kiểm kê luôn bị khóa, dừng nhập và xuất tới khi chốt',
    'Hàng khách trả phải kiểm lại ở module Hàng trả rồi mới bán tiếp',
    'Chuyến giao chỉ chốt được khi đã quét đủ kiện của mọi đơn trên xe',
    'Bán hàng còn lại của đối tác thì phải đã báo bằng văn bản, đủ hồ sơ và đủ hai người duyệt',
    'Người đã đếm kiểm kê không được tự duyệt chênh lệch của chính dòng đó',
    'Kiểm kê thấy lệch thì lập phiếu điều chỉnh; phiếu đã chốt không sửa được và không ai sửa thẳng số tồn'
  ],
  // Hợp đồng là nguồn duy nhất cho giá, hạn dùng tối thiểu, phí dịch vụ, bồi thường và chính sách riêng. Một đối tác có thể có cả hai loại.
  // BUY:   items.price là giá mua một đơn vị gốc, đồng, chưa gồm VAT.
  // STORE: items.value là giá trị khai báo một đơn vị gốc, chỉ dùng để tính bồi thường; fees là đơn giá dịch vụ kho, otherFees là phí riêng do hai bên thỏa thuận,
  //        feeScope ghi mỗi cách tính tiền lưu kho áp dụng cho hàng nào khi hợp đồng có hơn một cách.
  //        method: PERCENT = tỉ lệ trên giá trị khai báo, FIXED = số tiền cố định mỗi đơn vị gốc, MANUAL = thỏa thuận từng lần,
  //        CUSTOM = cách riêng do hai bên đặt tên, chia bậc theo số lượng (tiers: upTo là số cuối của bậc, pct là phần trăm giá trị khai báo).
  //        freePercent: phần hao hụt được miễn; cap: số tiền tối đa. Cả hai tính trên từng mã hàng của một phiếu.
  // minDays là số ngày hạn dùng tối thiểu khi nhận. items[].minDays ở danh mục SKU chỉ là mức gợi ý khi soạn hợp đồng.
  contracts: [
    { supplier: 'NCC-001', contract: 'HD-2026-014', kind: 'BUY', basis: { type: 'SELL', version: 1 }, policy: { qcSamplePct: 5 }, items: { 'MILK-1L': { price: 28000, minDays: 120 }, 'YOG-100': { price: 6000, minDays: 30 }, 'RICE-5K': { price: 95000, minDays: 180 } }, status: 'SIGNED', signedOn: '2025-12-18', from: '2026-01-01', to: '2027-12-31', file: 'HD-2026-014.pdf', annexes: [{ file: 'PL-01.pdf', from: '2027-06-01', policy: { shortDatedMode: 'REJECT' } }] },
    { supplier: 'NCC-001', contract: 'HD-2026-015', kind: 'STORE', basis: { type: 'PALLET', version: 1 }, items: { 'RICE-5K': { value: 95000, minDays: 180 } }, fees: { PALLET_DAY: 6000, PALLET_IN: 40000, PALLET_OUT: 40000 }, status: 'SIGNED', signedOn: '2025-12-18', from: '2026-01-01', to: '2027-12-31', file: 'HD-2026-015.pdf', method: 'PERCENT', rate: 110, freePercent: 0, cap: null, policy: { pickOrder: 'FIFO', minOutDays: 30, freeStorageDays: 3, statementTimeout: 'AUTO_CONFIRM' } },
    { supplier: 'NCC-002', contract: 'HD-2026-021', kind: 'STORE', basis: { type: 'AREA', version: 1 }, steps: { QC: 'ON_DEMAND', PACK: 'REQUIRED', RETURN: 'ON_DEMAND' }, items: { 'SCAN-X2': { value: 4500000 } }, fees: { M2_MONTH: 110000, PALLET_DAY: 7000, PALLET_IN: 45000, PALLET_OUT: 45000 }, otherFees: [{ code: 'LABEL', name: 'Dán nhãn phụ', event: 'SERVICE', per: 'ITEM', unit: 'mỗi cái', qtyUnit: 'cái', rate: 500 }, { code: 'ORDER_CANCEL', event: 'CANCEL', per: 'ORDER', name: 'Phí hủy đơn sau khi đã lấy hàng', unit: 'mỗi đơn', qtyUnit: 'đơn', rate: 50000 }], rentedM2: 50, feeScope: '50 m² đầu tính theo diện tích, hàng để ngoài phần đó tính theo pallet', status: 'SIGNED', signedOn: '2026-02-20', from: '2026-03-01', to: '2028-02-29', file: 'HD-2026-021.pdf', method: 'FIXED', fixed: { 'SCAN-X2': 5000000 }, freePercent: 0, cap: 20000000, policy: { lateMinutes: 60, consentChannel: 'SIGNED_DOC', ownerConsentDays: 5, consentTimeoutAction: 'KEEP_WAITING', storageZoneMode: 'DEDICATED', compTermDate: 'INCIDENT_DATE', compApprovalAmount: 10000000, billCutoffDay: 25, disputeMode: 'HOLD_ALL', paymentDays: 30, ouCancelFeeMode: 'AFTER_PICK', handoverDocMode: 'ORDER' }, annexes: [{ file: 'PL-02.pdf', from: '2027-02-01', fees: { PALLET_OUT: 50000 }, fixed: { 'SCAN-X2': 5500000 }, policy: { storageDayMode: 'BOTH', palletCountMode: 'BY_FILL' } }] },
    { supplier: 'NCC-003', contract: 'HD-2025-087', kind: 'STORE', basis: { type: 'AREA', version: 1 }, steps: { BOOK: 'ON_DEMAND', QC: 'OFF', PACK: 'OFF', RETURN: 'OFF' }, items: { 'DET-3K8': { value: 120000 } }, fees: { M2_MONTH: 120000, PALLET_IN: 40000, PALLET_OUT: 40000 }, rentedM2: 80, status: 'SIGNED', signedOn: '2025-02-24', from: '2025-03-01', to: '2027-02-28', file: 'HD-2025-087.pdf', method: 'PERCENT', rate: 100, freePercent: 0.5, cap: null, policy: { ownerConsentMode: 'NOTIFY_ONLY', postExpiryFeePct: 120, pickOrder: 'OWNER_LOT', allowBackdatedTermination: 'DENIED', compOffsetMode: 'OFFSET', overdueDebtMode: 'HOLD' } },
    { supplier: 'NCC-003', contract: 'HD-2027-005', kind: 'STORE', items: { 'DET-3K8': { value: 123000 } }, fees: { M2_MONTH: 125000, PALLET_IN: 40000, PALLET_OUT: 40000 }, rentedM2: 80, status: 'DRAFT', signedOn: null, from: '2027-03-01', to: '2029-02-28', file: null, method: 'PERCENT', rate: 100, freePercent: 0.5, cap: null },
    { supplier: 'NCC-004', contract: 'HD-2026-033', kind: 'BUY', basis: { type: 'SELL', version: 1 }, items: { 'DET-3K8': { price: 119000 } }, status: 'SIGNED', signedOn: '2026-05-25', from: '2026-06-01', to: '2027-05-31', file: 'HD-2026-033.pdf', policy: { lateMinutes: 45, overTolerancePct: 2 }, annexes: [{ file: 'PL-01.pdf', from: '2027-01-10', items: { 'DET-3K8': { price: 125000 } } }] },
    { supplier: 'NCC-004', contract: 'HD-2026-034', kind: 'STORE', basis: { type: 'ALL_IN', version: 1 }, items: { 'DET-3K8': { value: 119000 } }, fees: { MONTH_FLAT: 15000000 }, otherFees: [{ code: 'RETURN_IN', name: 'Phí nhận và phân loại hàng trả', event: 'RETURN_CLASSIFY', per: 'DOC', unit: 'mỗi phiếu', qtyUnit: 'phiếu', rate: 30000 }], status: 'SIGNED', signedOn: '2026-05-25', from: '2026-06-01', to: '2027-05-31', file: 'HD-2026-034.pdf', method: 'MANUAL', freePercent: 0, cap: null, policy: { rtRestockMode: 'MANAGER_APPROVAL', rtFeeMode: 'ON_CLASSIFY', ptSelfServiceMode: 'VIEW_ONLY' }, annexes: [{ file: 'PL-01.pdf', from: '2027-03-01', policy: { flatFeeCovers: 'SEPARATE', missingFeeMode: 'BLOCK' } }] },
    { supplier: 'NCC-005', contract: 'HD-2025-040', kind: 'STORE', basis: { type: 'PALLET', version: 1 }, items: { 'DET-3K8': { value: 118000 } }, fees: { PALLET_DAY: 5500, PALLET_IN: 40000, PALLET_OUT: 40000 }, status: 'SIGNED', signedOn: '2024-12-20', from: '2025-01-01', to: '2026-12-31', file: 'HD-2025-040.pdf', method: 'PERCENT', rate: 100, freePercent: 0, cap: null, palletsLeft: 2, policy: { minPeriodFee: 500000, leftoverAction: 'SELL' } },
    { supplier: 'NCC-006', contract: 'HD-2025-052', kind: 'BUY', items: { 'MILK-1L': { price: 27000, minDays: 120 }, 'RICE-5K': { price: 92000, minDays: 180 } }, status: 'SIGNED', signedOn: '2024-12-24', from: '2025-01-01', to: '2026-12-31', file: 'HD-2025-052.pdf' },
    { supplier: 'NCC-006', contract: 'HD-2027-008', kind: 'BUY', items: { 'MILK-1L': { price: 27500, minDays: 120 }, 'RICE-5K': { price: 93000, minDays: 180 } }, status: 'DRAFT', signedOn: null, from: '2027-02-01', to: '2029-01-31', file: null }
  ],
  // Lịch trực ngày 12/01/2027 của người đủ thẩm quyền: Quản lý kho hoặc Phó quản lý kho
  duty: [{ user: 'tri.mgr', start: '06:00', end: '14:00' }, { user: 'nam.dep', start: '14:00', end: '22:00' }],
  docks: [
    { code: 'D01', temp: 'AMBIENT', active: true }, { code: 'D02', temp: 'AMBIENT', active: true },
    { code: 'D03', temp: 'COOL', active: true }, { code: 'D04', temp: 'AMBIENT', active: false }
  ],
  // dedicatedTo: ô dành riêng cho một đối tác, khi hợp đồng của họ chọn khu riêng
  locations: [
    { code: 'A-01-1-01', zone: 'STORAGE', temp: 'AMBIENT', maxKg: 1000, lpn: 'LPN-00000101' },
    { code: 'A-01-1-02', zone: 'STORAGE', temp: 'AMBIENT', maxKg: 1000, lpn: null },
    { code: 'A-01-1-03', zone: 'STORAGE', temp: 'AMBIENT', maxKg: 1000, lpn: 'LPN-00000102' },
    { code: 'A-01-1-04', zone: 'STORAGE', temp: 'AMBIENT', maxKg: 1000, lpn: 'LPN-00000104' },
    // pickFace: ô lấy hàng để trống cho lệnh bổ sung, không nằm trong gợi ý cất hàng mới nhận
    { code: 'A-01-1-05', zone: 'STORAGE', temp: 'AMBIENT', maxKg: 1000, lpn: null, pickFace: true },
    { code: 'A-01-2-01', zone: 'STORAGE', temp: 'AMBIENT', maxKg: 1000, lpn: 'LPN-00000105' },
    { code: 'A-01-2-02', zone: 'STORAGE', temp: 'AMBIENT', maxKg: 1000, lpn: 'LPN-00000098' },
    { code: 'A-01-2-03', zone: 'STORAGE', temp: 'AMBIENT', maxKg: 1000, lpn: 'LPN-00000091', dedicatedTo: 'NCC-002' },
    { code: 'A-01-2-04', zone: 'STORAGE', temp: 'AMBIENT', maxKg: 1000, lpn: 'LPN-00000075', dedicatedTo: 'NCC-002' },
    { code: 'A-01-3-01', zone: 'STORAGE', temp: 'AMBIENT', maxKg: 800, lpn: null },
    { code: 'A-01-3-02', zone: 'STORAGE', temp: 'AMBIENT', maxKg: 800, lpn: null },
    { code: 'A-01-3-03', zone: 'STORAGE', temp: 'AMBIENT', maxKg: 800, lpn: 'LPN-00000079' },
    { code: 'A-01-3-04', zone: 'STORAGE', temp: 'AMBIENT', maxKg: 800, lpn: 'LPN-00000080' },
    { code: 'B-01-1-01', zone: 'STORAGE', temp: 'AMBIENT', maxKg: 1000, lpn: null, dedicatedTo: 'NCC-002' },
    { code: 'B-01-1-02', zone: 'STORAGE', temp: 'AMBIENT', maxKg: 1000, lpn: 'LPN-00000112', dedicatedTo: 'NCC-002' },
    // Dãy D tách hóa phẩm khỏi thực phẩm; A-01-1-02 được giải phóng sau khi dời nước giặt An Khê.
    { code: 'D-01-1-01', zone: 'STORAGE', temp: 'AMBIENT', maxKg: 1000, lpn: 'LPN-00000088' },
    { code: 'D-01-1-02', zone: 'STORAGE', temp: 'AMBIENT', maxKg: 1000, lpn: null },
    { code: 'C-01-1-03', zone: 'STORAGE', temp: 'COOL', maxKg: 1000, lpn: 'LPN-00000103' },
    { code: 'C-01-1-04', zone: 'STORAGE', temp: 'COOL', maxKg: 1000, lpn: 'LPN-00000107' },
    { code: 'C-01-1-05', zone: 'STORAGE', temp: 'COOL', maxKg: 1000, lpn: 'LPN-00000108' },
    { code: 'C-01-1-06', zone: 'STORAGE', temp: 'COOL', maxKg: 1000, lpn: 'LPN-00000109' },
    { code: 'Q-01-1-01', zone: 'QUARANTINE', temp: 'AMBIENT', maxKg: 1000, lpn: 'LPN-00000099' },
    { code: 'Q-01-1-02', zone: 'QUARANTINE', temp: 'AMBIENT', maxKg: 1000, lpn: 'LPN-00000094' },
    { code: 'Q-01-1-03', zone: 'QUARANTINE', temp: 'AMBIENT', maxKg: 1000, lpn: 'LPN-00000095' },
    { code: 'Q-01-1-05', zone: 'QUARANTINE', temp: 'AMBIENT', maxKg: 1000, lpn: 'LPN-00000097' },
    { code: 'Q-02-1-01', zone: 'QUARANTINE', temp: 'COOL', maxKg: 1000, lpn: null },
    { code: 'Q-01-1-04', zone: 'QUARANTINE', temp: 'AMBIENT', maxKg: 1000, lpn: 'LPN-00000110' }
  ],
  // Giá của PO lấy từ hợp đồng còn hiệu lực vào ngày đặt mua (orderedOn), giao sau vẫn giữ giá đó
  purchaseOrders: [
    { code: 'PO-2701-0042', orderedOn: '2027-01-06', supplier: 'NCC-001', status: 'OPEN', lines: [
      { sku: 'MILK-1L', orderedBase: 1440, onAsnBase: 0 }, { sku: 'YOG-100', orderedBase: 3840, onAsnBase: 0 }, { sku: 'RICE-5K', orderedBase: 200, onAsnBase: 0 } ] },
    { code: 'PO-2701-0036', orderedOn: '2027-01-05', supplier: 'NCC-001', status: 'OPEN', lines: [{ sku: 'RICE-5K', orderedBase: 400, onAsnBase: 400 }] },
    { code: 'PO-2701-0059', orderedOn: '2027-01-06', supplier: 'NCC-004', status: 'OPEN', lines: [{ sku: 'DET-3K8', orderedBase: 360, onAsnBase: 0 }] },
    { code: 'PO-2612-0402', orderedOn: '2026-12-28', supplier: 'NCC-006', status: 'OPEN', lines: [{ sku: 'RICE-5K', orderedBase: 200, onAsnBase: 0 }] },
    { code: 'PO-2612-0390', orderedOn: '2026-12-22', supplier: 'NCC-004', status: 'CLOSED', lines: [{ sku: 'DET-3K8', orderedBase: 360, onAsnBase: 360 }] },
    { code: 'PO-2701-0055', orderedOn: '2027-01-08', supplier: 'NCC-001', status: 'OPEN', lines: [{ sku: 'YOG-100', orderedBase: 7680, onAsnBase: 7680 }] },
    { code: 'PO-2701-0058', orderedOn: '2027-01-08', supplier: 'NCC-001', status: 'OPEN', lines: [{ sku: 'YOG-100', orderedBase: 3840, onAsnBase: 3840 }] }
  ],
  // BUY đi từ PO, STORE đi từ yêu cầu gửi hàng (request) của chủ hàng
  asns: [
    { code: 'ASN-270112-001', kind: 'BUY', po: 'PO-2701-0042', supplier: 'NCC-001', dock: 'D03', start: '08:00', end: '10:00', status: 'RECEIVING', lines: [
      { sku: 'MILK-1L', expectedBase: 1440 }, { sku: 'YOG-100', expectedBase: 3840 }, { sku: 'RICE-5K', expectedBase: 200 } ] },
    { code: 'ASN-270112-002', request: 'YC-2701-0012', kind: 'STORE', supplier: 'NCC-002', dock: 'D01', start: '09:30', end: '10:30', status: 'ARRIVED', lines: [{ sku: 'SCAN-X2', expectedBase: 40 }] },
    { code: 'ASN-270112-003', request: 'YC-2701-0015', kind: 'STORE', supplier: 'NCC-003', dock: 'D02', start: '10:30', end: '12:00', status: 'SCHEDULED', lines: [{ sku: 'DET-3K8', expectedBase: 360 }] },
    { code: 'ASN-270112-004', trip: 'TRIP-01', kind: 'BUY', po: 'PO-2701-0055', supplier: 'NCC-001', dock: 'D03', start: '14:00', end: '15:30', status: 'SCHEDULED', lines: [{ sku: 'YOG-100', expectedBase: 7680 }] },
    { code: 'ASN-270112-005', kind: 'BUY', po: 'PO-2701-0058', supplier: 'NCC-001', dock: null, start: null, end: null, status: 'DRAFT', lines: [{ sku: 'YOG-100', expectedBase: 3840 }] },
    { code: 'ASN-270111-005', kind: 'BUY', po: 'PO-2701-0036', supplier: 'NCC-001', dock: 'D01', start: '13:00', end: '14:30', status: 'RECEIVED', lines: [{ sku: 'RICE-5K', expectedBase: 400 }] },
    { code: 'ASN-270111-006', request: 'YC-2701-0008', kind: 'STORE', supplier: 'NCC-003', dock: 'D02', start: '15:00', end: '16:00', status: 'CLOSED', lines: [{ sku: 'DET-3K8', expectedBase: 180 }] },
    { code: 'ASN-270111-007', request: 'YC-2701-0009', kind: 'STORE', supplier: 'NCC-001', dock: 'D01', start: '15:00', end: '16:30', status: 'RECEIVED', lines: [{ sku: 'RICE-5K', expectedBase: 400 }] },
    { code: 'ASN-261230-002', request: 'YC-2612-0051', kind: 'STORE', supplier: 'NCC-005', dock: 'D02', start: '09:00', end: '10:30', status: 'RECEIVED', lines: [{ sku: 'DET-3K8', expectedBase: 360 }] },
    { code: 'ASN-270227-009', request: 'YC-2702-0009', kind: 'STORE', supplier: 'NCC-003', dock: 'D02', start: '09:00', end: '10:00', status: 'RECEIVING', receivedOn: '2027-02-27', lines: [{ sku: 'DET-3K8', expectedBase: 180 }] }
  ],
  jointChecks: [
    { code: 'BBDK-270112-001', asn: 'ASN-270112-001', plate: '51C-000.01', deliverer: 'Lê Văn Tú', receiver: 'hai.rcv', conditionBy: 'tri.mgr', conditionAt: '08:15', signedOn: '2027-01-12', signedAt: '08:18' },
    { code: 'BBDK-270227-009', asn: 'ASN-270227-009', plate: '51C-000.09', deliverer: 'Nguyễn Hoàng', receiver: 'hai.rcv', conditionBy: 'tri.mgr', conditionAt: '09:15', signedOn: '2027-02-27', signedAt: '09:18' }
  ],
  lots: [
    { owner: 'OWN', sku: 'MILK-1L', lot: 'L2612A', expiry: '2027-06-30' },
    { owner: 'OWN', sku: 'MILK-1L', lot: 'L2612B', expiry: '2027-07-15' },
    { owner: 'OWN', sku: 'YOG-100', lot: 'Y2701B', expiry: '2027-02-20' },
    { owner: 'OWN', sku: 'RICE-5K', lot: 'G2612C', expiry: '2027-11-15' }
  ],
  serialsInStock: ['X2-000913', 'X2-000914'],
  // Kết quả nhận của ASN-270112-001, dùng xuyên suốt các màn hình IN-04 đến IN-09
  lpns: [
    { code: 'LPN-00000101', items: [{ sku: 'MILK-1L', lot: 'L2612A', base: 720 }], first: 'RECEIVED', to: 'A-01-1-01', final: 'AVAILABLE' },
    { code: 'LPN-00000102', items: [{ sku: 'MILK-1L', lot: 'L2612A', base: 360 }, { sku: 'MILK-1L', lot: 'L2612B', base: 120 }, { sku: 'RICE-5K', lot: 'G2612C', base: 60 }], first: 'RECEIVED', to: 'A-01-1-03', final: 'AVAILABLE' },
    { code: 'LPN-00000103', items: [{ sku: 'YOG-100', lot: 'Y2701B', base: 3840 }], first: 'PENDING_QC', to: 'C-01-1-03', final: 'AVAILABLE' },
    { code: 'LPN-00000104', items: [{ sku: 'MILK-1L', lot: 'L2612B', base: 216 }, { sku: 'RICE-5K', lot: 'G2612C', base: 140 }], first: 'RECEIVED', to: 'A-01-1-04', final: 'AVAILABLE' },
    { code: 'LPN-00000105', items: [{ sku: 'RICE-5K', lot: 'G2612C', base: 4 }], first: 'HOLD', to: 'A-01-2-01', final: 'AVAILABLE' }
  ],
  // LPN-00000102 tại thời điểm còn đang xếp hàng, dùng cho data test gộp pallet
  openLpns: [{ code: 'LPN-00000102', owner: 'OWN', status: 'RECEIVED', items: [{ sku: 'MILK-1L', lot: 'L2612A', base: 360 }] }],
  discrepancies: [
    { code: 'DSC-0001', type: 'DAMAGED', sku: 'MILK-1L', base: 12, lpn: null, foundAt: 'JOINT_CHECK', decision: 'RETURN_TRUCK' },
    { code: 'DSC-0002', type: 'OVER_RECEIPT', sku: 'RICE-5K', base: 4, lpn: 'LPN-00000105', foundAt: 'JOINT_CHECK', decision: 'ACCEPT' },
    { code: 'DSC-0003', type: 'SHORT', sku: 'MILK-1L', base: 12, lpn: null, foundAt: 'JOINT_CHECK', decision: 'KEEP_PO_OPEN' },
    { code: 'DSC-0012', type: 'DAMAGED', sku: 'MILK-1L', base: 12, lpn: 'LPN-00000110', asn: 'ASN-270110-003', foundAt: 'AFTER_SIGN', decision: 'RETURN_SUPPLIER' },
    { code: 'DSC-0013', type: 'DAMAGED', sku: 'MILK-1L', base: 6, lpn: 'LPN-00000111', asn: 'ASN-270110-003', foundAt: 'AFTER_SIGN', decision: 'RETURN_SUPPLIER' }
  ],
  // Hàng còn hạn ngắn hơn mức trong hợp đồng, đi theo quy trình riêng ở IN-12
  shortDated: [{ code: 'DSC-0004', asn: 'ASN-270112-004', supplier: 'NCC-001', sku: 'YOG-100', lot: 'Y2701C', expiry: '2027-02-06', base: 480, lpn: 'LPN-00000107', receiver: 'hai.rcv' },
    { code: 'DSC-0008', asn: 'ASN-270111-007', supplier: 'NCC-001', sku: 'RICE-5K', lot: 'G2606D', expiry: '2027-06-30', base: 100, lpn: 'LPN-00000097', receiver: 'hai.rcv', receivedOn: '2027-01-11' }],
  users: [
    // dept: bộ phận; role: vai trò chính; also: vai trò kiêm thêm trong cùng bộ phận
    { id: 'lan.pln', name: 'Ngọc Lan', role: 'PLANNER', dept: 'DIEU-PHOI' }, { id: 'hai.rcv', name: 'Văn Hải', role: 'RECEIVER', dept: 'VAN-HANH' },
    { id: 'ha.qc', name: 'Thu Hà', role: 'QC', dept: 'CHAT-LUONG' }, { id: 'bao.flt', name: 'Quốc Bảo', role: 'FORKLIFT', dept: 'VAN-HANH' },
    { id: 'tri.mgr', name: 'Minh Trí', role: 'MANAGER', dept: 'QUAN-LY' },
    { id: 'nam.dep', name: 'Hoài Nam', role: 'DEPUTY', dept: 'QUAN-LY' }, { id: 'mai.acc', name: 'Thanh Mai', role: 'ACCOUNTANT', dept: 'KE-TOAN' }, { id: 'thu.acc', name: 'Anh Thư', role: 'CHIEF_ACC', dept: 'KE-TOAN' },
    { id: 'vy.leg', name: 'Khánh Vy', role: 'LEGAL', dept: 'PHAP-LY' }, { id: 'quan.adm', name: 'Đức Quân', role: 'ADMIN', dept: 'HE-THONG' }, { id: 'viet.pck', name: 'Quốc Việt', role: 'PICKER', dept: 'VAN-HANH' },
    { id: 'son.pck', name: 'Hữu Sơn', role: 'PICKER', also: ['RECEIVER'], dept: 'VAN-HANH' }
  ],
  // Dữ liệu tồn kho mẫu dùng cho module Tồn kho (IV-01 đến IV-04), nối tiếp từ các LPN của Nhập kho.
  // Một số lô dùng chung số lô G2612C giữa OWN và NCC-001 để kiểm tách chủ hàng.
  inventory: [
    { lpn: 'LPN-00000101', unitType: 'PALLET', owner: 'OWN', sku: 'MILK-1L', lot: 'L2612A', expiry: '2027-06-30', onHand: 720, allocated: 120, blocked: 0, status: 'AVAILABLE', location: 'A-01-1-01', receivedOn: '2027-01-12', termId: 'HD-2026-014', asn: 'ASN-270112-001', nearExpiry: false },
    { lpn: 'LPN-00000102', unitType: 'PALLET', owner: 'OWN', sku: 'MILK-1L', lot: 'L2612A', expiry: '2027-06-30', onHand: 360, allocated: 0, blocked: 0, status: 'AVAILABLE', location: 'A-01-1-03', receivedOn: '2027-01-12', termId: 'HD-2026-014', asn: 'ASN-270112-001', nearExpiry: false },
    { lpn: 'LPN-00000102', unitType: 'PALLET', owner: 'OWN', sku: 'MILK-1L', lot: 'L2612B', expiry: '2027-07-15', onHand: 120, allocated: 0, blocked: 0, status: 'AVAILABLE', location: 'A-01-1-03', receivedOn: '2027-01-12', termId: 'HD-2026-014', asn: 'ASN-270112-001', nearExpiry: false },
    { lpn: 'LPN-00000102', unitType: 'PALLET', owner: 'OWN', sku: 'RICE-5K', lot: 'G2612C', expiry: '2027-11-15', onHand: 60, allocated: 0, blocked: 0, status: 'AVAILABLE', location: 'A-01-1-03', receivedOn: '2027-01-12', termId: 'HD-2026-014', asn: 'ASN-270112-001', nearExpiry: false },
    { lpn: 'LPN-00000103', unitType: 'PALLET', owner: 'OWN', sku: 'YOG-100', lot: 'Y2701B', expiry: '2027-02-20', onHand: 3840, allocated: 480, blocked: 0, status: 'AVAILABLE', location: 'C-01-1-03', receivedOn: '2027-01-12', termId: 'HD-2026-014', asn: 'ASN-270112-001', nearExpiry: false },
    { lpn: 'LPN-00000107', unitType: 'PALLET', owner: 'OWN', sku: 'YOG-100', lot: 'Y2701C', expiry: '2027-02-06', onHand: 480, allocated: 0, blocked: 0, status: 'AVAILABLE', location: 'C-01-1-04', receivedOn: '2027-01-12', termId: 'HD-2026-014', asn: 'ASN-270112-004', nearExpiry: true, lastShipOn: '2027-01-31' },
    { lpn: 'LPN-00000098', unitType: 'PALLET', owner: 'NCC-001', sku: 'RICE-5K', lot: 'G2612C', expiry: '2027-10-20', onHand: 180, allocated: 0, blocked: 0, status: 'AVAILABLE', location: 'A-01-2-02', receivedOn: '2027-01-11', termId: 'HD-2026-015', asn: 'ASN-270111-007', nearExpiry: false },
    // 100 bao còn hạn ngắn hơn mức hợp đồng, nằm khu cách ly chờ Minh Phát trả lời
    { lpn: 'LPN-00000097', unitType: 'PALLET', owner: 'NCC-001', sku: 'RICE-5K', lot: 'G2606D', expiry: '2027-06-30', onHand: 100, allocated: 0, blocked: 100, status: 'HOLD', location: 'Q-01-1-05', receivedOn: '2027-01-11', termId: 'HD-2026-015', asn: 'ASN-270111-007', nearExpiry: false },
    { lpn: 'LPN-00000099', unitType: 'CARTON', owner: 'NCC-001', sku: 'RICE-5K', lot: 'G2612C', expiry: '2027-10-20', onHand: 2, allocated: 0, blocked: 2, status: 'DAMAGED', location: 'Q-01-1-01', receivedOn: '2027-01-11', termId: 'HD-2026-015', asn: 'ASN-270111-007', nearExpiry: false },
    { lpn: 'LPN-00000091', unitType: 'PALLET', owner: 'NCC-002', sku: 'SCAN-X2', lot: null, expiry: null, onHand: 10, allocated: 2, blocked: 0, status: 'AVAILABLE', location: 'A-01-2-03', receivedOn: '2027-01-10', termId: 'HD-2026-021', asn: 'ASN-270112-002', nearExpiry: false, serials: ['X2-000921', 'X2-000922', 'X2-000923', 'X2-000924', 'X2-000925', 'X2-000926', 'X2-000927', 'X2-000928', 'X2-000929', 'X2-000930'] },
    { lpn: 'LPN-00000088', unitType: 'PALLET', owner: 'NCC-003', sku: 'DET-3K8', lot: 'D2612B', expiry: null, onHand: 180, allocated: 0, blocked: 0, status: 'AVAILABLE', location: 'D-01-1-01', receivedOn: '2027-01-11', termId: 'HD-2025-087', asn: 'ASN-270111-006', nearExpiry: false },
    // NCC-005 còn 360 can = 2 pallet, mỗi pallet 180 can (720 kg, vừa ô chịu 800 kg)
    { lpn: 'LPN-00000079', unitType: 'PALLET', owner: 'NCC-005', sku: 'DET-3K8', lot: 'D2611A', expiry: null, onHand: 180, allocated: 0, blocked: 0, status: 'AVAILABLE', location: 'A-01-3-03', receivedOn: '2026-12-30', termId: 'HD-2025-040', asn: 'ASN-261230-002', nearExpiry: false },
    { lpn: 'LPN-00000080', unitType: 'PALLET', owner: 'NCC-005', sku: 'DET-3K8', lot: 'D2611A', expiry: null, onHand: 180, allocated: 0, blocked: 0, status: 'AVAILABLE', location: 'A-01-3-04', receivedOn: '2026-12-30', termId: 'HD-2025-040', asn: 'ASN-261230-002', nearExpiry: false },
    { lpn: 'LPN-00000094', unitType: 'PALLET', owner: 'OWN', sku: 'RICE-5K', lot: 'G2601X', expiry: '2027-01-10', onHand: 20, allocated: 0, blocked: 20, status: 'HOLD', location: 'Q-01-1-02', receivedOn: '2026-07-15', termId: 'HD-2026-014', asn: 'ASN-260715-002', nearExpiry: true, lastShipOn: '2027-01-05' },
    { lpn: 'LPN-00000095', unitType: 'PALLET', owner: 'OWN', sku: 'MILK-1L', lot: 'L2612H', expiry: '2027-08-20', onHand: 60, allocated: 0, blocked: 60, status: 'HOLD', location: 'Q-01-1-03', receivedOn: '2027-01-10', termId: 'HD-2026-014', asn: 'ASN-270110-003', nearExpiry: false },
    // Hai LPN này đã có trong luồng Nhập kho nên cũng phải xuất hiện trong tồn kho
    { lpn: 'LPN-00000104', unitType: 'PALLET', owner: 'OWN', sku: 'MILK-1L', lot: 'L2612B', expiry: '2027-07-15', onHand: 216, allocated: 0, blocked: 0, status: 'AVAILABLE', location: 'A-01-1-04', receivedOn: '2027-01-12', termId: 'HD-2026-014', asn: 'ASN-270112-001', nearExpiry: false },
    { lpn: 'LPN-00000104', unitType: 'PALLET', owner: 'OWN', sku: 'RICE-5K', lot: 'G2612C', expiry: '2027-11-15', onHand: 140, allocated: 0, blocked: 0, status: 'AVAILABLE', location: 'A-01-1-04', receivedOn: '2027-01-12', termId: 'HD-2026-014', asn: 'ASN-270112-001', nearExpiry: false },
    { lpn: 'LPN-00000105', unitType: 'PALLET', owner: 'OWN', sku: 'RICE-5K', lot: 'G2612C', expiry: '2027-11-15', onHand: 4, allocated: 0, blocked: 0, status: 'AVAILABLE', location: 'A-01-2-01', receivedOn: '2027-01-12', termId: 'HD-2026-014', asn: 'ASN-270112-001', nearExpiry: false },
    // Hai serial X2-000913/914 đang nằm trên LPN-00000075
    { lpn: 'LPN-00000075', unitType: 'PALLET', owner: 'NCC-002', sku: 'SCAN-X2', lot: null, expiry: null, onHand: 2, allocated: 0, blocked: 0, status: 'AVAILABLE', location: 'A-01-2-04', receivedOn: '2026-12-15', termId: 'HD-2026-021', asn: 'ASN-261215-001', nearExpiry: false, serials: ['X2-000913', 'X2-000914'] },
    // Pallet Đông Sơn ở khu riêng, không thuộc đợt kiểm kê đang mở; dùng cho ca hủy có quét trả kệ thật.
    { lpn: 'LPN-00000112', unitType: 'PALLET', owner: 'NCC-002', sku: 'SCAN-X2', lot: null, expiry: null, onHand: 2, allocated: 2, blocked: 0, status: 'AVAILABLE', location: 'B-01-1-02', receivedOn: '2027-01-10', termId: 'HD-2026-021', asn: 'ASN-270112-002', nearExpiry: false, serials: ['X2-000931', 'X2-000932'] },
    // Hai pallet sữa chua cận hạn cùng ngày nhập, khác ngày xuất chót (107: 31/01, 108: 25/01) để kiểm gộp
    { lpn: 'LPN-00000108', unitType: 'PALLET', owner: 'OWN', sku: 'YOG-100', lot: 'Y2701D', expiry: '2027-02-10', onHand: 480, allocated: 0, blocked: 0, status: 'AVAILABLE', location: 'C-01-1-05', receivedOn: '2027-01-12', termId: 'HD-2026-014', asn: 'ASN-270112-004', nearExpiry: true, lastShipOn: '2027-01-25' },
    // Pallet sữa chua thường nhập ngày 10/01 để kiểm chặn gộp khác ngày nhập
    { lpn: 'LPN-00000109', unitType: 'PALLET', owner: 'OWN', sku: 'YOG-100', lot: 'Y2701E', expiry: '2027-03-15', onHand: 480, allocated: 0, blocked: 0, status: 'AVAILABLE', location: 'C-01-1-06', receivedOn: '2027-01-10', termId: 'HD-2026-014', asn: 'ASN-270110-004', nearExpiry: false },
    { lpn: 'LPN-00000110', unitType: 'CARTON', owner: 'OWN', sku: 'MILK-1L', lot: 'L2612A', expiry: '2027-06-30', onHand: 12, allocated: 0, blocked: 12, status: 'DAMAGED', location: 'Q-01-1-04', receivedOn: '2027-01-10', termId: 'HD-2026-014', asn: 'ASN-270110-003', nearExpiry: false }
  ],
  invMovements: [
    { at: '2027-01-12 08:21', type: 'RECEIPT', doc: 'ASN-270112-001', owner: 'OWN', lpn: 'LPN-00000102', sku: 'MILK-1L', lot: 'L2612A', qty: 360, from: 'RCV-03', to: 'RCV-03', status: 'RECEIVED', actor: 'hai.rcv' },
    { at: '2027-01-12 08:30', type: 'RECEIPT', doc: 'ASN-270112-001', owner: 'OWN', lpn: 'LPN-00000102', sku: 'MILK-1L', lot: 'L2612B', qty: 120, from: 'RCV-03', to: 'RCV-03', status: 'RECEIVED', actor: 'hai.rcv' },
    { at: '2027-01-12 08:34', type: 'RECEIPT', doc: 'ASN-270112-001', owner: 'OWN', lpn: 'LPN-00000102', sku: 'RICE-5K', lot: 'G2612C', qty: 60, from: 'RCV-03', to: 'RCV-03', status: 'RECEIVED', actor: 'hai.rcv' },
    { at: '2027-01-12 09:08', type: 'MOVE', doc: 'PUT-00102', owner: 'OWN', lpn: 'LPN-00000102', sku: 'MILK-1L', lot: 'L2612A', qty: 360, from: 'RCV-03', to: 'A-01-1-03', status: 'AVAILABLE', actor: 'bao.flt' },
    { at: '2027-01-11 16:40', type: 'SPLIT', doc: 'DSC-0005', owner: 'NCC-001', lpn: 'LPN-00000099', sku: 'RICE-5K', lot: 'G2612C', qty: 2, from: 'LPN-00000098', to: 'Q-01-1-01', status: 'DAMAGED', actor: 'bao.flt' }
  ],
  shippedRefs: [
    { order: 'SO-2701-0108', owner: 'OWN', sku: 'MILK-1L', lot: 'L2612A', qty: 120, receivedOn: '2027-01-08', shippedOn: '2027-01-11', customer: 'Siêu thị An Phú' },
    { order: 'SO-2701-0112', owner: 'NCC-001', sku: 'RICE-5K', lot: 'G2612C', qty: 20, receivedOn: '2027-01-11', shippedOn: '2027-01-12', customer: 'Đại lý Minh Tâm' },
    { order: 'SO-2612-0088', owner: 'NCC-002', sku: 'SCAN-X2', lot: null, qty: 1, receivedOn: '2026-11-10', shippedOn: '2026-12-18', customer: 'Showroom Đông Sơn' },
    { order: 'SO-2612-0133', owner: 'NCC-004', sku: 'DET-3K8', lot: 'D2612A', qty: 2, receivedOn: '2026-12-07', shippedOn: '2026-12-28', customer: 'Đại lý Tân Hòa' }
  ],
  recalls: [],
  serialRecords: [
    { serial: 'X2-000913', owner: 'NCC-002', sku: 'SCAN-X2', lpn: 'LPN-00000075', status: 'IN_STOCK', receivedOn: '2026-12-15', asn: 'ASN-261215-001' },
    { serial: 'X2-000914', owner: 'NCC-002', sku: 'SCAN-X2', lpn: 'LPN-00000075', status: 'IN_STOCK', receivedOn: '2026-12-15', asn: 'ASN-261215-001' },
    { serial: 'X2-000931', owner: 'NCC-002', sku: 'SCAN-X2', lpn: 'LPN-00000112', status: 'ALLOCATED', receivedOn: '2027-01-10', asn: 'ASN-270112-002', order: 'SO-2701-0124' },
    { serial: 'X2-000932', owner: 'NCC-002', sku: 'SCAN-X2', lpn: 'LPN-00000112', status: 'ALLOCATED', receivedOn: '2027-01-10', asn: 'ASN-270112-002', order: 'SO-2701-0124' },
    { serial: 'X2-000801', owner: 'NCC-002', sku: 'SCAN-X2', lpn: null, status: 'SHIPPED', receivedOn: '2026-11-10', asn: 'ASN-261110-003', order: 'SO-2612-0088' },
    ...Array.from({ length: 10 }, (_, k) => ({ serial: 'X2-000' + (921 + k), owner: 'NCC-002', sku: 'SCAN-X2', lpn: 'LPN-00000091', status: 'IN_STOCK', receivedOn: '2027-01-10', asn: 'ASN-270112-002' }))
  ],
  // Thời gian mỗi pallet hàng gửi nằm trong kho, tính từ sổ biến động tồn. out là ngày pallet rời kho, trống là còn trong kho.
  // rented: pallet nằm trong phần diện tích đối tác thuê. faultFrom: từ ngày này hàng nằm lại do lỗi của kho nên không tính tiền.
  palletStays: [
    { lpn: 'LPN-00000041', owner: 'NCC-001', fill: 100, in: '2026-11-20', out: '2026-12-08' }, { lpn: 'LPN-00000042', owner: 'NCC-001', fill: 60, in: '2026-11-20', out: '2026-12-08' },
    { lpn: 'LPN-00000043', owner: 'NCC-001', fill: 100, in: '2026-12-02', out: '2026-12-20' }, { lpn: 'LPN-00000044', owner: 'NCC-001', fill: 100, in: '2026-12-02', out: '2026-12-29' },
    { lpn: 'LPN-00000045', owner: 'NCC-001', fill: 50, in: '2026-12-10', out: '2027-01-09' }, { lpn: 'LPN-00000098', owner: 'NCC-001', fill: 100, in: '2027-01-11', out: null }, { lpn: 'LPN-00000097', owner: 'NCC-001', fill: 50, in: '2027-01-11', out: null },
    { lpn: 'LPN-00000061', owner: 'NCC-002', fill: 40, in: '2026-11-10', out: '2026-12-18', rented: true }, { lpn: 'LPN-00000063', owner: 'NCC-002', fill: 100, in: '2026-12-05', out: '2026-12-23' },
    { lpn: 'LPN-00000075', owner: 'NCC-002', fill: 1, in: '2026-12-15', out: null, rented: true }, { lpn: 'LPN-00000091', owner: 'NCC-002', fill: 5, in: '2027-01-10', out: null, rented: true },
    { lpn: 'LPN-00000065', owner: 'NCC-003', fill: 100, in: '2026-12-04', out: '2026-12-22' }, { lpn: 'LPN-00000066', owner: 'NCC-003', fill: 100, in: '2026-12-04', out: '2027-01-08' }, { lpn: 'LPN-00000088', owner: 'NCC-003', fill: 100, in: '2027-01-11', out: null },
    { lpn: 'LPN-00000068', owner: 'NCC-004', fill: 100, in: '2026-12-07', out: '2026-12-28' }, { lpn: 'LPN-00000069', owner: 'NCC-004', fill: 100, in: '2026-12-07', out: '2026-12-28' },
    { lpn: 'LPN-00000079', owner: 'NCC-005', fill: 100, in: '2026-12-30', out: null }, { lpn: 'LPN-00000080', owner: 'NCC-005', fill: 100, in: '2026-12-30', out: null }
  ],
  // Việc phát sinh phí một lần: nhập, xuất, dịch vụ riêng. receivedOn là ngày nhập của pallet, dùng để tra đơn giá phí xuất.
  feeEvents: [
    { owner: 'NCC-001', fee: 'PALLET_IN', on: '2026-11-20', qty: 2, doc: 'ASN-261120-001' },
    { owner: 'NCC-001', fee: 'PALLET_IN', on: '2026-12-02', qty: 2, doc: 'ASN-261202-001' }, { owner: 'NCC-001', fee: 'PALLET_IN', on: '2026-12-10', qty: 1, doc: 'ASN-261210-002' },
    { owner: 'NCC-001', fee: 'PALLET_OUT', on: '2026-12-08', receivedOn: '2026-11-20', qty: 2, doc: 'SO-2612-0031' }, { owner: 'NCC-001', fee: 'PALLET_OUT', on: '2026-12-20', receivedOn: '2026-12-02', qty: 1, doc: 'SO-2612-0095' }, { owner: 'NCC-001', fee: 'PALLET_OUT', on: '2026-12-29', receivedOn: '2026-12-02', qty: 1, doc: 'SO-2612-0140' },
    { owner: 'NCC-001', fee: 'PALLET_OUT', on: '2027-01-09', receivedOn: '2026-12-10', qty: 1, doc: 'SO-2701-0101' }, { owner: 'NCC-001', fee: 'PALLET_IN', on: '2027-01-11', qty: 2, doc: 'ASN-270111-007' },
    { owner: 'NCC-002', fee: 'PALLET_IN', on: '2026-12-05', qty: 1, doc: 'ASN-261205-003' }, { owner: 'NCC-002', fee: 'PALLET_IN', on: '2026-12-15', qty: 1, doc: 'ASN-261215-001' },
    { owner: 'NCC-002', fee: 'PALLET_OUT', on: '2026-12-18', receivedOn: '2026-11-10', qty: 1, doc: 'SO-2612-0088' }, { owner: 'NCC-002', fee: 'PALLET_OUT', on: '2026-12-23', receivedOn: '2026-12-05', qty: 1, doc: 'SO-2612-0117' },
    { owner: 'NCC-002', fee: 'LABEL', on: '2026-12-16', qty: 200, doc: 'DV-2612-004' }, { owner: 'NCC-002', fee: 'PALLET_IN', on: '2027-01-10', qty: 1, doc: 'ASN-270112-002' },
    { owner: 'NCC-003', fee: 'PALLET_IN', on: '2026-12-04', qty: 2, doc: 'ASN-261204-001' }, { owner: 'NCC-003', fee: 'PALLET_OUT', on: '2026-12-22', receivedOn: '2026-12-04', qty: 1, doc: 'SO-2612-0110' },
    { owner: 'NCC-003', fee: 'PALLET_OUT', on: '2027-01-08', receivedOn: '2026-12-04', qty: 1, doc: 'SO-2701-0097' }, { owner: 'NCC-003', fee: 'PALLET_IN', on: '2027-01-11', qty: 1, doc: 'ASN-270111-006' },
    { owner: 'NCC-004', fee: 'PALLET_IN', on: '2026-12-07', qty: 2, doc: 'ASN-261207-004' }, { owner: 'NCC-004', fee: 'PALLET_OUT', on: '2026-12-28', receivedOn: '2026-12-07', qty: 2, doc: 'SO-2612-0133' },
    { owner: 'NCC-005', fee: 'PALLET_IN', on: '2026-12-30', qty: 2, doc: 'ASN-261230-002' }
  ],
  // Phiếu bồi thường đã duyệt cho hàng gửi
  compensations: [{ code: 'BT-2612-03', supplier: 'NCC-003', amount: 360000, approvedOn: '2026-12-18', note: 'Kho làm hỏng nước giặt' }],
  // Bảng phí kỳ tháng 12/2026. Số tiền không lưu ở đây: catalog tính lại từ hợp đồng, thời gian lưu và việc phát sinh.
  bills: [
    { code: 'BP-2612-001', supplier: 'NCC-001', period: '2026-12-31', status: 'SENT', by: 'mai.acc', approvedBy: 'thu.acc', sentOn: '2027-01-04' },
    { code: 'BP-2612-002', supplier: 'NCC-002', period: '2026-12-25', status: 'DISPUTED', by: 'mai.acc', approvedBy: 'thu.acc', sentOn: '2026-12-29', answeredOn: '2027-01-05', dispute: { lineId: 'LABEL|HD-2026-021|500|', fee: 'LABEL', claimed: 180, reason: 'Phiếu DV-2612-004 chỉ ký 180 nhãn' } },
    { code: 'BP-2612-003', supplier: 'NCC-003', period: '2026-12-31', status: 'SUBMITTED', by: 'mai.acc' },
    { code: 'BP-2612-004', supplier: 'NCC-004', period: '2026-12-31', status: 'CONFIRMED', by: 'mai.acc', approvedBy: 'thu.acc', sentOn: '2027-01-04', answeredOn: '2027-01-08' },
    { code: 'BP-2612-005', supplier: 'NCC-005', period: '2026-12-31', status: 'DRAFT', by: 'mai.acc' },
    { code: 'BP-2611-001', supplier: 'NCC-001', period: '2026-11-30', status: 'CLOSED', by: 'mai.acc', approvedBy: 'thu.acc', sentOn: '2026-12-02', answeredOn: '2026-12-04', closedOn: '2026-12-08' }
  ],
  // Số còn nợ do phần mềm kế toán đồng bộ. WMS không tự suy ra từ ngày chốt; paidAmount = amount là đã trả hết.
  receivables: [{ owner: 'NCC-003', bill: 'BP-2611-ANKHE', amount: 2500000, paidAmount: 0, dueOn: '2027-01-05', source: 'ERP-AR-270105-03', syncedAt: '2027-01-12 08:00' }],
  // Đơn xuất mẫu cho module Xuất kho (OU-01 đến OU-05)
  outboundOrders: [
    { order: 'SO-2701-0119', kind: 'BUY', owner: 'OWN', customer: 'Siêu thị An Phú', shipBy: '2027-01-13', status: 'PICKING', lines: [{ sku: 'MILK-1L', uom: 'thùng', qty: 10, base: 120 }, { sku: 'YOG-100', uom: 'thùng', qty: 10, base: 480 }], allocations: [{ lpn: 'LPN-00000101', sku: 'MILK-1L', lot: 'L2612A', qty: 120, picked: 60 }, { lpn: 'LPN-00000103', sku: 'YOG-100', lot: 'Y2701B', qty: 480, picked: 0 }] },
    { order: 'SO-2701-0120', kind: 'BUY', owner: 'OWN', customer: 'Siêu thị An Phú', shipBy: '2027-01-13', status: 'OPEN', lines: [{ sku: 'YOG-100', uom: 'thùng', qty: 15, base: 720 }] },
    { order: 'SO-2701-0121', kind: 'STORE', owner: 'NCC-001', customer: 'Đại lý Minh Tâm', shipBy: '2027-01-13', status: 'OPEN', lines: [{ sku: 'RICE-5K', uom: 'bao', qty: 100, base: 100 }] },
    { order: 'SO-2701-0122', kind: 'STORE', owner: 'NCC-005', customer: 'Kho Bình An (lấy về)', shipBy: '2027-01-14', status: 'OPEN', lines: [{ sku: 'DET-3K8', uom: 'can', qty: 360, base: 360 }] },
    { order: 'SO-2701-0123', kind: 'STORE', owner: 'NCC-002', customer: 'Showroom Đông Sơn', shipBy: '2027-01-13', status: 'PICKING', lines: [{ sku: 'SCAN-X2', uom: 'cái', qty: 2, base: 2 }], allocations: [{ lpn: 'LPN-00000091', sku: 'SCAN-X2', lot: null, qty: 2, picked: 1, serials: ['X2-000921'] }] },
    { order: 'SO-2701-0124', kind: 'STORE', owner: 'NCC-002', customer: 'Showroom Đông Sơn', shipBy: '2027-01-14', status: 'PICKING', lines: [{ sku: 'SCAN-X2', uom: 'cái', qty: 2, base: 2 }], allocations: [{ lpn: 'LPN-00000112', sku: 'SCAN-X2', lot: null, qty: 2, picked: 1, serials: ['X2-000931'] }] }
  ],
  // Đợt kiểm kê và phiếu điều chỉnh mẫu cho module Kiểm kê & điều chỉnh (CC-01 đến CC-04)
  // Chuyến giao mẫu (OU-06). Mỗi đơn đã đóng gói; packages là mã kiện để quét lên xe, pallets là pallet xuất tính phí và có thể dùng chung cho nhiều đơn.
  trips: [
    { code: 'CX-2701-01', plannedOn: '2027-01-12', status: 'LOADING', vehiclePlate: '51C-771.09', driverName: 'Lê Minh', orders: [
      { order: 'SO-2701-0141', kind: 'BUY', owner: 'OWN', customer: 'Siêu thị An Phú', status: 'PACKED', lines: [{ sku: 'MILK-1L', base: 240 }], packages: ['KI-0141-1', 'KI-0141-2'], pallets: [{ id: 'PX-0141', receivedOn: '2027-01-08' }] },
      { order: 'SO-2701-0142', kind: 'STORE', owner: 'NCC-001', customer: 'Đại lý Minh Tâm', status: 'PACKED', lines: [{ sku: 'RICE-5K', base: 40 }], packages: ['KI-0142-1'], pallets: [{ id: 'PX-0142', receivedOn: '2027-01-11' }] },
      { order: 'SO-2701-0143', kind: 'STORE', owner: 'NCC-001', customer: 'Tạp hóa Bảy Hiền', status: 'PACKED', lines: [{ sku: 'RICE-5K', base: 25 }], packages: ['KI-0143-1'], pallets: [{ id: 'PX-0142', receivedOn: '2027-01-11' }] },
      { order: 'SO-2701-0144', kind: 'STORE', owner: 'NCC-002', customer: 'Showroom Đông Sơn', status: 'PACKED', lines: [{ sku: 'SCAN-X2', base: 2 }], packages: ['KI-0144-1'], pallets: [{ id: 'PX-0144', receivedOn: '2027-01-10' }] },
      { order: 'SO-2701-0145', kind: 'STORE', owner: 'NCC-003', customer: 'Đại lý Tân Bình', status: 'PACKED', lines: [{ sku: 'DET-3K8', base: 60 }], packages: ['KI-0145-1'], pallets: [{ id: 'PX-0145', receivedOn: '2027-01-11' }] }
    ] },
    // 200 đơn bán lẻ của công ty, 36 đơn đầu có hai kiện
    { code: 'CX-2701-02', plannedOn: '2027-01-12', status: 'LOADING', vehiclePlate: '51D-204.77', driverName: 'Trần Văn Bình', orders: Array.from({ length: 200 }, (_, k) => { const n = String(k + 1).padStart(3, '0'); return { order: `DL-2701-${n}`, kind: 'BUY', owner: 'OWN', customer: 'Khách mua lẻ', status: 'PACKED', lines: [{ sku: 'MILK-1L', base: k < 36 ? 6 : 3 }], packages: k < 36 ? [`KL-${n}-1`, `KL-${n}-2`] : [`KL-${n}-1`], pallets: [{ id: `PL-${1 + Math.floor(k / 50)}`, receivedOn: '2027-01-08' }] }; }) }
  ],
  // Việc đã làm với hàng còn lại của đối tác hết hợp đồng (CT-09): notice là thông báo đã gửi, plan là ngày chủ hàng hẹn tới lấy. Hôm nay chưa đối tác nào tới mốc này.
  leftovers: [],
  cycleCounts: [
    {
      code: 'KK-2612-01', scope: 'ZONE', target: 'Dãy A-01', status: 'CLOSED', createdBy: 'lan.pln', createdOn: '2026-12-21', approvedBy: 'tri.mgr', closedOn: '2026-12-21', adjustment: 'ADJ-2612-01', freeze: true, blind: true,
      locations: ['A-01-1-01', 'A-01-1-02', 'A-01-1-03', 'A-01-1-04', 'A-01-2-01', 'A-01-2-02', 'A-01-2-04', 'A-01-3-01'],
      lines: [['A-01-1-01', 'LPN-00000044', 'NCC-001', 'RICE-5K', 'G2611A', 200], ['A-01-1-02', 'LPN-00000066', 'NCC-003', 'DET-3K8', 'D2611C', 180], ['A-01-1-03', 'LPN-00000068', 'NCC-004', 'DET-3K8', 'D2612A', 180], ['A-01-1-04', 'LPN-00000069', 'NCC-004', 'DET-3K8', 'D2612A', 180],
        ['A-01-2-01', 'LPN-00000093', 'OWN', 'RICE-5K', 'G2611E', 100], ['A-01-2-02', 'LPN-00000045', 'NCC-001', 'RICE-5K', 'G2611A', 100], ['A-01-2-04', 'LPN-00000075', 'NCC-002', 'SCAN-X2', null, 2], ['A-01-3-01', 'LPN-00000092', 'OWN', 'MILK-1L', 'L2611K', 360]]
        .map(([location, lpn, owner, sku, lot, base], k) => ({ id: `CCL-A${k + 1}`, location, lpn, owner, sku, lot, expiry: null, bookBase: base, count1: base, count1By: 'bao.flt', count2: null, count2By: null, state: 'MATCHED' }))
    },
    {
      code: 'KK-2701-01', scope: 'ZONE', target: 'Dãy A-01', status: 'COUNTING', createdBy: 'tri.mgr', createdOn: '2027-01-12', freeze: true, blind: true,
      locations: ['A-01-1-01', 'D-01-1-01', 'A-01-2-03'],
      lines: [
        { id: 'CCL-01', location: 'A-01-1-01', lpn: 'LPN-00000101', owner: 'OWN', sku: 'MILK-1L', lot: 'L2612A', expiry: '2027-06-30', bookBase: 720, count1: 708, count1By: 'viet.pck', count2: null, count2By: null, state: 'RECOUNT_REQUIRED' },
        { id: 'CCL-02', location: 'D-01-1-01', lpn: 'LPN-00000088', owner: 'NCC-003', sku: 'DET-3K8', lot: 'D2612B', expiry: null, bookBase: 180, count1: 178, count1By: 'bao.flt', count2: null, count2By: null, state: 'VARIANCE' },
        { id: 'CCL-03', location: 'A-01-2-03', lpn: 'LPN-00000091', owner: 'NCC-002', sku: 'SCAN-X2', lot: null, expiry: null, bookBase: 10, count1: 9, count1By: 'ha.qc', count2: null, count2By: null, missingSerials: ['X2-000930'], state: 'RECOUNT_REQUIRED' }
      ]
    },
    {
      code: 'KK-2701-02', scope: 'OWNER', target: 'NCC-001', status: 'REVIEWING', createdBy: 'lan.pln', createdOn: '2027-01-11', freeze: true, blind: true,
      locations: ['A-01-2-02', 'A-01-1-04'],
      lines: [
        { id: 'CCL-04', location: 'A-01-2-02', lpn: 'LPN-00000098', owner: 'NCC-001', sku: 'RICE-5K', lot: 'G2612C', expiry: '2027-10-20', bookBase: 180, count1: 176, count1By: 'bao.flt', count2: 176, count2By: 'hai.rcv', state: 'PENDING_DECISION', reason: 'DAMAGED_HANDLING', fault: 'WAREHOUSE' },
        { id: 'CCL-05', location: 'A-01-1-04', lpn: 'LPN-00000104', owner: 'OWN', sku: 'MILK-1L', lot: 'L2612B', expiry: '2027-07-15', bookBase: 216, count1: 228, count1By: 'hai.rcv', count2: 228, count2By: 'viet.pck', state: 'PENDING_DECISION', reason: 'UNRECORDED_RECEIPT', fault: 'SYSTEM' }
      ]
    },
    {
      code: 'KK-2701-03', scope: 'SKU', target: 'YOG-100', status: 'APPROVED', createdBy: 'lan.pln', createdOn: '2027-01-10', approvedBy: 'tri.mgr', freeze: true, blind: false,
      locations: ['C-01-1-03'],
      lines: [
        { id: 'CCL-06', location: 'C-01-1-03', lpn: 'LPN-00000103', owner: 'OWN', sku: 'YOG-100', lot: 'Y2701B', expiry: '2027-02-20', bookBase: 3840, count1: 3792, count1By: 'viet.pck', count2: 3792, count2By: 'ha.qc', state: 'APPROVED', reason: 'DAMAGED_HANDLING', fault: 'WAREHOUSE', decidedBy: 'tri.mgr' }
      ]
    },
    {
      code: 'KK-2701-04', scope: 'LOCATION', target: 'A-01-3-03', status: 'CLOSED', createdBy: 'lan.pln', createdOn: '2027-01-08', approvedBy: 'tri.mgr', closedOn: '2027-01-09', adjustment: 'ADJ-2701-00', freeze: true, blind: true,
      locations: ['A-01-3-03'],
      lines: [
        { id: 'CCL-07', location: 'A-01-3-03', lpn: 'LPN-00000079', owner: 'NCC-005', sku: 'DET-3K8', lot: 'D2611A', expiry: null, bookBase: 180, count1: 180, count1By: 'bao.flt', count2: null, count2By: null, state: 'MATCHED' }
      ]
    },
    {
      code: 'KK-2701-05', scope: 'LOCATION', target: 'Q-01-1-05', status: 'REVIEWING', createdBy: 'lan.pln', createdOn: '2027-01-12', freeze: true, blind: true,
      locations: ['Q-01-1-05'],
      lines: [
        { id: 'CCL-08', location: 'Q-01-1-05', lpn: 'LPN-00000097', owner: 'NCC-001', sku: 'RICE-5K', lot: 'G2606D', expiry: '2027-06-30', bookBase: 100, count1: 80, count1By: 'viet.pck', count2: 80, count2By: 'ha.qc', state: 'PENDING_DECISION', reason: 'PRIOR_COUNT_ERROR', fault: 'WAREHOUSE', priorBill: 'BP-2611-001', priorReceivedOn: '2026-11-20', priorFrom: '2026-11-21', priorTo: '2026-11-30', deltaPallets: -1 }
      ]
    }
  ],
  adjustments: [
    { code: 'ADJ-2612-01', countCode: 'KK-2612-01', status: 'CLOSED', closedOn: '2026-12-21', closedBy: 'tri.mgr', lines: [], note: 'Khớp số sổ, mở khóa ô' },
    { code: 'ADJ-2701-00', countCode: 'KK-2701-04', status: 'CLOSED', closedOn: '2027-01-09', closedBy: 'tri.mgr', lines: [], note: 'Khớp số sổ, mở khóa ô' }
  ],
  // Dữ liệu mẫu cho Điều chuyển & bổ sung (TR), Hàng trả (RT), Trao đổi Excel (IG) và Cổng chủ hàng (PT)
  warehouses: [
    { code: 'HCM1', name: 'Kho HCM1', role: 'Kho chính' },
    { code: 'HN1', name: 'Kho HN1', role: 'Kho miền Bắc' }
  ],
  transfers: [
    { code: 'TR-2701-00', type: 'BIN_MOVE', owner: 'NCC-003', lpn: 'LPN-00000088', sku: 'DET-3K8', lot: 'D2612B', qtyBase: 180, fromLoc: 'A-01-3-01', toLoc: 'D-01-1-01', status: 'DONE', by: 'lan.pln' },
    { code: 'TR-2701-01', type: 'BIN_MOVE', owner: 'OWN', lpn: 'LPN-00000105', sku: 'RICE-5K', lot: 'G2612C', qtyBase: 4, fromLoc: 'A-01-2-01', toLoc: 'A-01-3-01', status: 'OPEN', by: 'lan.pln' },
    { code: 'TR-2701-02', type: 'BIN_MOVE', owner: 'OWN', lpn: 'LPN-00000102', sku: 'MILK-1L', lot: 'L2612B', qtyBase: 120, fromLoc: 'A-01-1-03', toLoc: 'A-01-3-02', status: 'IN_PROGRESS', by: 'lan.pln' },
    { code: 'TR-2701-03', type: 'INTER_WH', owner: 'OWN', lpn: 'LPN-00000104', sku: 'RICE-5K', lot: 'G2612C', qtyBase: 100, fromWh: 'HCM1', toWh: 'HN1', status: 'PENDING_APPROVAL', by: 'lan.pln' },
    { code: 'TR-2701-04', type: 'INTER_WH', owner: 'OWN', lpn: 'LPN-00000093', sku: 'RICE-5K', lot: 'G2611E', qtyBase: 100, fromWh: 'HCM1', toWh: 'HN1', status: 'IN_TRANSIT', by: 'lan.pln', approvedBy: 'tri.mgr' },
    { code: 'TR-2701-05', type: 'INTER_WH', owner: 'OWN', lpn: 'LPN-00000104', sku: 'RICE-5K', lot: 'G2612C', qtyBase: 40, fromWh: 'HCM1', toWh: 'HN1', status: 'PENDING_APPROVAL', by: 'tri.mgr' },
    { code: 'TR-2701-06', type: 'REPLENISH', owner: 'NCC-002', lpn: 'LPN-00000075', sku: 'SCAN-X2', lot: null, serials: ['X2-000913', 'X2-000914'], qtyBase: 2, fromLoc: 'A-01-2-04', toLoc: 'B-01-1-01', status: 'OPEN', by: 'lan.pln' }
  ],
  returns: [
    { code: 'RT-2701-01', type: 'CUSTOMER_RETURN', owner: 'OWN', refOrder: 'SO-2701-0108', sku: 'MILK-1L', lot: 'L2612A', expiry: '2027-06-30', qtyBase: 24, status: 'PENDING_QC', qcStatus: 'PENDING', goodBase: 0, damagedBase: 0, reason: 'Thùng ngoài rách khi giao', createdBy: 'lan.pln', receivedOn: '2027-01-12', inspectDueOn: '2027-01-15' },
    { code: 'RT-2701-02', type: 'SUPPLIER_RETURN', owner: 'OWN', supplier: 'NCC-001', refDoc: 'DSC-0013', sku: 'MILK-1L', lot: 'L2612A', expiry: '2027-06-30', qtyBase: 6, status: 'SHIPPED_BACK', qcStatus: 'DONE', goodBase: 0, damagedBase: 6, reason: 'Trả lỗi ẩn sau nhập', createdBy: 'lan.pln', classifiedBy: 'ha.qc' },
    { code: 'RT-2701-03', type: 'OWNER_RETURN', owner: 'NCC-002', refOrder: 'SO-2612-0088', sku: 'SCAN-X2', serials: ['X2-000801'], qtyBase: 1, status: 'CLASSIFIED', qcStatus: 'DONE', goodBase: 0, damagedBase: 1, reason: 'Khách báo lỗi màn hình', createdBy: 'lan.pln', classifiedBy: 'ha.qc' },
    { code: 'RT-2701-04', type: 'CUSTOMER_RETURN', owner: 'OWN', refOrder: 'SO-2701-0108', sku: 'MILK-1L', lot: 'L2612A', expiry: '2027-06-30', qtyBase: 12, status: 'CLASSIFIED', qcStatus: 'DONE', goodBase: 12, damagedBase: 0, reason: 'Khách đổi nhu cầu', createdBy: 'lan.pln', classifiedBy: 'ha.qc' },
    { code: 'RT-2701-05', type: 'SUPPLIER_RETURN', owner: 'OWN', supplier: 'NCC-001', refDoc: 'DSC-0012', sku: 'MILK-1L', lot: 'L2612A', expiry: '2027-06-30', qtyBase: 12, status: 'CLASSIFIED', qcStatus: 'DONE', goodBase: 0, damagedBase: 12, reason: 'Trả lỗi ẩn sau nhập', createdBy: 'lan.pln', classifiedBy: 'ha.qc' },
    { code: 'RT-2701-06', type: 'OWNER_RETURN', owner: 'NCC-004', refOrder: 'SO-2612-0133', sku: 'DET-3K8', lot: 'D2612A', qtyBase: 1, status: 'CLASSIFIED', qcStatus: 'DONE', goodBase: 1, damagedBase: 0, reason: 'Chủ hàng yêu cầu kiểm lại', createdBy: 'tri.mgr', classifiedBy: 'hai.rcv' },
    { code: 'RT-2701-07', type: 'OWNER_RETURN', owner: 'NCC-004', refOrder: 'SO-2612-0133', sku: 'DET-3K8', lot: 'D2612A', qtyBase: 1, status: 'PENDING_QC', qcStatus: 'PENDING', goodBase: 0, damagedBase: 0, reason: 'Chờ xác nhận kiểm tra', createdBy: 'lan.pln' }
  ],
  excelLogs: [
    { code: 'IMP-2701-01', dir: 'IMPORT', tpl: 'PO_IMPORT', hasPrice: true, file: 'PO-thang-01.xlsx', rows: 3, okRows: 3, postedRows: 3, errRows: 0, status: 'DONE', by: 'lan.pln', on: '2027-01-12', storageKey: 'imports/2027/IMP-2701-01.xlsx', sha256: 'a'.repeat(64) },
    { code: 'IMP-2701-02', dir: 'IMPORT', tpl: 'SKU_IMPORT', file: 'SKU-moi-2027.xlsx', rows: 5, okRows: 0, validRows: 4, postedRows: 0, errRows: 1, status: 'FAILED', by: 'quan.adm', on: '2027-01-11', error: 'Dòng 4: hệ số quy đổi thùng phải là số nguyên dương', storageKey: 'imports/2027/IMP-2701-02.xlsx', sha256: 'b'.repeat(64) },
    { code: 'EXP-2701-01', dir: 'EXPORT', tpl: 'BILL_EXPORT', documentId: 'BP-2612-004', file: 'BP-2612-004.xlsx', rows: 3, okRows: 3, postedRows: 3, errRows: 0, status: 'DONE', by: 'mai.acc', on: '2027-01-12', storageKey: 'exports/2027/BP-2612-004.xlsx', sha256: 'c'.repeat(64) },
    { code: 'EXP-2701-02', dir: 'EXPORT', tpl: 'GRN_EXPORT', documentId: 'ASN-270112-001', sourceStatus: 'CLOSED', file: 'NK-270112-001.xlsx', rows: 3, okRows: 3, postedRows: 3, errRows: 0, status: 'DONE', by: 'mai.acc', on: '2027-01-12', storageKey: 'exports/2027/NK-270112-001.xlsx', sha256: 'd'.repeat(64) }
  ],
  portalAccounts: [
    { userId: 'portal.minhphat', owner: 'NCC-001', status: 'ACTIVE' }, { userId: 'portal.dongson', owner: 'NCC-002', status: 'ACTIVE' },
    { userId: 'portal.tanhoa', owner: 'NCC-004', status: 'ACTIVE' }, { userId: 'portal.binhan', owner: 'NCC-005', status: 'ACTIVE' },
    { userId: 'portal.ankhe', owner: 'NCC-003', status: 'ACTIVE' }
  ],
  portalRequests: [
    { code: 'PR-2701-01', owner: 'NCC-001', type: 'OUTBOUND', status: 'PENDING_REVIEW', createdBy: 'portal.minhphat', createdOn: '2027-01-12', lines: [{ sku: 'RICE-5K', qtyBase: 20 }] },
    { code: 'PR-2701-02', owner: 'NCC-005', type: 'OUTBOUND', status: 'PENDING_REVIEW', createdBy: 'portal.binhan', createdOn: '2027-01-12', contract: 'HD-2025-040', contractExpired: true, lines: [{ sku: 'DET-3K8', qtyBase: 360 }] }
  ],
  portalConsents: [
    { code: 'PC-2701-01', owner: 'NCC-001', refDoc: 'ASN-270111-007', type: 'OVER_RECEIPT', sku: 'RICE-5K', qtyBase: 4, status: 'WAITING', dueOn: '2027-01-14', note: 'Xe giao dư 4 bao gạo so với yêu cầu gửi hàng' },
    { code: 'PC-2701-02', owner: 'NCC-001', refDoc: 'KK-2701-02', type: 'CC_ADJUST', sku: 'RICE-5K', qtyBase: -4, status: 'APPROVED', dueOn: '2027-01-14', note: 'Kho làm hỏng 4 bao khi bốc xếp', compensation: 418000 },
    { code: 'PC-2701-03', owner: 'NCC-002', refDoc: 'ASN-270110-003', type: 'OVER_RECEIPT', sku: 'SCAN-X2', qtyBase: 1, status: 'WAITING', dueOn: '2027-01-15', note: 'Xe giao dư 1 máy quét. Hợp đồng cần văn bản ký' },
    { code: 'PC-2701-04', owner: 'NCC-001', refDoc: 'ASN-270111-007', type: 'SHORT_DATED', sku: 'RICE-5K', qtyBase: 100, status: 'WAITING', dueOn: '2027-01-14', note: 'Gạo còn 170 ngày, hợp đồng cần ít nhất 180 ngày' },
    { code: 'PC-2701-05', owner: 'NCC-004', refDoc: 'ASN-261207-001', type: 'OVER_RECEIPT', sku: 'DET-3K8', qtyBase: 4, status: 'APPROVED', dueOn: '2026-12-10', note: 'Đã đồng ý qua email. Hợp đồng chỉ cho xem trên cổng' }
  ]
};
