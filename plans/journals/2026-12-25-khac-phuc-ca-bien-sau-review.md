# Khắc phục các lỗi ca biên sau review khách hàng

Ngày: 25/12/2026

## Phạm vi

### Đối soát theo đúng dòng phí

- Mỗi dòng do `buildBill` tạo có `id` gồm loại phí, hợp đồng, đơn giá và căn cứ.
- `recordAnswer`, `settleDispute`, `closeBill` và số `settlements` dùng `bill_line_id`/ID dòng, không còn dùng mỗi mã loại phí.
- `settleDispute` chỉ chấp nhận dòng trùng `bill.dispute.lineId`; dòng không bị tranh chấp trả `DISPUTE_LINE_INVALID`.
- Vẫn chạy lại toàn bảng để chia ngày và tính lại MIN_TOPUP.
- Ca mới: TC-6418 hai đơn giá độc lập, TC-6419 chặn dòng không tranh chấp.

### Hủy đơn có kiểm soát

- `cancelOutbound` cộng phân bổ theo dòng tồn trước khi nhả, chặn nhả vượt khi có dòng trùng.
- Hàng đã lấy cần `restockScans` gồm LPN, ô, serial, nhân viên và lúc quét; sai ô/serial hoặc ô đang kiểm kê đều bị chặn.
- Thêm SO-2701-0124 và LPN-00000112 tại B-01-1-02 cho ca hủy hợp lệ, tách khỏi ô đang kiểm kê của SO-2701-0123.
- Trang Chạy thử có bước `cancelStart`: nhân viên dùng phải tick xác nhận từng lượt quét; không còn tự giả định đã quét.
- Mock OU-01 dùng trạng thái kết quả để không hiện cùng lúc Đang lấy và Đã hủy.
- Ca mới: TC-4117 khóa kiểm kê, TC-4118 phân bổ trùng, TC-4122 sai ô.

### Nợ, hợp đồng và cổng

- `debtHold` áp cho tạo tay, nạp Excel, phân bổ, lấy hàng, cổng và bàn giao.
- Đối tác không có hợp đồng STORE lịch sử bị chặn ở tạo và bàn giao; không còn bị coi là hợp đồng hết hạn.
- `portalRequest` kiểm array/dòng null, mã hàng thuộc hợp đồng và tồn của chủ hàng; VIEW_ONLY vẫn được xét trước.
- Ca mới: TC-4119 nợ qua Excel, TC-4120/4121 thiếu hợp đồng, TC-9920/9922 dữ liệu null, TC-9921 SKU ngoài hợp đồng.
- Sửa `V.kv` để dữ liệu null trong ca kiểm không làm hỏng trang.

## Bổ sung sau lượt rà độc lập

- `disputesOf` hỗ trợ cả `dispute` cũ và `disputes[]`; `recordAnswer` trả lại toàn bộ dòng để lưu.
- `closeBill` fail-closed khi thiếu/sai metadata; chỉ giữ lại các dòng chưa có settlement. Hỗ trợ chốt một phần khi có nhiều tranh chấp.
- Dòng MIN_TOPUP/ADJUST/COMP_OFFSET là dòng dẫn xuất, không nhận tranh chấp trực tiếp mà không có đường xử lý.
- Mỗi lần quét trả kệ chỉ dùng được một lần. Phân bổ tách serial phải có lượt quét khớp từng serial; tái sử dụng cùng serial bị chặn.
- Ca thêm: TC-6420–6425 cho dẫn xuất/nhiều tranh chấp/chốt kỳ; TC-4123/4124 cho trùng và tách serial.
- Chặn cả một serial lặp trên nhiều dòng quét (TC-4125) và kiểm nợ ở đóng gói OU-04 (TC-4126).
- Mock BI-04 truyền cùng `events` cho bảng và kết quả; trạng thái Hai đơn giá trong một kỳ cho thấy rõ hai dòng.

## Kiểm chứng

- `node tools/check.cjs`: 706/706 ca đạt; 59 màn hình; 169 quy tắc; 103 story.
- Trang Chạy thử: 8 vòng tới chốt kỳ; 22 chỗ phải chặn đúng.
- `node tools/render.cjs`: 24 trang, 59 màn hình, 283 lượt render; không lỗi runtime/nội dung rỗng/chữ hỏng.
- Kiểm bằng trình duyệt: hủy khi chưa tick quét bị RESTOCK_SCAN_REQUIRED; tick đủ thì hủy thành công, hàng vẫn ở kệ và kỳ chốt 284.000 đ.

## Rà văn bằng humanizer

- Đọc đủ 45 file gồm quy tắc, dữ liệu kiểm, giao diện, hướng dẫn và nhật ký.
- Chỉ `plans/journals/2026-12-25-hoan-thien-14-module-va-uat-nexorawms.md` cần chỉnh vài câu cho tự nhiên hơn; các file còn lại giữ nguyên vì văn đã phù hợp từng vai trò.
- Không thay mã, số liệu, nghiệp vụ, API, link hoặc cấu trúc HTML. Không thay những câu giọng khách hàng như “Khó làm bậy” chỉ để văn vẻ hơn.
- Sau khi rà: 706/706 ca đạt; 283 lượt render sạch; catalog 398 trang và hướng dẫn 21 trang được xuất lại.

## Lưu ý phạm vi

Đây là các sửa cho lỗi mới ở ca biên. Các hạng mục lớn đã có trong PDF feedback như báo cáo NXT theo kỳ, năng suất, đường đi lấy hàng nhiều SKU, tích hợp thật và bộ tài liệu triển khai vẫn là công việc riêng, không được đánh dấu là đã hoàn thành.
