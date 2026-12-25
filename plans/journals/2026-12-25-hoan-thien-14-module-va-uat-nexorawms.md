---
title: Hoàn thiện 14 module và UAT NexoraWMS
date: 2026-12-25
summary: "Hoàn thiện catalog, sửa các chặn nghiệp vụ TR/RT/PT/IG và thêm phân công UAT theo bộ phận"
---

# Hoàn thiện 14 module và UAT NexoraWMS

## What happened
- Hoàn thiện 14/14 module, 58 màn hình; bổ sung 24 kịch bản UAT cho 7 bộ phận và chủ hàng ngoài.
- Review độc lập phát hiện các lỗi ở quy tắc mẫu: RT có thể tái nhập sai, TR thiếu kiểm nguồn/đích và duyệt, PT fail-open, IG dùng thiếu quyền chứng từ gốc.
- Đã viết lại state machine TR/RT, lấy owner từ portal_account, chặn bảng phí nháp, siết quyền file và bổ sung kiểm tra dữ liệu chéo.
- Thêm tools/render.cjs; tách CT-05 theo nhóm cài đặt cho bản in.
- Chỉnh văn cho người kỹ thuật và người nghiệp vụ: chuẩn hóa “giao diện mẫu”, “nhu cầu người dùng”, “ca kiểm”, “góp ý/báo lỗi”; giữ nguyên mã kỹ thuật và số liệu.
- Review văn cũng sửa các mâu thuẫn về ngưỡng đền theo sự cố, trách nhiệm sau đồng kiểm, quyền duyệt phụ lục, ngoại lệ hết hợp đồng và các bước UAT.
- Thêm hướng dẫn sử dụng demo 20 trang tại guide/demo-guide.html và NexoraWMS-huong-dan-demo.pdf, có ảnh thật từ demo, nghiệp vụ từng bộ phận và bài thực hành.
- Rà toàn bộ demo bằng humanizer theo 5 nhóm nội dung; sửa các câu có thể làm sai quyền, mốc ngày, cách tính, điều kiện đóng UAT và hướng dẫn thao tác. Giữ nguyên mã, số liệu, API và quyết định nghiệp vụ.

## Decision
- Giữ cấu trúc theo module: cài đặt thuộc một module, quyền Làm/Duyệt tách nhau, không làm sai tồn hoặc tiền để đổi lấy sự linh hoạt.
- RP-02 là snapshot tồn hiện tại và RP-03 là độ chính xác kiểm kê; không công bố phạm vi vượt dữ liệu nguồn.
- UAT trong catalog là kế hoạch, chưa phải kết quả nghiệm thu thật.

## Verification
- `node tools/check.cjs`: 608/608 ca đạt, 155 quy tắc, 98 story.
- `node tools/render.cjs`: 23 trang, 58 màn hình, 260 lượt render sạch.
- `node tools/pdf.cjs`: 366 trang, không tràn hoặc co dưới 0,60; không có trang gần trống.
- `node tools/guide-pdf.cjs`: 20 trang, không tràn hoặc thiếu ảnh; không có trang gần trống.
- Đã review độc lập quy tắc, dữ liệu và văn bản; mỗi phát hiện đều có probe xác nhận và đã được xử lý, không còn lỗi hồi quy trực tiếp.

## Next steps
- Gán người thật thay tên mẫu, chọn build và lịch UAT.
- Thu feedback vào công cụ chung; đóng BLOCKER/HIGH và kiểm lại trước khi ký.

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.
