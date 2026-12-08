# Nghiệm thu UI Foundation · 26/11/2026

Ứng dụng DEV phục vụ bản React tại [Dashboard giảng viên](http://localhost:4100/). Đăng nhập, mở **Khám phá Hệ Mặt Trời**, chọn **Mở màn chiếu** và gửi **Link tham gia** cho Guest. Trong Dàn ý, **04 · Sao Thổ và những vành đai** là slide dùng để đối chiếu Follow Live. Projector nhận vé theo phiên. [Hướng dẫn chạy và tái lập phép so](quickstart.md)

## Từ thiết kế đến dữ liệu thật

| Bài trong PostgreSQL DEV | Trạng thái | Slide | Khả năng ở Dashboard |
|---|---|---:|---|
| Khám phá Hệ Mặt Trời | Sealed | 10 | Xem trước và mở phiên |
| Sóng và sự giao thoa | Working | 6 | Xem trước |
| Hình học trong tự nhiên | Working | 5 | Xem trước |
| Ánh sáng và quang phổ | Sealed | 7 | Xem trước và mở phiên |
| TicketBox | Sealed | 6 | Xem trước và mở phiên bằng v1 |

Nguồn bốn bài là thư viện `workspace().decks` của Task 05.1. Bố cục chiếu thiên văn lấy từ `views.js` và mười tiêu đề hai dòng từ `model.js`. Ghi chú thuộc bản bài giảng trong thư viện. Các chủ đề sóng, hình học và quang phổ lấy khung chữ theo phần trăm, nội dung và cỡ chữ từ đối tượng gốc. Bản build lấy trực tiếp năm stylesheet của prototype. SHA-256 của `saturn.webp` và `stars.svg` khớp từng file nguồn. Tựa, thân bài, hình minh họa và chân slide là các phần tử riêng trong DOM. [Kho nội dung gốc](prototype/product-data.js) · [Slide trình chiếu gốc](prototype/views.js) · [Dữ liệu đã trích](../../db/samples/classroom-design.json)

Seed chỉ chạy ở development/test, dùng transaction của seed hiện có và khóa ổn định cho từng bài. Kiểm tra trực tiếp trên DEV đã chạy lại seed rồi so dấu vân tay của năm bảng. Nội dung bài giảng, revision, slide, trạng thái phiên và các hàng đã công bố đều trùng trước và sau.

## Đối chiếu A/B/C/D

| Loại | Kết luận và bằng chứng |
|---|---|
| **A · Giao diện** | React dùng cấu trúc thư viện, bìa, lưới Presenter, khung Guest, Join và Projector của bản duyệt. Đã sửa vị trí slide Guest mobile, chiều cao header Presenter, giới hạn cột/preview theo viewport và nền tối của chân QR. Ba thanh chia, ba preset, Dàn ý, ghi chú và preview riêng vẫn dùng được. |
| **B · Dữ liệu** | Trước US9, cả API và DB chỉ có TicketBox. Hiện Dashboard có năm bài vì DEV có thêm bốn bài đã duyệt. Guest và Projector đọc bài của phiên. Mã phiên, QR, số slide, ngày và trạng thái lấy từ dịch vụ. Sĩ số, tên giảng viên và danh sách lớp trong prototype là dữ liệu minh họa. |
| **C · Phạm vi các feature sau** | Join nhận mã mời hợp lệ để đọc tên, môn và chủ đề bìa. Người học chỉ đọc slide sau khi vào phiên. Guest ẩn danh dùng được ngay. Combobox MSSV đã có giao diện, bàn phím và adapter. Khi chưa có roster được cấp quyền, màn thật báo tình trạng và khóa đăng ký Sinh viên. Chat, câu hỏi riêng, Quiz, sĩ số trực tuyến, kết quả, QR toàn màn, AI và import còn chờ dịch vụ tương ứng. Bộ phản ứng đã duyệt là 👍 ❤️ 😂 😮 👏. |
| **D · Hồi quy 001** | Đã dùng cùng một phiên cho Presenter, Projector và hai Guest để kiểm quyền, công bố, chuyển slide, Follow Live/Review, reconnect và kết thúc lớp. Đổi bố cục hay xem slide kế tiếp riêng ở Presenter giữ nguyên slide trên hai vai còn lại. |

Hợp đồng v1 vẫn nhận paragraph và bullets. V2 chỉ thêm hai mẫu chỉ đọc cho các bài đã duyệt và giới hạn các chủ đề, hình ảnh, tọa độ được phép. Feature 002 sẽ xử lý mô hình soạn/chỉnh từng đối tượng, lưu sửa và vòng đời revision. Các lần đo kích thước mobile dùng Chrome mô phỏng viewport và cảm ứng. Bàn phím hệ điều hành trên thiết bị vật lý chưa được kiểm ở đợt này.

## Chứng cứ trực quan

Hai bộ ảnh có 13 cặp cùng trạng thái. Desktop 1366×768 có Dashboard, Presenter Tiêu chuẩn ở slide 01, Projector ở slide 01 với QR bật/tắt, Join Sinh viên, Guest LIVE ở slide 04 và Review ở slide 03. Hai khung mobile 390×844 và 320×568 đều có Join, LIVE và Review. Chín cặp có slide đều trùng tựa, nội dung và tên tài nguyên. Join so cùng lời mời và biểu mẫu Sinh viên. Phía React chỉ trình bày bìa công khai cho người chưa vào lớp.

| Thành phần | Số đo Chrome ở bản cuối |
|---|---|
| Dashboard 1366×768 | Cả hai có sidebar 205 px, bìa thẻ 347×142 px. Bìa đầu ở y=242 trong React và y=234 trong mockup. React có thêm chuyển bảng/thẻ và hiển thị khả dụng theo quyền. |
| Presenter 1366×768 | Cả hai có header 49 px, dàn ý rộng 179 px, slide hiện tại 772×434 px, Notes cao 78 px. Slide nằm ở y=191 trong React và y=189 trong mockup. Trang vừa viewport. Ở 1920×1080, cột công cụ Tiêu chuẩn dừng ở 440 px và Tập trung dùng 20% chiều rộng lưới. |
| Guest desktop | Slide ở x=122, y=64, kích thước 1122×631 px. Thanh điều khiển ở y=702 trong cả hai bản. |
| Guest mobile | Slide ở x=6, y=55 trong cả hai kích thước. Vùng slide là 378×213 px tại 390×844 và 308×173 px tại 320×568. So sánh pixel trên vùng slide cho kết quả trùng ở cả bốn ảnh LIVE/Review mobile. |
| Projector 1366×768 | Bật QR cho vùng slide 1242×699 px và chân mời 69 px. Tắt QR cho vùng slide 1365×768 px. Các khung bao bằng nhau trong hai bản. Nền Projector của React khớp màu gốc `#10101c`. |
| Join | Desktop có card 1090 px cùng hai cột 542/506 px. Mobile có lề ngoài 13 px ở cả hai chiều rộng. Nội dung hướng dẫn theo khả năng roster làm chiều cao form khác mockup. |

Ảnh trước US9 ghi lại hiện trạng khi thư viện chỉ có TicketBox. Ảnh sau dùng phiên Hệ Mặt Trời chạy qua NestJS và PostgreSQL cách ly của bộ hồi quy.

## Kiểm thử trên ứng dụng

| Phép kiểm | Kết quả quan sát |
|---|---|
| Build và kiểm tra kiểu | `npm test` build Shared Renderer, NestJS và xuất tĩnh Next.js thành công. `tsc -p apps/web/tsconfig.json --noEmit --incremental false` trả mã 0. |
| PostgreSQL và Node | 11/11 test đạt trên PostgreSQL 18.7 cách ly. Bao gồm seed, bảo toàn dữ liệu, projection v1/v2, quyền đọc theo vai, publication, lệnh đồng thời và Socket.IO. |
| Khởi động lại Nest | Cùng DB, cookie và grant vẫn đọc đúng phiên, slide, tập đã công bố, trạng thái QR và revision. Gửi lại cùng lệnh trả về kết quả đã ghi. |
| Playwright 1.65.1 trên Chrome | 9/9 test đạt, 0 lần chạy lại. Gồm bài Hệ Mặt Trời, phiên TicketBox với hai Guest, thư viện thay đổi từ DB, năm ca Login và combobox MSSV với adapter cách ly. Các luồng phòng học kiểm lỗi JavaScript. 13 cặp ảnh tiếp tục đạt phép so viewport, tiêu đề, thân bài, asset và khung slide Guest/Projector. |
| Chrome trực tiếp trên DEV | Chrome 158.0.8127.88 đăng nhập qua form tại cổng 4100. Kiểm preview Working, mở phiên Hệ Mặt Trời, bật Projector và cho Guest tham gia. Cả ba vai hiện cùng tựa, nội dung và ảnh ở S4. Guest xem lại S1, trở về LIVE rồi nhận trạng thái kết thúc. S8 chưa công bố trả HTTP 404. |
| Truy nguyên dữ liệu | Trích lại thư viện bằng Chrome từ source mockup cho ra file JSON có cùng SHA-256 với fixture đã seed. |

Tại thời điểm bàn giao, Dashboard DEV trả HTTP 200 và `/api/health` xác nhận kết nối PostgreSQL thành công. Bản build và thay đổi nằm ở nhánh local `002-classroom-ux`.

## File triển khai và kiểm tra

| Nhóm | File |
|---|---|
| Nguồn nội dung, stylesheet và tài nguyên | [Chuẩn bị CSS và assets](../../scripts/prepare-classroom-design.mjs) · [Hook build](../../apps/web/package.json) · [Stylesheet xuất cho ứng dụng](../../apps/web/public/classroom/approved.css) |
| PostgreSQL | [Migration](../../db/migrations/002_classroom_slide_design.sql) · [Seed chính](../../db/seed.mjs) · [Seed bốn bài](../../db/seed-classroom.mjs) |
| Shared Slide Renderer và API | [Projection v1/v2](../../packages/slides/src/index.tsx) · [Hai mẫu hiển thị](../../packages/slides/src/visual.tsx) · [HTTP](../../apps/api/src/http.ts) · [Truy vấn, quyền và snapshot](../../apps/api/src/session.ts) |
| UI dùng chung | [Component](../../apps/web/app/foundation/ui.tsx) · [Icon](../../apps/web/app/foundation/icons.tsx) · [Token và form](../../apps/web/app/foundation/foundation.css) · [Bố cục phòng](../../apps/web/app/foundation/rooms.css) · [Nạp CSS](../../apps/web/app/layout.tsx) |
| Studio | [Controller giảng viên](../../apps/web/app/page.tsx) · [Dashboard](../../apps/web/app/foundation/dashboard.tsx) · [Presenter](../../apps/web/app/foundation/presenter.tsx) · [Resize và preset](../../apps/web/app/foundation/presenter-layout.tsx) |
| Phòng học | [Join](../../apps/web/app/join/page.tsx) · [MSSV](../../apps/web/app/join/student-field.tsx) · [Guest](../../apps/web/app/guest/page.tsx) · [Giao diện Guest](../../apps/web/app/guest/room.tsx) · [Projector](../../apps/web/app/screen/page.tsx) |
| Kiểm thử | [Chạy môi trường cách ly](../../scripts/verify.mjs) · [Cấu hình Playwright](../../tests/playwright.config.mjs) · [Seed và projection](../../tests/design-seed.test.mjs) · [Nhiều vai và Dashboard](../../tests/classroom.spec.mjs) · [Bài thiết kế](../../tests/approved-decks.spec.mjs) · [Roster adapter](../../tests/roster-field.spec.mjs) · [Restart](../../tests/restart-session.mjs) · [Đo và chụp cặp ảnh](compare-foundation.mjs) |
| Hồ sơ Spec Kit | [Đặc tả](spec.md) · [Kế hoạch](plan.md) · [Tasks](tasks.md) · [Phân tích](analysis.md) · [Audit trước US9](foundation-audit.md) · [Hợp đồng UI](contracts/ui.md) |
