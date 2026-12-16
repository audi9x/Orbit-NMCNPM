# Triển khai
1. Migration cộng thêm bảng lớp, thành viên theo lớp, preview import và snapshot. Phiên cũ giữ Guest ẩn danh. Dùng khóa hàng lớp để tuần tự hóa commit và lúc chụp snapshot.
2. Nest xác thực chủ lớp; parser XLSX/CSV giữ mã chuỗi và trả số dòng. Lưu dữ liệu chuẩn hóa và kết quả preview hợp lệ để so lại đúng tập thay đổi lúc xác nhận. Giữ ID khi cập nhật.
3. Chuyển class-grid, rosterPage, luồng import và hộp mở phiên từ prototype sang React. Nối StudentField với API lời mời. Hiển thị danh tính của chính người tham gia. Dùng lại publication, cookie và socket.
4. Kiểm thử với PostgreSQL cách ly, restart và Chrome. Sau đó áp migration lên DEV, nạp API bằng chế độ không seed và chạy toàn bộ luồng bằng form với dữ liệu tổng hợp.

## Cập nhật triển khai · MSSV và bố cục danh sách

Thực hiện trong các module hiện có apps/api/src/identity.ts và apps/web/app/{join,foundation/classes.tsx}. Giữ hợp đồng giao dịch, phân quyền và tương thích các bản ghi trước thay đổi theo SRS. Kiểm bằng tests/roster-api.test.mjs, tests/roster-flow.spec.mjs và tests/roster-field.spec.mjs. Kết quả của bản tích hợp ghi tại [biên bản kiểm chứng](verification.md).
