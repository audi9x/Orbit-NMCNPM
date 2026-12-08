# Kiểm tra UI thật

Chạy `npm run dev` ở thư mục gốc với môi trường local đã thiết lập. Mở TEACHER_ORIGIN của .env, đăng nhập, chọn Mở phiên. Mở màn chiếu từ Presenter. Mở Link tham gia ở hai trình duyệt riêng, chọn Guest rồi Tham gia phòng. Chuyển slide, chọn số cũ trên một Guest, tải lại và bấm Về bài giảng. Kết thúc phiên sau khi kiểm tra.

Dùng `npm run build`, `npx --no-install tsc -p apps/web/tsconfig.json --noEmit` và `npm run test:built`. Bộ kiểm tự tạo PostgreSQL riêng. Đặt UI_CAPTURE_DIR nếu cần xuất bộ ảnh nghiệm thu. Liên kết vào Guest/Projector phải được cấp trong phiên thật.

Trong DEV hiện tại, mở [Dashboard](http://localhost:4100/) và chọn **Khám phá Hệ Mặt Trời → Mở phiên**. Trong Dàn ý, chọn slide 04 để xem Sao Thổ. Hai bài Working có thể mở bằng **Xem trước**. Khi dùng một DB DEV bên ngoài đã cấu hình, chạy `npm run migrate` rồi `npm run seed`. Trình chạy `npm run dev` làm cả hai bước với cụm local.

Để tạo lại phép so trong PowerShell, chạy các lệnh sau tại thư mục gốc. Hai lượt React và mockup dùng cùng ma trận 13 trạng thái.

```powershell
node specs/002-classroom-ux/compare-foundation.mjs mockup
$env:UI_COMPARE_AFTER='1'
npm test
Remove-Item Env:UI_COMPARE_AFTER
```
