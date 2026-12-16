# Duyệt mockup phòng học · Task 05.1

**Bản duyệt toàn sản phẩm hiện hành.** Bản đồ luồng, danh mục và bằng chứng kiểm thử toàn sản phẩm nằm trong [hồ sơ thiết kế](product-design.md) và [biên bản kiểm thử Chrome](product-verification.md). Những phần bên dưới ghi lại các vòng duyệt trước của giao diện phòng học và màn hình đăng nhập.

**Bản ngày 25/11/2026 đang chờ duyệt UX/UI.** Mở danh mục để chọn mỗi trạng thái hoặc mở ba tab cùng trình duyệt để thử chuyển slide, gửi câu hỏi và công bố Quiz. Bài minh họa là *Khám phá Hệ Mặt Trời*. [Danh mục và ảnh gốc](http://127.0.0.1:4173/review.html) · [Guest](http://127.0.0.1:4173/) · [Presenter](http://127.0.0.1:4173/?view=presenter) · [Projector](http://127.0.0.1:4173/?view=projector)

## Login HCMUS trong ứng dụng

Máy bay nhỏ vẽ HCMUS phía dưới form Presenter. Bản duyệt dùng cùng component React, với dữ liệu đăng nhập minh họa. [Ứng dụng DEV](http://localhost:4100/) · [Mockup Login](http://127.0.0.1:4173/?view=login)

### Thành phần và thông số hiệu ứng

| Thành phần | Triển khai trong Orbit |
| --- | --- |
| `LoginSkywriting.tsx` | Component React điều khiển chu kỳ bay và nét vẽ SVG cho chữ HCMUS. [Component](../../apps/web/app/login/assets/LoginSkywriting.tsx) |
| `hcmusArtwork.ts` | Bộ hình học HCMUS gồm chín nét, đường bay nối các nét và đường bao mực của năm chữ. Đường nối đưa máy bay sang nét kế tiếp trong khi mặt nạ giữ nguyên phần đã vẽ. [Hình học HCMUS](../../apps/web/app/login/assets/hcmusArtwork.ts) |
| `smallPlaneExhaust.ts` và `login-skywriting.css` | CSS của màn Login đặt vùng vẽ dưới cạnh đáy thực tế của form, kể cả khi thông báo lỗi làm form cao thêm. [Khói đuôi](../../apps/web/app/login/assets/smallPlaneExhaust.ts) · [CSS hiệu ứng vẽ](../../apps/web/app/login/assets/login-skywriting.css) · [Bố cục Login](../../apps/web/app/login/assets/login.css) |
| Tích hợp | Máy bay lớn được dựng trước lần đo bố cục đầu tiên của máy bay nhỏ. Hai path của máy bay lớn, màu, độ trong suốt và thời gian bay trên desktop đã được đối chiếu trực tiếp. [Bầu trời Login](../../apps/web/app/login/LoginSky.tsx) · [Màn đăng nhập](../../apps/web/app/login/PresenterLogin.tsx) · [Điểm vào React của mockup](login-preview-entry.tsx) |

Mỗi khung hình dùng chung một giá trị từ `SVG.getCurrentTime()`. Khoảng cách dọc đường bay quyết định thời gian của từng nét. Mặt nạ `stroke-dashoffset` mở nét đến vị trí hiện tại. Máy bay lấy vị trí từ `getPointAtLength` và quay theo tiếp tuyến tính bằng `atan2`. Khi hết nét cuối, nó bay tiếp theo tiếp tuyến một đoạn bằng ¼ chiều rộng hình mực, mờ trong 0,18 giây, giữ hình 3 giây rồi làm tan nét trong 2 giây. Chế độ giảm chuyển động ẩn hiệu ứng theo cấu hình CSS.

### Chu kỳ đã đo bằng Chrome

Chrome 158 chạy chu kỳ tự nhiên ở 1440 × 900. Công cụ đo đọc vị trí, góc quay, mặt nạ và pha ở mỗi khung trình duyệt.

| Số đo ở 1440 × 900 | Kết quả |
| --- | ---: |
| Số nét | 9 |
| Từ đầu vòng tới khi vẽ xong | 5,562 s |
| Toàn chu kỳ, gồm cả giữ và tan | 10,963 s |
| Khoảng thời gian giữa các khung, phân vị 95 | 16,8 ms |

Cả 345 bước bay đều tiến tới. Sai số vị trí so với đầu nét dưới 0,001 px và sai số hướng lớn nhất dưới 0,01°. Chrome ghi nhận đủ chín nét, hình hoàn chỉnh, pha tan và lần bắt đầu vòng kế tiếp. [Phép đo theo khung](../../tests/skywriting-cycle.mjs)

Ảnh toàn màn hình được kiểm trên ứng dụng thật ở pha giữ chữ tại 1440 × 900, kèm hai kích thước điện thoại 390 × 844 và 320 × 568 mô phỏng trong Chrome.

Next.js build thành công. Bộ hồi quy đạt **16/16** trên PostgreSQL cách ly, gồm luồng Presenter, Projector và hai Guest. Ứng dụng DEV cũng đạt **5/5** ca Login trên Chrome, bao gồm ba vòng vẽ ở ba kích thước, chế độ giảm chuyển động và xác thực qua HTTP 401/200. Ở 320 × 568, mép trên của chữ cách đáy form khoảng 10 px cả khi form hiện lỗi.

Từ thư mục dự án, `npm run dev` chạy ứng dụng và `npm test` chạy bộ hồi quy. [Kiểm thử Login](../../tests/login.spec.mjs)

## Thay đổi so với bản trước

Header Guest thu về tên bài và icon thoát có xác nhận. Mã phòng, số người, danh sách, điều khiển Hỏi đáp và kết quả chuyển vào Settings. Slide và một thanh điều khiển nằm sát nhau. Bản mới bỏ breadcrumb, tên giảng viên, tab Slide/Hỏi đáp/Quiz và các nhãn phụ quanh slide.

Q&A mở theo nhu cầu. Trên Desktop panel nằm bên phải; trên mobile sheet phủ lên slide. Quiz đang diễn ra dùng trực tiếp vùng trình chiếu. Trong Review hoặc Focus, lời mời **Tham gia** giữ quyền quyết định của người học. **Quiz đã làm** cho xem biên nhận theo lượt, còn **Tổng hợp kết quả** tính số liệu từ các bài cá nhân và các kết quả được quyền xem. [Đặc tả UX-01–11](spec.md) · [Design system và lộ trình component React](design-system.md)

## Các màn hình duyệt

Danh mục có 20 trạng thái yêu cầu, kèm các biến thể và 33 PNG. Cột hành động của từng thẻ mở mockup có thể thao tác hoặc ảnh chụp gốc.

| Nhóm | Các trạng thái tương tác |
|---|---|
| Guest Desktop · 1–8 | Hỏi đáp đóng/mở, Settings, thành viên, Quiz Live, Quiz đã làm, tổng hợp cá nhân, Focus |
| Guest Mobile · 9–17 | LIVE, Review, Settings, Hỏi đáp, thành viên, Quiz Live, Quiz đã làm, tổng hợp, Focus ngang |
| Join · 18 | Sinh viên nhập MSSV và họ tên, Guest nhập tên. Có xử lý trùng và tiếp tục danh tính đã có |
| Presenter · 19 | Điều khiển, slide kế, ghi chú, QR, thành viên, Q&A, Quiz và kết quả theo người |
| Projector · 20 | Slide, đề Quiz hoặc thống kê tổng hợp khi Presenter chọn |
| Bổ sung | Login, Dashboard, 320 px, desktop nhỏ, hai mũi tên, chờ công bố, biểu đồ theo câu và các trạng thái gián đoạn |

## Kết quả responsive

Playwright chạy Chrome 158.0.8127.36 trên Windows. Phép đo sau dùng CSS pixel, làm tròn đến số nguyên, khi Q&A đóng. Bộ kiểm chạy 22 đường vào ở từng kích thước, tổng cộng 110 tổ hợp, gồm các màn hình vai trò và chế độ công bố. Header và toolbar Guest giữ một hàng, tiêu đề dài có ellipsis, các lựa chọn và điều khiển nằm trong chiều rộng viewport, slide giữ tỷ lệ 16:9.

| Viewport | Slide hiển thị | Header | Thanh điều khiển | Số nút slide |
|---|---:|---:|---:|---:|
| 1440 × 900 | 1356 × 763 | 52 | 54 | 7 |
| 1366 × 768 | 1122 × 631 | 52 | 54 | 7 |
| 390 × 844 | 378 × 213 | 48 | 48 | 3 |
| 320 × 568 | 308 × 173 | 48 | 48 | 3 |
| 844 × 390 | 517 × 291 | 39 | 42 | 3 |

Ở desktop 1440 px, slide rộng 1.025 px khi Hỏi đáp mở và 1.356 px sau khi đóng. Ở 320 px, toolbar bỏ nhãn S riêng và icon trang trí của Về LIVE, vẫn giữ ba số, hai mũi tên, LIVE, Settings và Focus. Ở điện thoại dọc, chiều ngang là giới hạn của slide 16:9. Focus ngang tận dụng chiều cao khả dụng của thiết bị.

## Các luồng kiểm chứng

Lượt bàn giao của `verify-preview.mjs` và `capture.mjs` đều trả mã 0. Chrome đo được **1.801 ms** từ lần chạm cuối đến lúc hai mũi tên Focus tự ẩn. Ở cả 320 × 568 và 390 × 844, mở rồi đóng Hỏi đáp và chi tiết lịch sử Quiz đưa người học về S02 trong khi Presenter vẫn đang giảng S04. Đã kiểm kích thước cả 33 PNG và truy cập ảnh từ danh mục.

| Hành vi | Kết quả đã kiểm tra |
|---|---|
| Quyền slide và Review | Duyệt theo tập công bố rời rạc, xử lý hai biên. Khi Presenter chuyển đến S08, Guest Review giữ trang cũ và Về LIVE tới S08. Hợp đồng máy chủ hiện hành trả 404 khi Guest đọc slide chưa công bố hoặc dùng sai phiên. |
| Settings và danh tính | Xem Host, MSSV đã rút gọn và tên Guest. Hai tab cùng người giữ bộ đếm 38, rời tab cuối còn 37, khôi phục lại 38. QR giải mã đúng URL chọn định danh. Hai trường hợp trùng bị từ chối. |
| Focus | Chạm nền hiện hai mũi tên và giữ nguyên slide. Chạm lại đặt lại thời gian 1,8 giây. Đã kiểm bàn phím, cảm ứng, zoom, giới hạn hai đầu, Về LIVE và thoát về phòng. |
| Q&A riêng | Trạng thái gửi, giữ nháp khi mất kết nối, gửi lại, trả lời ở Presenter. Chỉ nội dung được chọn xuất hiện trên Projector. Học viên khác không thấy hội thoại riêng. |
| Quiz và quyền công bố | Theo bài mở lớp Quiz trên slide. Review/Focus chỉ nhận lời mời, vào và đóng Quiz trở về vị trí cũ. Giờ bắt đầu và giờ nộp được ghi riêng. Người đang làm được tính vào số tham gia, điểm và số hoàn thành chỉ tăng khi có bài nộp. Nộp lại giữ biên nhận và số lượt. Một biểu đồ 32 lượt cho 15,6% / 62,5% / 12,5% / 9,4%. Câu không có lượt có trạng thái riêng. |
| Lịch sử và tổng hợp | Biên nhận chờ công bố hiển thị lựa chọn riêng ở chế độ đọc. Số đúng/sai, tỷ lệ và biểu đồ thay đổi khi Presenter cấp/thu quyền. Một participant mới có số liệu cá nhân bằng 0. Kết quả theo người chỉ nằm trong Presenter. |
| Projector | Chiếu đề sẽ thấy các phương án, chiếu thống kê sẽ thấy tổng hợp. Nút trả lời, notes, bài cá nhân và phản hồi riêng nằm ngoài màn hình chiếu. |

Feature 001 chạy lại **11/11** với PostgreSQL 18.7 cách ly và Chrome. Có 5 ca đăng nhập/seed DEV, 5 ca API, Socket.IO và renderer, cùng 1 ca trình duyệt với Presenter, Projector và hai Guest. [Kiểm thử quyền đọc API](../../tests/api.test.mjs) · [Kiểm thử Feature 001 trên Chrome](../../tests/classroom.spec.mjs) · [Bộ kiểm bản mẫu](verify-preview.mjs)

## Quyết định nghiệp vụ và giới hạn

- **MỞ-01 / Feature 001.** MSSV tự khai. Máy chủ tương lai duy trì participantId theo phiên, hai ràng buộc duy nhất cho MSSV và tên Guest, cùng credential phục hồi. Đề xuất số hiện diện gồm Host và người học, gộp các tab theo danh tính và loại Projector. Người học thấy MSSV rút gọn của bạn học.
- **MỞ-05 / Feature 003.** Lưu biên nhận theo participant và lượt Quiz. Tỷ lệ A/B/C/D dùng số câu trả lời hợp lệ của câu. Độ chính xác cá nhân dùng số câu trả lời được quyền chấm. Presenter có quyền xem toàn lớp, quyền công bố cho học viên và lệnh chọn nội dung chiếu tách riêng. Dữ liệu thật cần được lọc trước khi rời máy chủ. [Các mục liên quan trong SRS](../../docs/01-SRS.md)
- Preview dùng dữ liệu mẫu trên cùng origin. Tab Guest, Presenter và Projector trong cùng hồ sơ Chrome đồng bộ bằng kho lưu trữ trình duyệt. Ảnh và đường dẫn ví dụ chiếu trong danh mục có trạng thái công bố dựng sẵn. Để thử quyền theo thời gian thực, mở ba đường dẫn vai trò ở đầu báo cáo. Các dịch vụ sản phẩm và PostgreSQL chỉ tham gia bộ hồi quy Feature 001.
- QR của preview trỏ về loopback trên máy đang xem. Các kích thước mobile, thao tác cảm ứng và nhánh thiếu/từ chối API được mô phỏng trong Chrome. Thử trên điện thoại iOS/Android thật còn là bước xác nhận thiết bị. [Giới hạn và tài liệu nền tảng](design-system.md)

## Chạy lại từ thư mục dự án

Chạy máy chủ ở một cửa sổ PowerShell từ thư mục gốc dự án.

```powershell
node specs/002-classroom-ux/preview-server.mjs 4173
```

Trong một cửa sổ khác, dùng Chrome đã cài trên máy để tạo lại ảnh, kiểm thiết kế và chạy hồi quy sản phẩm.

```powershell
node specs/002-classroom-ux/capture.mjs
node specs/002-classroom-ux/verify-preview.mjs
npm test
```

## Trạng thái bàn giao bản mẫu phòng học trước đợt sửa Login

Nhánh `002-classroom-ux` đang ở `063ab9c`. Thay đổi của Task 05.1 nằm trong `docs/01-SRS.md` và `specs/002-classroom-ux/`. Thư mục đặc tả chứa checklist, design system, báo cáo này, mã preview, công cụ chụp/kiểm và bộ ảnh. Có 13 đường dẫn thay đổi từ công việc đăng nhập DEV trước đó trong working tree. Index trống, repo chưa cấu hình remote, bản duyệt nằm ở local.

| Nhóm tệp của Task 05.1 | Nội dung |
|---|---|
| Đặc tả | `docs/01-SRS.md`, [spec.md](spec.md), [checklist](checklists/requirements.md), [design-system.md](design-system.md) và báo cáo này |
| Mã mô phỏng | `prototype/index.html`, `guest.js`, `views.js`, `roles.js`, `app.js`, `model.js`, `learning.js`, `utilities.js`, `icons.js`, ba tệp CSS và hai ảnh nền trong `prototype/assets/` |
| Duyệt và tái kiểm | `prototype/review.html`, `device.html`, `scenarios.mjs`, [máy chủ preview](preview-server.mjs), [chụp ảnh](capture.mjs), [kiểm chứng](verify-preview.mjs) và 33 PNG trong `captures/` |

Spec Kit Codex 1.4.3 đã nhận đúng hồ sơ Specify trên nhánh hiện tại. Mốc tiếp theo là người dùng duyệt trải nghiệm Guest/Focus và các quyết định MỞ-01/MỞ-05. Plan, Tasks và triển khai React chính thức bắt đầu sau mốc này.
