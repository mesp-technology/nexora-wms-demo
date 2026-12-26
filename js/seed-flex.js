// Dữ liệu cho phần linh hoạt theo đối tác: mẫu hình thái, các bước làm việc, thành phần ghép phí, phiếu ngoại lệ và ngày nghỉ lễ.
// Tất cả là dữ liệu kho tự thêm, sửa được; không có loại đối tác nào viết cứng trong quy tắc.
Object.assign(SEED, {
  // Ngày nghỉ lễ kho áp dụng khi đếm ngày làm việc. Mỗi năm kho nhập theo lịch nghỉ công bố; các ngày dưới đây là dữ liệu mẫu.
  holidays: [
    { from: '2027-01-01', to: '2027-01-01', name: 'Tết Dương lịch' }, { from: '2027-02-05', to: '2027-02-11', name: 'Tết Nguyên đán' },
    { from: '2027-04-16', to: '2027-04-16', name: 'Giỗ Tổ Hùng Vương' }, { from: '2027-04-30', to: '2027-05-01', name: 'Ngày 30/4 và 1/5' }, { from: '2027-09-02', to: '2027-09-03', name: 'Quốc khánh' }
  ],
  // Các bước của một lượt hàng. locked: bắt buộc với mọi đối tác. def: mức dùng khi hợp đồng không ghi. kind: bước này có ở loại hợp đồng nào.
  flowSteps: [
    { key: 'BOOK', name: 'Hẹn giờ và cửa nhận', screen: 'IN-03', kind: 'BOTH', def: 'REQUIRED', off: 'Xe đến lúc nào nhận lúc đó' },
    { key: 'JOINT', name: 'Đồng kiểm và ký nhận với người giao', screen: 'IN-11', kind: 'BOTH', def: 'REQUIRED', locked: true },
    { key: 'QC', name: 'Kiểm chất lượng', screen: 'IN-06', kind: 'BOTH', def: 'ON_DEMAND', need: 'Chỉ kiểm mã hàng có cờ bắt buộc kiểm', off: 'Bỏ qua, chủ hàng tự chịu chất lượng' },
    { key: 'PUTAWAY', name: 'Cất lên kệ', screen: 'IN-08', kind: 'BOTH', def: 'REQUIRED', need: 'Đã có đơn chờ thì chuyển thẳng, chưa có thì cất', off: 'Chuyển thẳng sang xe giao' },
    { key: 'COUNT', name: 'Kiểm kê riêng cho chủ hàng', screen: 'CC-01', kind: 'STORE', def: 'ON_DEMAND', off: 'Chỉ kiểm chung theo dãy' },
    { key: 'SERVICE', name: 'Làm thêm: dán nhãn, đóng lại, bốc xếp', screen: 'BI-02', kind: 'STORE', def: 'ON_DEMAND', off: 'Kho không nhận làm thêm' },
    { key: 'PICK', name: 'Lấy lẻ từng thùng, từng món', screen: 'OU-03', kind: 'STORE', def: 'ON_DEMAND', off: 'Chỉ xuất nguyên pallet' },
    { key: 'PACK', name: 'Đóng gói và đếm lại', screen: 'OU-04', kind: 'STORE', def: 'REQUIRED', off: 'Lấy đủ hàng là giao được' },
    { key: 'HANDOVER', name: 'Ký bàn giao khi xuất', screen: 'OU-05', kind: 'STORE', def: 'REQUIRED', locked: true },
    { key: 'RETURN', name: 'Nhận hàng trả', screen: 'RT-01', kind: 'STORE', def: 'ON_DEMAND', off: 'Kho không nhận hàng trả' }
  ],
  // Việc phát sinh có thể thu phí. units: cách đếm dùng được. sets: mục cài đặt đi kèm. code: mã phí cố định nếu có.
  // steps: khoản phí này trả cho bước nào, để biết bỏ bước thì phí còn việc không. itemSteps: chỉ khi đếm theo món.
  feeEventDefs: [
    { key: 'RECEIVE', name: 'Nhận một chuyến hàng', units: ['PALLET', 'TRIP', 'DOC', 'KG'] },
    { key: 'QC', name: 'Kiểm chất lượng', units: ['PALLET', 'DOC', 'HOUR'], steps: ['QC'] },
    { key: 'CROSS_DOCK', name: 'Chuyển thẳng sang xe giao', units: ['PALLET', 'TRIP'], steps: ['PUTAWAY'] },
    { key: 'SHIP', name: 'Giao đơn xuất', units: ['ORDER', 'ITEM', 'PALLET', 'TRIP', 'KG'], itemSteps: ['PICK', 'PACK'] },
    { key: 'CANCEL', name: 'Hủy đơn sau khi đã lấy hàng', units: ['ORDER'], sets: { ouCancelFeeMode: 'AFTER_PICK' }, code: 'ORDER_CANCEL' },
    { key: 'RETURN_RECEIVE', name: 'Nhận hàng trả', units: ['DOC', 'ITEM'], sets: { rtFeeMode: 'ON_RECEIVE' }, code: 'RETURN_IN', steps: ['RETURN'] },
    { key: 'RETURN_CLASSIFY', name: 'Phân loại xong hàng trả', units: ['DOC', 'ITEM'], sets: { rtFeeMode: 'ON_CLASSIFY' }, code: 'RETURN_IN', steps: ['RETURN'] },
    { key: 'RETURN_RESTOCK', name: 'Nhập lại hàng trả', units: ['DOC', 'ITEM'], sets: { rtFeeMode: 'ON_RESTOCK' }, code: 'RETURN_IN', steps: ['RETURN'] },
    { key: 'SERVICE', name: 'Làm thêm theo yêu cầu', units: ['ITEM', 'PALLET', 'HOUR', 'DOC'], steps: ['SERVICE'] },
    { key: 'COUNT', name: 'Kiểm kê riêng cho chủ hàng', units: ['DOC', 'PALLET', 'HOUR'], steps: ['COUNT'] }
  ],
  // Đơn vị đếm: [đơn giá tính cho, đơn vị khối lượng]
  feeUnitDefs: { PALLET: ['mỗi pallet', 'pallet'], TRIP: ['mỗi chuyến', 'chuyến'], DOC: ['mỗi phiếu', 'phiếu'], KG: ['mỗi kg', 'kg'], ORDER: ['mỗi đơn', 'đơn'], ITEM: ['mỗi món', 'món'], HOUR: ['mỗi giờ công', 'giờ'] },
  // Điều kiện thu: n là số người dùng nhập
  feeWhenDefs: { ALWAYS: 'Luôn tính', ABOVE: 'Chỉ tính phần vượt quá', AFTER_HOUR: 'Chỉ tính khi làm từ giờ này trở đi', OFF_DAY: 'Chỉ tính ngày nghỉ và ngày lễ' },
  // Mẫu hình thái đối tác. Dùng mẫu là chép sang bản nháp, nên sửa mẫu về sau không động tới hợp đồng đã có. old: các bản trước, để so hợp đồng với đúng bản nó được chép.
  partnerTypes: [
    { code: 'PALLET', name: 'Gửi hàng theo pallet', kind: 'STORE', version: 2, from: '2027-01-05', job: 'Nhận, giữ và xuất. Trả tiền theo số pallet nằm kho mỗi ngày.', fees: { PALLET_DAY: 6500, PALLET_IN: 40000, PALLET_OUT: 40000 }, otherFees: [], policy: {}, steps: {},
      old: [{ version: 1, from: '2026-01-01', fees: { PALLET_DAY: 6000, PALLET_IN: 40000, PALLET_OUT: 40000 }, otherFees: [], policy: {}, steps: {} }] },
    { code: 'AREA', name: 'Thuê diện tích', kind: 'STORE', version: 1, from: '2026-01-01', job: 'Giữ một khu riêng, chỉ làm thêm khi được yêu cầu. Trả tiền theo m² mỗi tháng.', fees: { M2_MONTH: 120000 },
      otherFees: [{ code: 'LABOR', name: 'Công bốc xếp theo yêu cầu', event: 'SERVICE', per: 'HOUR', unit: 'mỗi giờ công', qtyUnit: 'giờ', rate: 90000 }], policy: { storageZoneMode: 'DEDICATED', missingFeeMode: 'NO_CHARGE' }, steps: { BOOK: 'ON_DEMAND', QC: 'OFF', PACK: 'OFF', RETURN: 'OFF' } },
    { code: 'ALL_IN', name: 'Trọn gói', kind: 'STORE', version: 1, from: '2026-01-01', job: 'Kho làm hết mọi việc, từ kiểm hàng tới nhận hàng trả. Một giá mỗi tháng.', fees: { MONTH_FLAT: 15000000 }, otherFees: [], policy: { flatFeeCovers: 'INCLUDED' }, steps: { QC: 'REQUIRED', COUNT: 'REQUIRED', SERVICE: 'REQUIRED', PICK: 'REQUIRED', RETURN: 'REQUIRED' } },
    { code: 'RETAIL', name: 'Giao hàng lẻ hộ', kind: 'STORE', version: 1, from: '2026-01-01', job: 'Nhặt từng món, đóng gói, giao đơn lẻ và nhận hàng trả. Trả tiền theo đơn và theo món.', fees: { PALLET_DAY: 6500 },
      otherFees: [{ code: 'ORDER_OUT', name: 'Xử lý một đơn', event: 'SHIP', per: 'ORDER', unit: 'mỗi đơn', qtyUnit: 'đơn', rate: 9000 }, { code: 'ITEM_OUT', name: 'Nhặt và gói từng món', event: 'SHIP', per: 'ITEM', unit: 'mỗi món', qtyUnit: 'món', rate: 1200 }, { code: 'RETURN_IN', name: 'Nhận và phân loại hàng trả', event: 'RETURN_CLASSIFY', per: 'DOC', unit: 'mỗi phiếu', qtyUnit: 'phiếu', rate: 15000 }],
      policy: { missingFeeMode: 'NO_CHARGE', rtFeeMode: 'ON_CLASSIFY', rtInspectDays: 1 }, steps: { PICK: 'REQUIRED', RETURN: 'REQUIRED' } },
    { code: 'XDOCK', name: 'Trung chuyển', kind: 'STORE', version: 1, from: '2026-01-01', job: 'Nhận từ xe này, giao ngay sang xe khác, ít khi lên kệ. Trả tiền theo pallet hoặc theo chuyến.', fees: { PALLET_DAY: 8000 },
      otherFees: [{ code: 'XD_PALLET', name: 'Chuyển thẳng một pallet', event: 'CROSS_DOCK', per: 'PALLET', unit: 'mỗi pallet', qtyUnit: 'pallet', rate: 55000 }, { code: 'XD_NIGHT', name: 'Phụ phí xe đến từ 18 giờ', event: 'CROSS_DOCK', per: 'TRIP', unit: 'mỗi chuyến', qtyUnit: 'chuyến', rate: 150000, when: { type: 'AFTER_HOUR', n: 18 } }],
      policy: { missingFeeMode: 'NO_CHARGE', crossDockHours: 24 }, steps: { PUTAWAY: 'OFF', COUNT: 'OFF', PICK: 'OFF', PACK: 'OFF', RETURN: 'OFF' } },
    { code: 'SELL', name: 'Bán hàng cho công ty', kind: 'BUY', version: 1, from: '2026-01-01', job: 'Công ty mua hàng, nhận theo đơn mua. Không thu phí kho.', fees: {}, otherFees: [], policy: { overTolerancePct: 2 }, steps: {} }
  ],
  // Phiếu ngoại lệ: cho phép đúng một việc, đúng số lượng, tới hết ngày until. used: các lần đã dùng. max của LATE là số phút trễ được chấp nhận.
  exceptions: [
    { code: 'EX-2701-01', kind: 'DEBT', owner: 'NCC-003', doc: 'YCX-2701-03', sku: 'DET-3K8', max: 50, from: '2027-01-12', until: '2027-01-12', reason: 'Đại lý của An Khê hết hàng, An Khê hẹn chuyển tiền chiều nay', status: 'APPROVED', by: 'lan.pln', on: '2027-01-12', approvals: [{ key: 'exception.approve', by: 'tri.mgr', at: '08:40' }, { key: 'exception.debt', by: 'thu.acc', at: '08:52' }], used: [] },
    { code: 'EX-2701-02', kind: 'DEBT', owner: 'NCC-003', doc: 'YCX-2701-04', sku: 'DET-3K8', max: 20, from: '2027-01-12', until: '2027-01-13', reason: 'Hàng mẫu cho hội chợ ngày 13/01', status: 'WAITING', by: 'lan.pln', on: '2027-01-12', approvals: [{ key: 'exception.approve', by: 'tri.mgr', at: '09:05' }], used: [] },
    { code: 'EX-2701-03', kind: 'LATE', owner: 'OWN', doc: 'ASN-270112-004', max: 60, from: '2027-01-12', until: '2027-01-12', reason: 'Tài xế báo kẹt xe do tai nạn, cửa D03 còn trống tới 16 giờ', status: 'WAITING', by: 'lan.pln', on: '2027-01-12', approvals: [], used: [] },
    { code: 'EX-2701-04', kind: 'OVER', owner: 'OWN', doc: 'ASN-270112-001', sku: 'RICE-5K', max: 10, from: '2027-01-12', until: '2027-01-12', reason: 'Nhà cung cấp giao bù 10 bao thiếu của đợt trước, Mua hàng đã xác nhận', status: 'APPROVED', by: 'lan.pln', on: '2027-01-12', approvals: [{ key: 'exception.approve', by: 'tri.mgr', at: '07:50' }], used: [] },
    { code: 'EX-2701-06', kind: 'LATE', owner: 'NCC-003', doc: 'ASN-270112-003', max: 45, from: '2027-01-12', until: '2027-01-12', reason: 'Xe An Khê hỏng lốp trên đường, đã gọi báo trước', status: 'APPROVED', by: 'lan.pln', on: '2027-01-12', approvals: [{ key: 'exception.approve', by: 'tri.mgr', at: '10:20' }], used: [] },
    { code: 'EX-2701-05', kind: 'DEBT', owner: 'NCC-003', doc: 'YCX-2701-01', sku: 'DET-3K8', max: 180, from: '2027-01-08', until: '2027-01-08', reason: 'Khách của An Khê đã đặt lịch xe', status: 'APPROVED', by: 'lan.pln', on: '2027-01-08', approvals: [{ key: 'exception.approve', by: 'tri.mgr', at: '09:10' }, { key: 'exception.debt', by: 'thu.acc', at: '09:30' }], used: [{ order: 'SO-2701-0097', qty: 180, on: '2027-01-08' }] }
  ]
});
