# Nghiệm thu Feature 003 · Quiz, kết quả và lịch sử

## Kiểm thử cách ly

Build workspace biên dịch thư viện dùng chung, NestJS, TypeScript và Next.js static export. Lệnh dưới đây dùng bản build riêng trên Windows. Trình chạy tự cấp cổng, tạo PostgreSQL tạm, chạy migration và seed hai lần, rồi thu hồi cụm kiểm thử.

```powershell
npm run build
node scripts/verify.mjs quiz
```

| Bằng chứng | Kết quả quan sát |
| --- | --- |
| Kiểm thử xếp hạng | Đạt các trường hợp bằng điểm, bằng thời gian, bằng thời điểm nhận, bài 0 điểm, vắng và thưởng riêng. |
| PostgreSQL 18.7, HTTP và Socket.IO | Cùng lệnh nộp qua hai transport cho một biên nhận. Lệnh nộp mới sau khi đã nộp bị từ chối. Nộp và đóng cạnh tranh cho kết quả nhất quán. Deadline đóng lượt sau restart. |
| Soạn, duyệt và lịch sử | Sửa bộ câu hỏi sau khi mở giữ đáp án và điểm ban đầu của lượt. Sửa nội dung slide nguồn ở Working thu hồi duyệt. Duyệt từ bản nguồn cũ bị từ chối. Fork sang Working tạo nháp riêng. Đổi roster sau phiên giữ được tên tại thời điểm mở. |
| Quyền và Excel | Kiểm tra quyền theo vai, người, phiên và trạng thái công bố. Đọc lại workbook theo lớp, phiên và Quiz, kiểm MSSV dạng chuỗi, tiếng Việt, điểm và kiểu dữ liệu của ô bắt đầu bằng dấu bằng. |
| Hồi quy liên quan | 8 bài tự động bao phủ publication, QR, quyền điều khiển, adapter Editor và import roster. Kịch bản Chat/Hỏi riêng, moderation, emoji, chiếu câu hỏi và restart dùng cùng backend. |
| Playwright trên Chrome | 4/4 đạt. Một kịch bản Chat, hai kịch bản Editor và một kịch bản Quiz từ tạo lớp, vào phiên đến đọc tệp tải xuống. Quiz kiểm cả tải lại lúc đang chọn đáp án, Review, Focus, QR, Top, đồng bộ thống kê riêng và lịch sử cá nhân. |

Kích thước đã dùng gồm Presenter 1366×768, sinh viên desktop 1440×900, sinh viên mobile 390×844 và Guest 1280×800. Mobile dùng mô phỏng cảm ứng của Chrome. Điện thoại và máy chiếu vật lý chưa được kiểm chứng.

## Phiên DEV đã nghiệm thu ngày 27/11/2026

Chrome đăng nhập qua form giảng viên, tạo lớp và bài giảng riêng, mở phiên, cho hai sinh viên tham gia bằng MSSV và cho một Guest tham gia theo chính sách của phiên. Sau khi tác giả lưu nháp, xem trước, duyệt và mở Quiz, cả ba đã nộp bài. Báo cáo riêng cập nhật lại ngay trên Presenter. Chrome kiểm kết quả cá nhân, các cảnh Projector (QR, thông báo Quiz, câu hỏi, đáp án, phân bố và Top), trở về slide, kết thúc phiên, xem lại lịch sử và tải Excel. Đã mở lại workbook gồm 6 trang tính và đối chiếu với PostgreSQL.

| Dữ liệu để tra cứu | Giá trị |
| --- | --- |
| Lớp | DEV nghiệm thu Orbit · Quiz 27-11-2026 |
| Bài giảng | Bài thực hành · DEV nghiệm thu Orbit · Quiz 27-11-2026 |
| ID lớp | `43451f82-088f-4505-9f9f-5ad2f230ccab` |
| ID phiên | `31a01fb9-2b18-4268-9d90-546f56223d55` |
| Quiz | Kiểm tra nhanh · Kiến thức số · `f85dd1ce-40dd-4e63-8c8f-53768df1834b` |
| Trạng thái lưu trong DB | Phiên Ended, Quiz Published, quyền xem cá nhân bật. Mở Quiz 07:12:16, đóng 07:12:25, công bố 07:12:27 và kết thúc phiên 07:12:51, giờ Việt Nam. |
| Số liệu | Sĩ số lớp 3, trực tuyến khi đóng 3, đủ điều kiện 4, đã nộp 3, chưa nộp 1. Hai câu hỏi, sáu câu trả lời, ba đúng và ba sai. |

| Hạng | Người học | Điểm Quiz | Điểm thưởng | Trạng thái |
| --- | --- | ---: | ---: | --- |
| 1 | `00060301` · An Thực Hành | 4/4 | 0 | Đã nộp |
| 2 | `00060302` · Bình Thực Hành | 1/4 | 5 | Đã nộp |
| 3 | Guest | 0/4 | 0 | Đã nộp |
| — | `00060303` · Chi Thực Hành | — | 0 | Chưa nộp |

Migration `006_quiz_results.sql` đã được áp dụng vào cụm DEV hiện có. Đối chiếu từng dòng trước/sau migration và một lần nữa sau khi kết thúc phiên cho thấy đủ 289 dòng đã có ở 21 bảng. Trong đó có 16 phiên, 34 slide, 45 lần công bố slide và 11 tin nhắn Chat. Dịch vụ đã được kiểm tra sức khỏe sau nghiệm thu qua runner `node scripts/local.mjs --no-seed`.

Mở lại buổi đã kết thúc bằng tài khoản giảng viên DEV. [Kết quả phiên](http://localhost:4100/?section=results&session=31a01fb9-2b18-4268-9d90-546f56223d55) · [Lịch sử](http://localhost:4100/?section=history)

Để thử lại luồng trực tiếp, mở bài thực hành, mở phiên mới với lớp trên và bật cho phép Guest. Dùng hai trình duyệt độc lập cho hai MSSV đầu và một ngữ cảnh khác cho Guest. Chuyển sang slide 2, mở Quiz đã duyệt, nộp bài, đóng rồi thử riêng từng nút công bố và chiếu Top. Kết thúc phiên và so sánh dữ liệu ở mục Kết quả với Excel vừa xuất. [Mở bài giảng](http://localhost:4100/editor/?deck=4d977995-e7b4-44f3-8472-eb0bf380bf56)

## Phạm vi diễn giải

Lượt cũ từ trước migration có thể thiếu giờ kết thúc và số trực tuyến tại thời điểm đóng. Màn lịch sử hiển thị tình trạng thiếu dữ liệu thay vì tự gán số hoặc thời điểm. Số trực tuyến là số danh tính người học có socket đang kết nối. Số này được lưu khi đóng lượt và kết thúc phiên. Dữ liệu Quiz dùng câu hỏi một đáp án đúng và chấm đủ bộ câu trả lời theo edition đã mở.
