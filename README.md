# NexoraWMS — Catalog nghiệp vụ

Catalog tĩnh cho 14 module WMS, gồm giao diện mẫu, quy tắc nghiệp vụ, nhu cầu người dùng, ca kiểm, API và mô hình dữ liệu. Dữ liệu và tên người trong catalog đều là mẫu.

## Mở và kiểm tra

- Mở `index.html` để đọc bản web tương tác. Dùng `⌘K`/`Ctrl+K` để tìm nghiệp vụ, ô trên mục lục để lọc, và nút **Xem lớn** khi màn hình mẫu bị nhỏ trên thiết bị.
- Mở `guide/demo-guide.html` để đọc hướng dẫn sử dụng demo và nghiệp vụ theo bộ phận.
- `node tools/guide-pdf.cjs`: xuất `NexoraWMS-huong-dan-demo.pdf` từ hướng dẫn đó.
- `node tools/check.cjs`: chạy toàn bộ ca kiểm, soát liên kết/dữ liệu chéo (gồm hàng kỵ nhau) và chạy hết hai trang Chạy thử một vòng và Thử một đối tác mới, so tiền phí với số tính tay.
- `node tools/render.cjs`: mở thử mọi trang, màn hình và trạng thái bằng Chrome headless để phát hiện lỗi hiển thị.
- `node tools/pdf.cjs`: xuất `NexoraWMS-catalog.pdf`; lệnh thất bại nếu có trang tràn hoặc bị co dưới 0,6.

Cần Chrome/Chromium. Nếu công cụ không tự tìm thấy, đặt biến `CHROME` tới file thực thi.

## Kiểm thử với người dùng

Mục **Kiểm thử → Theo bộ phận & góp ý** gồm 31 kịch bản kiểm thử chấp nhận của người dùng (UAT), phân cho bảy bộ phận nội bộ và chủ hàng bên ngoài. Mỗi kịch bản ghi rõ người thực hiện, màn hình, ca kiểm gốc, kết quả mong đợi và bằng chứng cần lưu.

Đây là **kế hoạch UAT, chưa phải kết quả nghiệm thu thật**. Catalog không gửi góp ý lên máy chủ; dùng nút **Chép mẫu góp ý** để đưa vào công cụ quản lý lỗi chung của nhóm.

## Triển khai

- Bản web: `https://demo-wms.mespdevlab.tech` qua Coolify project **Nexora F&B Demo**, application `demo-wms`.
- Mã triển khai: `https://github.com/mesp-technology/nexora-wms-demo` (dữ liệu mẫu công khai).
- Docker/Nginx phục vụ thư mục tĩnh; Cloudflare wildcard tunnel đưa domain về server Coolify.

## Cấu trúc

- `js/seed.js`: dữ liệu nền, cài đặt, quyền, bộ phận và chứng từ mẫu.
- `js/rules-*.js`: hàm quy tắc thuần dùng cho các ca kiểm.
- `js/data-*.js`: quy tắc trình bày, màn hình, nhu cầu người dùng, ca kiểm, API và bảng dữ liệu.
- `js/mock-*.js`: giao diện mẫu theo trạng thái.
- `js/rules-run.js`, `js/view-run.js`: trang Chạy thử một vòng, từ gửi hàng tới tính phí, gọi lại các hàm trong `rules-*.js`.
- `js/seed-flex.js`, `js/rules-flex.js`, `js/data-flex.js`, `js/mock-flex.js`: mẫu hình thái đối tác, bước theo hợp đồng, phí ghép và phiếu ngoại lệ một lần.
- `js/rules-trial.js`, `js/view-partner.js`: trang Thử một đối tác mới.
- `js/rules-trip.js`, `js/data-trip.js`, `js/mock-trip.js`: chốt một chuyến giao nhiều đơn (OU-06).
- `js/rules-leftover.js`, `js/data-leftover.js`, `js/mock-leftover.js`: hàng còn lại sau hợp đồng (CT-09).
- `brand/logo/`: logo nhà kho mái răng cưa, favicon và biểu tượng cho thiết bị; `brand/brand-identity.html` là hướng dẫn sử dụng.
- `js/data-uat.js`: phân công UAT và quy ước ghi góp ý/báo lỗi.
- `js/views.js`: khối nội dung dùng chung cho web/PDF.

Thư mục `plans/` chỉ lưu nhật ký và đánh giá nội bộ trên máy, **không đưa vào gói triển khai hoặc web công khai**.
