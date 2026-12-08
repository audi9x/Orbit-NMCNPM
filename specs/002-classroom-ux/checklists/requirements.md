# Specification Quality Checklist · Phòng học tương tác

Rà soát bản tinh chỉnh ngày 25/11/2026. Đối chiếu [đặc tả](../spec.md) với Task 05.1, Constitution và các mốc AC của Feature 001.

## Content Quality

- [x] Đặc tả mô tả hành vi và quyền của người dùng.
- [x] Mỗi story có tác nhân và kết quả có giá trị trong lớp học.
- [x] Ngôn ngữ dùng được khi giảng viên duyệt thiết kế.
- [x] Đủ mục tình huống, yêu cầu, thực thể, tiêu chí và giả định.

## Requirement Completeness

- [x] Các lựa chọn cần duyệt có phương án cụ thể trong MỞ-01/MỞ-05.
- [x] Yêu cầu đi kèm điều kiện và kết quả quan sát được.
- [x] SC-01–10 có kích thước, tỷ lệ, quyền hoặc kết quả định lượng.
- [x] Tiêu chí thành công độc lập công nghệ triển khai.
- [x] Tình huống nghiệm thu bao phủ Sinh viên, Guest, Presenter và Projector.
- [x] Có tình huống biên cho reconnect, trùng danh tính, đầu/cuối dải và 0 lượt.
- [x] Mốc bàn giao dừng tại duyệt mockup.
- [x] Các quyết định về presence, quyền kết quả và sample deck có ghi rõ.

## Feature Readiness

- [x] UX-01–19 truy về yêu cầu nguồn và story cụ thể. UX-16 và SC-08 bao quát chọn, nhập trực tiếp, đồng bộ, lịch sử sửa và kích thước khung chữ của US6.
- [x] Bảy story có thể kiểm độc lập.
- [x] Tiêu chí gồm hành vi học viên lẫn quyết định công bố của giảng viên.
- [x] Chi tiết component, nguồn ảnh và bộ kiểm đặt ngoài đặc tả.

- [x] Danh mục A1–A16, B17–B30, C31–C35 có đường dẫn và thao tác mở.
- [x] Có ba thao tác công bố riêng, một Editor chung và một điểm duyệt trước khi nhận dữ liệu nhập.
- [x] Editor đạt 12 nhóm kiểm tra ở mỗi kích thước 1366×768 và 1920×1080. Chrome đo độ lệch khung chữ 0 px khi bắt đầu nhập ở cả hai kích thước. Đã kiểm tra tiếng Việt, chọn bằng chuột, Enter, Escape, nhấp ra ngoài, đồng bộ hai chiều, Delete, Undo/Redo, kéo, resize và thu nhỏ canvas còn 75%. [Bộ kiểm thử Playwright](../verify-editor-text.mjs)
- [x] US5, UX-17/18 và SC-09 đạt 26/26 nhóm kiểm tra Chrome. Ba chế độ vừa trong bốn viewport, kéo thật đủ ba thanh, khôi phục bố cục, đọc ghi chú dài, preview slide chưa công bố và QR riêng. [Số đo và ảnh trước/sau](../product-verification.md#nghiệm-thu-tối-ưu-presenter)
- [x] US1, UX-19 và SC-10 đạt 20/20 nhóm Join. Năm viewport giữ nguyên input, focus, chiều cao form và vị trí khi lọc. Kiểm IME, danh sách đúng phiên, Guest, đăng ký trùng, khôi phục và phần viewport thu hẹp. Việc thử bàn phím hệ điều hành trên thiết bị vật lý còn mở. [Số đo và ảnh Join](../product-verification.md#nghiệm-thu-join-và-gợi-ý-mssv)
- [x] Người dùng duyệt chuyển UI/UX sang React ngày 25/11/2026. Chỉnh sâu Slide Editor chuyển sang Feature 002.

Hoàn tất rà soát nội dung. Quyết định duyệt hình ảnh và nghiệp vụ thuộc người dùng.
