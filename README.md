# NexoraWMS — Catalog nghiệp vụ

Catalog tĩnh cho 14 module WMS, gồm giao diện mẫu, quy tắc nghiệp vụ, nhu cầu người dùng, ca kiểm, API và mô hình dữ liệu. Dữ liệu và tên người trong catalog đều là mẫu.

## Mở và kiểm tra

- Mở `index.html` để đọc bản web tương tác.
- Mở `guide/demo-guide.html` để đọc hướng dẫn sử dụng demo và nghiệp vụ theo bộ phận.
- `node tools/guide-pdf.cjs`: xuất `NexoraWMS-huong-dan-demo.pdf` từ hướng dẫn đó.
- `node tools/check.cjs`: chạy toàn bộ ca kiểm, soát liên kết/dữ liệu chéo (gồm hàng kỵ nhau) và chạy hết trang Chạy thử một vòng, có cả nhánh hủy đơn trả kệ.
- `node tools/render.cjs`: mở thử mọi trang, màn hình và trạng thái bằng Chrome headless để phát hiện lỗi hiển thị.
- `node tools/pdf.cjs`: xuất `NexoraWMS-catalog.pdf`; lệnh thất bại nếu có trang tràn hoặc bị co dưới 0,6.

Cần Chrome/Chromium. Nếu công cụ không tự tìm thấy, đặt biến `CHROME` tới file thực thi.

## Kiểm thử với người dùng

Mục **Kiểm thử → Theo bộ phận & góp ý** gồm 26 kịch bản kiểm thử chấp nhận của người dùng (UAT), phân cho bảy bộ phận nội bộ và chủ hàng bên ngoài. Mỗi kịch bản ghi rõ người thực hiện, màn hình, ca kiểm gốc, kết quả mong đợi và bằng chứng cần lưu.

Đây là **kế hoạch UAT, chưa phải kết quả nghiệm thu thật**. Catalog không gửi góp ý lên máy chủ; dùng nút **Chép mẫu góp ý** để đưa vào công cụ quản lý lỗi chung của nhóm.

## Cấu trúc

- `js/seed.js`: dữ liệu nền, cài đặt, quyền, bộ phận và chứng từ mẫu.
- `js/rules-*.js`: hàm quy tắc thuần dùng cho các ca kiểm.
- `js/data-*.js`: quy tắc trình bày, màn hình, nhu cầu người dùng, ca kiểm, API và bảng dữ liệu.
- `js/mock-*.js`: giao diện mẫu theo trạng thái.
- `js/rules-run.js`, `js/view-run.js`: trang Chạy thử một vòng, từ gửi hàng tới tính phí, gọi lại các hàm trong `rules-*.js`.
- `js/data-uat.js`: phân công UAT và quy ước ghi góp ý/báo lỗi.
- `js/views.js`: khối nội dung dùng chung cho web/PDF.
