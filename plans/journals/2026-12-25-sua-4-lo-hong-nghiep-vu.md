# Sửa bốn lỗ hổng nghiệp vụ trong demo NexoraWMS

Ngày: 25/12/2026

## Phạm vi

1. **Đối soát phí:** `settleDispute` chạy lại bảng bằng `qtyOverrides`, nên phí trọn gói/diện tích chia đúng số ngày và phí tối thiểu tự tính lại. `billAmount` đọc `settlements` để chốt kỳ, Excel và cổng dùng cùng số sau thống nhất.
2. **Hàng kỵ nhau:** SKU có `group`; cặp FOOD–CHEMICAL không nằm chung pallet hoặc ô sát nhau. Nước giặt An Khê dời từ A-01-1-02 sang D-01-1-01. Quy tắc áp cho nhận, cất, gộp và chuyển ô.
3. **Hủy đơn xuất:** thêm `cancelOutbound`, quyền `order.cancel`, trạng thái CANCELLED, nhả phân bổ và quét hàng đã lấy về kệ bằng MOVE. Đơn đã giao xe phải qua Hàng trả. Phí ORDER_CANCEL do hợp đồng quyết định. Trang Chạy thử một vòng có nút hủy ở bước lấy/giao.
4. **Cổng khi hết hợp đồng:** OUTBOUND dùng hợp đồng cuối và vẫn chờ kho xem; INBOUND vẫn chặn. Bình An có yêu cầu xuất 360 can mẫu.

## Quy tắc phụ

- Phí nhận và phân loại hàng trả `RETURN_IN` do hợp đồng quyết định; Tân Hòa mẫu 30.000 đ/phiếu.
- Giữ hàng khi nợ quá hạn `overdueDebtMode` dùng bản đồng bộ kế toán có `amount`, `paidAmount`, `dueOn`; không suy nợ từ ngày chốt. An Khê mẫu còn nợ 2.500.000 đ. Đã trả đủ thì không chặn.
- Vòng chạy thử giả định các khoản phí đã thanh toán để có thể đi hết quy trình với mọi hợp đồng mẫu.

## Kiểm chứng

- `node tools/check.cjs`: 685/685 ca đạt; 59 màn hình; 169 quy tắc; 103 story.
- Trang Chạy thử: 8 vòng tới chốt kỳ, gồm hủy sau khi lấy hàng; 21 tình huống chặn đúng.
- `node tools/render.cjs`: 24 trang, 59 màn hình, 282 lượt render; không lỗi runtime/nội dung rỗng/chữ hỏng.
- Kiểm tra chéo toàn bộ tồn hiện tại không có nhóm kỵ nhau trên cùng LPN hoặc ô sát nhau.

## Ví dụ số tiền đã khóa bằng ca kiểm

- Tân Hòa 30/31 ngày: 15.000.000 → 14.516.129 đ.
- An Khê bớt một ngày thuê 80 m²: 9.360.000 → 9.050.323 đ.
- Bình An giảm một pallet nhập: phí thực còn 62.000 đ, dòng bù 438.000 đ, tổng vẫn 500.000 đ.
- Đông Sơn thống nhất 180 nhãn: chốt và Excel đều 5.896.000 đ.
