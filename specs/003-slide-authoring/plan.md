# Kế hoạch triển khai
1. Mở rộng packages/slides bằng kiểu canvas có phiên bản. Giữ layout DOM chuẩn cho TicketBox và thiên văn, dùng lại sheet/cover và CSS chuẩn cho hai bài Working. Đối tượng không lưu HTML hay URL tự do.
2. Bổ sung metadata revision, số phiên bản nội dung và kho ảnh PostgreSQL riêng tư. Dùng giao dịch với khóa bài để ghi nội dung và chốt phiên bản trình chiếu trong cùng giao dịch. Khóa lạc quan của tài liệu tách khỏi controlVersion của phiên.
3. Đưa header, thumbnail, canvas, panel thuộc tính, Notes và cách nhóm Undo của prototype vào route tĩnh Editor. Nối Dashboard và Preview với các endpoint thật. Media chỉ dùng URL đối tượng trong trình duyệt để hiển thị sau khi đã đọc từ kho bền vững.
4. Kiểm tra vòng đời trong DB cách ly, lỗi ghi đồng thời, quyền và hiển thị trên ba vai trò. Tiếp tục dùng phiên và socket Feature 001.

## Cập nhật triển khai · Editor 2.0

Thực hiện trong các module hiện có apps/web/app/editor và packages/slides/src/canvas.tsx. Giữ hợp đồng giao dịch, phân quyền và tương thích các bản ghi trước thay đổi theo SRS. Kiểm bằng tests/editor.spec.mjs, tests/slides.test.mjs và tests/authoring-api.test.mjs. Kết quả của bản tích hợp ghi tại [biên bản kiểm chứng](verification.md).
