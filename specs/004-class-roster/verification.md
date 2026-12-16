# Nghiệm thu roster và Join MSSV · 26/11/2026

## Mở trên DEV

Đăng nhập ở [thư viện giảng viên](http://localhost:4100/), chọn **Lớp học → DEV nghiệm thu Orbit · Roster 26-11-2026 → Danh sách lớp**. Lớp chứa 8 sinh viên tổng hợp.

Để thử Join, mở phiên bên dưới bằng tài khoản giảng viên. Lấy **Link tham gia** từ Presenter và mở bằng một trình duyệt khác. Gõ `001B`, kiểm tra tên **Sinh viên Mẫu Bình**, rồi bấm **Tham gia phòng**. Tải lại trang để kiểm tra danh tính. [Presenter của phiên nghiệm thu](http://localhost:4100/?s=b5c7d677-f608-402a-b1db-da5635b5f5c0)

| Dữ liệu DEV giữ lại | ID | Trạng thái tại bàn giao |
|---|---|---|
| DEV nghiệm thu Orbit · Roster 26-11-2026 | `7c047a9d-7b8c-4f48-a56a-1b66da0d3b95` | 8 MSSV, từ `001A` đến `001H` |
| Import Excel | `1af1905b-b1a1-45e7-9ae5-d28db1ea4091` | Đã xác nhận thêm 8 |
| Import CSV | `229377b3-d57c-4bfa-b096-43cec7a715ca` | Đã xác nhận cập nhật 1, bỏ qua 1. Xóa Ghi chú của `001A` và giữ giá trị Lớp |
| Phiên Khám phá Hệ Mặt Trời | `b5c7d677-f608-402a-b1db-da5635b5f5c0` | Active, snapshot 8, chỉ nhận sinh viên của lớp |
| Thành viên `001A`, Sinh viên Mẫu Ánh | `1b5568f3-b63a-44f0-b273-056e4bf2d8fc` | Participant `75c6ab83-96a3-457f-a99d-1f9f9326ec48`. Bảy MSSV khác chưa tham gia |

## Bằng chứng vận hành

| Kiểm tra | Kết quả |
|---|---|
| Build | TypeScript qua ở shared, Nest và Next. Next xuất tĩnh các route thư viện, Editor, Guest, Join và Projector. 67 tệp được đối chiếu byte khi chuyển bản đã kiểm thử sang DEV. |
| Node và PostgreSQL 18.7 cách ly | 15/15 đạt, gồm parser XLSX/CSV thật, chủ sở hữu lớp, preview/commit, hai xác nhận đồng thời, dòng xung đột, giữ ID, scope theo phiên, thứ tự và giới hạn gợi ý, giới hạn tần suất, claim đồng thời, publication, quyền slide và vòng đời Working/Sealed. |
| Khởi động lại Nest | Giữ nguyên PostgreSQL kiểm thử. Phiên cũ trả tên và roster đã chụp. Cookie nhận đúng participant qua REST và subscribe Socket.IO. Phiên mới thấy tên lớp, tên thành viên và danh sách mới. |
| Playwright / Chrome | 6/6 đạt. Kiểm thư viện, Presenter, Projector, Guest, Editor, combobox và toàn bộ luồng roster. Kiểm focus, chạm chọn, phím điều hướng, Escape, composition và kết quả trả sai thứ tự. |
| Trên DEV 4100 | Chrome gửi form đăng nhập và nhận HTTP 200. Giảng viên tạo lớp, xác nhận hai tệp, mở phiên gắn lớp. Sinh viên dùng link do Presenter cấp trên host lớp, bấm Join và nhận HTTP 201. Khi tải lại, Socket.IO kết nối và participant giữ nguyên. Mở lại lời mời trên cùng trình duyệt trả cùng danh tính. Trình duyệt khác nhập cùng mã nhận HTTP 409, thấy hướng dẫn liên hệ giảng viên và yêu cầu đọc phiên trả 401. |

DEV đã áp migration `004_class_roster.sql` sau khi kiểm thử cách ly đạt. Dấu vân tay dữ liệu cũ khớp qua migration cho 5 bài, 5 revision, 34 slide, 13 phiên, 38 lần công bố slide, 6 participant, 5 quyền Projector và 65 biên nhận lệnh. Số phiên lịch sử bị gán lớp là 0. Runner dùng `--no-seed`. Sau lượt nghiệm thu, DEV có 14 phiên (4 Active), 39 lần công bố slide và 7 participant.

Probe PowerShell ban đầu hết thời gian chờ với ngưỡng một giây. Sau khi launcher thoát, lượt kiểm độc lập trả HTTP 200 cho cả `/` và `/api/health`. PowerShell với ngưỡng ba giây cũng đọc được `ok: true`. Công cụ nạp DEV dùng probe HTTP trực tiếp khi kiểm tra lại.

## Chạy lại

Từ thư mục gốc, dựng rồi chạy bộ kiểm thử roster với PostgreSQL tạm.

```powershell
npm run build
node scripts/verify.mjs roster
```

Khi cần dựng và khởi động lại dịch vụ DEV đã dừng, dùng `npm run build` và `node scripts/local.mjs --no-seed`.

## Phần thay đổi và giới hạn

- Migration, [quản lý lớp và preview/commit](../../apps/api/src/classes.ts), [parser tệp](../../apps/api/src/roster-file.cjs), API HTTP, snapshot phiên và kiểm tra cookie ở Nest. [Migration 004](../../db/migrations/004_class_roster.sql)
- Các component lớp, import và mở phiên dùng bố cục Task 05.1. Dashboard và Editor mở chung hộp gắn lớp. Join nối combobox hiện có với API. Guest hiển thị danh tính của chính mình. [Màn Lớp học](../../apps/web/app/foundation/classes.tsx) · [Mở phiên](../../apps/web/app/foundation/session-launch.tsx) · [Join](../../apps/web/app/join/page.tsx)
- Shared bổ sung kiểu dữ liệu roster và trường danh tính trên snapshot theo vai trò. Spec Kit dùng thư mục `004-class-roster`. [Hợp đồng API](contracts/roster.md)
- Lần Join đầu là tự khai MSSV. Các lần sau cần cookie của phiên. Khi mất cookie hoặc đổi thiết bị, sinh viên liên hệ giảng viên. Chrome đã kiểm tra sự kiện composition và cảm ứng mô phỏng ở 390 × 844. Cảm giác nhập bằng IME và bàn phím trên điện thoại vật lý còn cần nghiệm thu trực tiếp.
