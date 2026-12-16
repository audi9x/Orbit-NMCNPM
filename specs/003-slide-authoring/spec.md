# Feature 002 · Soạn bài và quản lý revision
Hồ sơ Spec Kit 003 tiếp nối [Foundation](../002-classroom-ux/spec.md) và [phiên trình chiếu](../001-live-slide-session/spec.md). Căn cứ FR-03, AC-01, AC-10, NFR-04/09 cùng UX-16. Thiết kế tương tác nằm trong `prototype/studio-editor.js` của Foundation.

1. Chủ bài tạo bài có tên, mở Editor từ thư viện, sửa nội dung ngay trên canvas hoặc panel, lưu thủ công và tải lại. Preview dùng đúng mô hình sẽ trình chiếu.
2. Editor cho phép quản lý thứ tự slide, đối tượng văn bản, ảnh, hình khối, định dạng, khung phần trăm và Notes. Một lượt nhập hay kéo là một bước hoàn tác. Lỗi lưu và xung đột giữ lại nội dung đang sửa.
3. Một lần Lưu kiểm tra nội dung và ghi nguyên tử phiên bản dùng để dạy. Thử lại cùng yêu cầu hoặc lưu lại cùng nội dung không tăng số phiên bản. Chỉ Trình chiếu mới mở buổi dạy, sử dụng bản đã lưu mới nhất. Các phiên Active và Ended giữ phiên bản đã gắn. Bản nháp cũ chỉ trở thành bài sẵn sàng trình chiếu khi chủ bài bấm Lưu.
4. TicketBox V1 và mẫu V2 tiếp tục đọc theo hợp đồng của chúng. Adapter chỉ dùng ở đường soạn bài. Phần tử ngoài hợp đồng phải được báo rõ trước khi lưu. Notes chỉ theo quyền giảng viên.
5. Kiểm chứng bằng PostgreSQL cách ly, HTTP, Chrome và renderer thực. Việc gõ với bộ IME hệ điều hành thật cần người dùng nghiệm thu. AI, PPTX và nghiệp vụ tương tác lớp tiếp tục ở feature riêng.

## Bổ sung từ Cycles 1–7 · Editor 2.0

Giảng viên chỉnh trực tiếp bằng tám tay nắm, guide, công cụ ngữ cảnh, sáu bố cục nhanh và mẫu theo slide hoặc theo bài. Thao tác bố cục giữ nội dung, ID slide và lịch sử Undo. Canvas v3 hỗ trợ round, callout và fit cover; ảnh thiếu fit dùng contain. TicketBox v1 vẫn mở được, chuyển Canvas có Undo.
