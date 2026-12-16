# Nghiệm thu Feature 003 đợt 1 · 26/11/2026

## Phiên DEV để thử

Lớp **DEV nghiệm thu Orbit · Chat 26-11-2026**, bài **TicketBox**, lớp ID `441b88de-3154-4de9-89a2-1cc373013868`, phiên ID `6c060291-00b8-4f17-9e34-facf2142f353`. Phiên đang Active tại S3. [Mở Presenter trên DEV](http://localhost:4100/?s=6c060291-00b8-4f17-9e34-facf2142f353)

1. Đăng nhập bằng form Presenter, mở tab **Chat**. Tin thông báo đã ghim có một lượt 👍.
2. Mở **Phiên → Link tham gia** trong một cửa sổ riêng. Chọn **Sinh viên** và nhập `C003-B` hoặc `C003-C` để dùng một MSSV còn trống. Có thể mở một hồ sơ trình duyệt khác và chọn **Guest**.
3. Trên desktop, mở **Chat** cạnh nút LIVE. Trên mobile, mở **Cài đặt phòng → Chat**. Gửi một tin phòng rồi chuyển sang **Hỏi riêng**. Presenter có thể trả lời riêng, chiếu câu hỏi ẩn danh và ngừng chiếu.
4. Thử khóa Chat phòng trong tab **Chat** hoặc mute một người trong **Phiên → Người tham gia**.

## Kết quả

| Kiểm tra | Kết quả quan sát |
| --- | --- |
| Build | TypeScript của shared slides, Nest và Next.js đều qua. Next xuất thành công các trang tĩnh. |
| PostgreSQL cách ly và restart | Áp migration từ đầu và chạy lại, xác minh gửi đồng thời cùng khóa, nội dung riêng, vai trò, ghim/xóa/khóa/mute, reaction, giới hạn gửi, ghi sau khi Ended và phục hồi sau khi khởi động lại tiến trình Nest. |
| Người nhận Socket.IO | Bốn kết nối đã xác thực. Câu hỏi riêng, trả lời và reaction chỉ báo Host cùng người hỏi. Projector nhận một tín hiệu sau lệnh chọn chiếu. Tín hiệu chỉ chứa ID phiên. |
| Hạn mức và slide đang xem | Tin phòng thứ 21 trong một phút trả 429. Guest đang theo S2 gửi 😮, sinh viên xem lại S1 gửi ❤️ và thử lại cùng khóa. Tổng ở S1 và S2 tách riêng, lượt gửi lại được tính đúng một lần. |
| Hồi quy Feature 001 | 3 ca API đạt, gồm publication, vé Projector, xử lý lặp và quyền theo vai trò. Chrome xác minh Follow/Review, Về bài giảng, Focus, QR, hai Guest và cô lập thư viện giảng viên. |
| Chrome cách ly | 3/3 ca Playwright đạt. Ca Chat dùng Presenter, sinh viên desktop, Guest mobile và Projector. Sau khi máy chủ đã lưu nhưng phản hồi bị ngắt, nút **Thử lại** gửi lại đúng một tin. Tin dài cuộn trong danh sách; composer đứng yên. Bản nháp giữ được qua thay tab, preset và chỉnh splitter. |
| Chrome trên DEV | Đăng nhập qua form trả HTTP 200. Tạo lớp, nhập ba MSSV tổng hợp, mở một phiên riêng. Sinh viên và Guest gửi/nhận thật. Đã kiểm gửi nhiều dòng tiếng Việt, reaction, moderation, chiếu/thu hồi ẩn danh, ngắt kết nối khi có tin mới, tải lại cùng danh tính và quay lại LIVE từ Review. |
| PostgreSQL DEV sau nghiệm thu | Đúng hai participant đã tham gia: một sinh viên và một Guest. Có 6 tin phòng đang hiển thị, một câu hỏi và một trả lời cùng phạm vi riêng, hai tin thử đã xóa. S1 có một 👏. Khóa Chat đã mở, số người đang mute bằng 0, Projector đã ngừng chiếu câu hỏi. |

Migration `005_live_discussion.sql` thêm sáu bảng. Đã đối chiếu dấu vân tay từng dòng của 15 bảng cũ trước/sau migration và sau lượt Chrome. Cả 14 phiên có trước, 41 lần công bố slide, 8 participant, lớp và snapshot cũ đều khớp. DEV giữ nguyên 5 bài, 5 revision và 34 slide. Sau nghiệm thu có 15 phiên, 44 lần công bố slide và 10 participant. Dịch vụ chạy bằng `--no-seed`; đã kiểm tra độc lập `/api/health` sau khi Chrome đóng.

## Chạy lại kiểm thử trên PostgreSQL cách ly

Trong PowerShell tại thư mục gốc, dựng ứng dụng rồi chạy bộ kiểm thử thảo luận trên cụm PostgreSQL cách ly.

```powershell
npm run build
node scripts/verify.mjs discussion
```

Để chạy riêng ma trận HTTP, Socket.IO, PostgreSQL và restart sau khi build, dùng `node scripts/verify.mjs discussion-api`. Bộ kiểm thử tự tạo cụm PostgreSQL tạm. [Ma trận API/Socket.IO](../../tests/restart-discussion.mjs) · [Luồng trình duyệt](../../tests/discussion-browser.mjs)

## Phạm vi kiểm chứng

Mobile dùng Chrome với viewport 390 × 844, vùng nhập thu hẹp còn 390 × 460 và sự kiện composition mô phỏng. Bàn phím hệ thống và IME trên điện thoại vật lý chưa được nghiệm thu. Lịch sử Chat của một phiên được tải theo quyền người đọc; chưa đo tải cho phiên lớn, kéo dài. [Hợp đồng HTTP và Socket.IO](contracts/discussion.md)
