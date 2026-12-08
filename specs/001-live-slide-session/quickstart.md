# Chạy thử lát cắt

Từ gốc repo, cài Node.js 24.19 trở lên và npm. Chạy `npm ci`, `npm run setup:local`, `npm run dev`. Dùng URL được in khi khởi động và tài khoản trong tệp .env riêng. Muốn dùng PostgreSQL bên ngoài, cấu hình DATABASE_URL theo README.

1. Đăng nhập ở host Presenter, mở TicketBox và nhấn **Mở màn chiếu**.
2. Mở link lớp ở hai trình duyệt riêng. Chọn S2 rồi cho một Guest xem lại S1. Nhảy đến S4. So ba màn hình với US2.
3. Bấm **Về bài giảng**, kiểm thử lùi, tải lại tab và kết thúc. Đối chiếu với [spec](spec.md).
4. Chạy `npm test` để kiểm tự động với DB, API và trình duyệt thật. Kết quả và giới hạn được ghi khi Verify.
