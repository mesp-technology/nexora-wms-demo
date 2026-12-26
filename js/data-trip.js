// Chuyến giao nhiều đơn (OU-06): bổ sung vào module Xuất kho và các danh sách dùng chung.
Object.assign(LABELS, {
  TRIP_HANDED: 'Đã chốt chuyến. Mọi đơn trên xe chuyển sang Đã xuất kho.', TRIP_NOT_FOUND: 'Không tìm thấy chuyến giao.', TRIP_ORDER_UNKNOWN: 'Đơn này không nằm trong chuyến.', TRIP_EMPTY: 'Không còn đơn nào trên xe nên không có gì để chốt.',
  TRIP_ORDER_BLOCKED: 'Có đơn chưa được phép xuất. Để đơn đó lại kho kèm lý do, các đơn khác vẫn đi.', TRIP_PACKAGE_MISSING: 'Còn kiện chưa quét lên xe.', TRIP_PACKAGE_WRONG: 'Có kiện không thuộc chuyến này. Đưa kiện đó xuống xe.',
  TRIP_OWN_SIGNATURE: 'Hợp đồng của chủ hàng yêu cầu ký riêng từng đơn. Cần ký thêm biên bản cho đơn này.'
});
Object.assign(RULES_IN, {
  OU18: { t: 'Một chuyến ký một lần, kèm bảng kê từng đơn', d: 'Xe chở 200 đơn thì kho và tài xế ký một biên bản chuyến, không ký 200 lần. Biên bản có bảng kê đơn, số kiện và nơi nhận. Mọi kiện phải được quét lên xe thì mới ký được. Chủ hàng nào muốn giấy tờ riêng thì hợp đồng ghi Ký riêng từng đơn ở CT-05, như Đông Sơn.' },
  OU19: { t: 'Đơn có vấn đề thì để lại, xe vẫn đi', d: 'Đơn đang bị giữ vì nợ, chưa đóng gói xong hoặc thiếu kiện thì đưa xuống xe và ghi lý do. Đơn đó giữ trạng thái Đã đóng gói để xếp chuyến sau, hoặc hủy ở OU-01. Khách không nhận hàng tại nơi giao thì hàng quay về theo phiếu Hàng trả.' },
  OU20: { t: 'Phí tính riêng cho từng chủ hàng trên xe', d: 'Mỗi chủ hàng có bảng kê và phí xuất của mình, không ai thấy đơn của người khác. Pallet dùng chung cho hai đơn của cùng một chủ hàng chỉ tính một lần. Phí theo đơn, theo món tính từng đơn; phí theo chuyến mỗi chủ hàng trả một lần.' }
});
const kienOf = (trip, skip = []) => SEED.trips.find(t => t.code === trip).orders.filter(o => !skip.includes(o.order)).flatMap(o => o.packages);
const tripOk = { trip: 'CX-2701-01', scanned: kienOf('CX-2701-01', ['SO-2701-0145']), left: [{ order: 'SO-2701-0145', reason: 'An Khê còn nợ quá hạn' }], ownSigned: ['SO-2701-0144'], vehiclePlate: '51C-771.09', driverName: 'Lê Minh', pickerSigned: true, driverSigned: true, role: 'PICKER' };
const tripRetail = { trip: 'CX-2701-02', scanned: kienOf('CX-2701-02'), vehiclePlate: '51D-204.77', driverName: 'Trần Văn Bình', pickerSigned: true, driverSigned: true, role: 'PICKER' };
TESTS.push(...[
  ['TC-4601', 'OU-06', 'Xe chở 200 đơn bán lẻ, 236 kiện: hai bên ký một lần', 'handoverTrip', tripRetail, { code: 'TRIP_HANDED', orders: 200, packages: 236, signatures: 1, byOwner: [{ owner: 'OWN', orders: 200, packages: 236, pallets: 4, doc: 'DELIVERY_NOTE', signed: 'TRIP' }] }, 'OU18', 'dongloat'],
  ['TC-4602', 'OU-06', 'Xe chở hàng của ba chủ, để lại đơn An Khê: tính phí riêng từng chủ', 'handoverTrip', tripOk, { code: 'TRIP_HANDED', orders: 4, packages: 5, signatures: 2, left: ['SO-2701-0145'] }, 'OU18 OU19 OU20', 'ok'],
  ['TC-4603', 'OU-06', 'Hai đơn Minh Phát đi chung một pallet: thu 40.000 đ, không thu 80.000 đ', 'tripFeeOf', { trip: 'CX-2701-01', owner: 'NCC-001' }, { code: 'OK', orders: 2, pallets: 1, amount: 40000 }, 'OU20', 'ok'],
  ['TC-4604', 'OU-06', 'Đơn An Khê đang bị giữ vì nợ vẫn nằm trên xe', 'handoverTrip', { ...tripOk, left: [], scanned: kienOf('CX-2701-01') }, { code: 'TRIP_ORDER_BLOCKED', blocked: [{ order: 'SO-2701-0145', code: 'OUTBOUND_DEBT_HOLD' }] }, 'OU19', 'conno'],
  ['TC-4605', 'OU-06', 'Đơn siêu thị An Phú mới quét được một trong hai kiện', 'handoverTrip', { ...tripOk, scanned: tripOk.scanned.filter(p => p !== 'KI-0141-2') }, { code: 'TRIP_PACKAGE_MISSING', missing: [{ order: 'SO-2701-0141', packages: ['KI-0141-2'] }] }, 'OU18', 'thieukien'],
  ['TC-4606', 'OU-06', 'Đơn An Khê đã để lại nhưng kiện vẫn được quét lên xe', 'handoverTrip', { ...tripOk, scanned: kienOf('CX-2701-01') }, { code: 'TRIP_PACKAGE_WRONG', packages: ['KI-0145-1'] }, 'OU18 OU19', 'thieukien'],
  ['TC-4607', 'OU-06', 'Đông Sơn đòi ký riêng nhưng chưa có biên bản của đơn đó', 'handoverTrip', { ...tripOk, ownSigned: [] }, { code: 'TRIP_OWN_SIGNATURE', orders: ['SO-2701-0144'] }, 'OU18', 'kyrieng'],
  ['TC-4608', 'OU-06', 'Để đơn lại kho mà không ghi lý do', 'handoverTrip', { ...tripOk, left: [{ order: 'SO-2701-0145', reason: '' }] }, { code: 'REASON_REQUIRED', order: 'SO-2701-0145' }, 'OU19', 'conno'],
  ['TC-4609', 'OU-06', 'Tài xế chưa ký biên bản chuyến', 'handoverTrip', { ...tripOk, driverSigned: false }, { code: 'SIGNATURE_MISSING' }, 'OU18 OU11', 'kyrieng'],
  ['TC-4610', 'OU-06', 'Để lại tất cả các đơn thì không có gì để chốt', 'handoverTrip', { ...tripOk, scanned: [], left: SEED.trips[0].orders.map(o => ({ order: o.order, reason: 'Xe hỏng' })) }, { code: 'TRIP_EMPTY' }, 'OU19', 'conno'],
  ['TC-4611', 'OU-06', 'Nhân viên nhận hàng không chốt được chuyến', 'handoverTrip', { ...tripOk, role: 'RECEIVER' }, { code: 'ROLE_NOT_ALLOWED' }, '52', 'ok'],
  ['TC-4612', 'OU-06', 'An Khê đã trả đủ nợ thì cả năm đơn cùng đi', 'handoverTrip', { ...tripOk, left: [], scanned: kienOf('CX-2701-01'), debts: [] }, { code: 'TRIP_HANDED', orders: 5, packages: 6, left: [] }, 'OU19', 'ok']
].map(asTest));
SCREENS.push(
  { id: 'OU-06', name: 'Chuyến giao nhiều đơn', one: 'Xếp nhiều đơn lên một xe, quét kiện rồi ký một lần cho cả chuyến. Đơn nào có vấn đề thì để lại, xe vẫn đi.', dev: 'web', roles: ['PICKER', 'MANAGER', 'DEPUTY', 'ACCOUNTANT', 'CHIEF_ACC'], rules: ['OU18', 'OU19', 'OU20', 'OU11', '52'], printFirst: 'ok', printAlso: ['dongloat', 'conno'],
    states: [['ok', 'Xe chở nhiều chủ hàng'], ['dongloat', '200 đơn bán lẻ'], ['conno', 'Có đơn phải để lại'], ['thieukien', 'Còn thiếu kiện'], ['kyrieng', 'Chủ hàng đòi ký riêng']],
    stories: [
      { id: 'US-4601', as: 'Nhân viên xuất', want: 'ký một lần cho cả xe', so: 'xe 200 đơn không phải chờ ký từng tờ', p: 'Phải có', ac: [
        ['xe có 200 đơn bán lẻ, đã quét đủ 236 kiện', 'kho và tài xế ký', 'cả 200 đơn chuyển sang Đã xuất kho với một chữ ký mỗi bên', 'TC-4601'], ['một đơn mới quét được một trong hai kiện', 'bấm Chốt chuyến', 'bị chặn, nêu đúng kiện còn thiếu', 'TC-4605'], ['Đông Sơn yêu cầu ký riêng', 'bấm Chốt chuyến khi chưa có biên bản của đơn đó', 'bị chặn, nêu số đơn', 'TC-4607']] },
      { id: 'US-4602', as: 'Nhân viên xuất', want: 'để lại đơn có vấn đề mà không giữ cả xe', so: 'các khách khác vẫn nhận hàng đúng giờ', p: 'Phải có', ac: [
        ['đơn An Khê bị giữ vì nợ', 'bấm Chốt chuyến', 'hệ thống nêu đơn đó và lý do', 'TC-4604'], ['đưa đơn An Khê xuống và ghi lý do', 'bấm Chốt chuyến', 'bốn đơn còn lại đi, đơn An Khê vẫn Đã đóng gói', 'TC-4602'], ['chưa ghi lý do', 'bấm Để lại', 'bị chặn', 'TC-4608'], ['kiện của đơn để lại vẫn nằm trên xe', 'quét kiện', 'bị chặn', 'TC-4606']] },
      { id: 'US-4603', as: 'Kế toán', want: 'có phí xuất của từng chủ hàng sau mỗi chuyến', so: 'không ai trả tiền cho hàng của người khác', p: 'Phải có', ac: [['hai đơn Minh Phát xếp chung một pallet', 'chốt chuyến', 'phí xuất là 40.000 đ cho một pallet', 'TC-4603']] }],
    fields: [['trip_no', 'varchar(20)', 'x', 'Duy nhất'], ['vehicle_plate, driver_name', 'string', 'x', 'Có trước khi ký'], ['orders[]', 'string[]', 'x', 'Đơn Đã đóng gói; một đơn chỉ nằm trên một chuyến chưa chốt'], ['scanned_packages[]', 'string[]', 'x', 'Phải đủ mọi kiện của các đơn đi trên xe'], ['left_orders[]', 'json[]', '', 'Số đơn và lý do để lại'], ['own_signatures[]', 'json[]', 'theo hợp đồng', 'Biên bản riêng của từng đơn khi handoverDocMode là ORDER'], ['picker_sig, driver_sig', 'image', 'x', 'Ký một lần cho cả chuyến']],
    api: [['POST', '/api/v1/delivery-trips', { vehicle_plate: '51C-771.09', driver_name: 'Lê Minh', orders: ['SO-2701-0141', 'SO-2701-0142', 'SO-2701-0143', 'SO-2701-0144', 'SO-2701-0145'] }, { trip_no: 'CX-2701-01', status: 'LOADING', packages: 6 }, 'ROLE_NOT_ALLOWED ORDER_NOT_FOUND ORDER_NOT_PACKED'],
      ['POST', '/api/v1/delivery-trips/CX-2701-01/handover', { scanned_packages: ['KI-0141-1', 'KI-0141-2', '…'], left_orders: [{ order_no: 'SO-2701-0145', reason: 'An Khê còn nợ quá hạn' }], own_signatures: ['SO-2701-0144'], picker_signed: true, driver_signed: true }, { code: 'TRIP_HANDED', orders: 4, packages: 5, left: ['SO-2701-0145'] }, 'ROLE_NOT_ALLOWED TRIP_NOT_FOUND TRIP_ORDER_UNKNOWN TRIP_ORDER_BLOCKED TRIP_PACKAGE_MISSING TRIP_PACKAGE_WRONG TRIP_EMPTY TRIP_OWN_SIGNATURE TRANSPORT_INFO_REQUIRED SIGNATURE_MISSING REASON_REQUIRED RECORD_LOCKED']] }
);
TABLES.push(
  ['delivery_trip', 'Chuyến giao', [['trip_no', 'varchar(20)', 'PK'], ['vehicle_plate, driver_name', 'varchar', ''], ['status', 'enum', 'LOADING, SHIPPED, CANCELLED'], ['picker_sig_id, driver_sig_id', 'uuid', 'bắt buộc khi chốt'], ['shipped_at', 'timestamptz', 'có giá trị là đã khóa']]],
  ['delivery_trip_order', 'Đơn trên chuyến', [['trip_no, order_no', 'varchar', 'PK ghép'], ['result', 'enum', 'SHIPPED, LEFT'], ['left_reason', 'text', 'bắt buộc khi LEFT'], ['own_sig_id', 'uuid', 'khi hợp đồng yêu cầu ký riêng']]],
  ['outbound_package', 'Kiện hàng đã đóng', [['package_no', 'varchar(30)', 'PK, in trên tem kiện'], ['order_no', 'varchar(20)', 'FK outbound_order'], ['out_pallet_no', 'varchar(20)', 'pallet xuất; nhiều đơn cùng chủ hàng dùng chung được'], ['loaded_at, loaded_by', 'timestamptz, varchar', 'lúc quét lên xe']]]
);
