# Orbit · Bàn giao sửa UI/UX Feature 006

Ngày 27/11/2026. DEV phục vụ trên cổng 4100 với `--no-seed`. Buổi dạy nghiệm thu dùng một bài và một lớp mới. Có thể mở lại kết quả sau khi đăng nhập. [Dashboard DEV](http://localhost:4100/) · [Bài giảng đã niêm phong](http://localhost:4100/editor/?deck=4065652c-79f6-448c-9755-edccd3ea525f) · [Kết quả buổi dạy](http://localhost:4100/?section=results&session=3d2dbbb6-bc27-462c-8c8a-b0c88493c590)

## Tám lỗi và kết quả đối chiếu

| Vị trí | Nguyên nhân đã xác định | Sau khi sửa và kiểm tra trên Chrome |
| --- | --- | --- |
| Dashboard | Bìa sinh từ tên bài và bìa dùng Shared Renderer chiếm chiều cao khác nhau. Dòng nút phụ thuộc chiều cao phần trên. Một số bìa cũ dùng Georgia và khoảng cách chữ quá chặt dù chuỗi gốc đã ở NFC. Grid và List đặt tên thao tác khác nhau. | Cùng bộ **Chỉnh sửa / Xem trước / Mở phiên**. Với Canvas v3, bìa dùng nội dung công khai của slide đầu. Bìa cũ dùng khung 16∶9 và phông serif có dấu tiếng Việt. Tên dài giới hạn hai dòng và có thể đọc đầy đủ. Ở 1366×768, ba bìa hàng đầu đều 347×195 px, ba card cao 344 px và hàng nút cùng bắt đầu ở y = 471 px. Trước đó bìa thứ ba chỉ cao 142 px, hàng nút lệch 54 px. |
| Editor | Ba trường hợp cùng có vẻ như bị khóa. Sealed chỉ đọc, vùng chữ của mẫu cũ thiếu cách chọn rõ ràng, còn các lớp Canvas nhập từ PowerPoint có thể chồng lên nhau. Sự kiện kết thúc kéo cũng có thể kết thúc lượt sửa dù người dùng chỉ đang nhập chữ. | Editor giải thích Sealed và cho tạo Working. Có thể nhấp để chọn vùng chữ theo mẫu, nhấp đúp hoặc nhấn Enter để nhập. Panel phân biệt chữ, ảnh và họa tiết cố định, đồng thời cho chọn đối tượng nằm bên dưới. Trên bài DEV kết hợp, đã trực tiếp sửa chữ, kéo, đổi kích thước và màu, xóa, hoàn tác, làm lại, lưu và tải lại. Bản sao TicketBox và bài thiên văn giữ bố cục qua adapter. |
| Dàn ý Presenter | Số và tiêu đề cùng chịu co chiều rộng và ngắt dòng. Chrome đo được hai dòng cho số thứ tự. | Dành một cột cho số, cho phép tiêu đề xuống dòng trong cột riêng. Tại cả bốn viewport trong bảng dưới, toàn bộ số đo trên DEV đều nằm trên một dòng. |
| Xem lớn slide kế tiếp | Quy tắc `max-width` chung của dialog giữ vùng slide ở 380 px kể cả khi cột preview đã rộng hơn. | Dialog có kích thước riêng và vẫn dùng Shared Renderer. Ở 1920×1080 với cột phải kéo tối đa, slide lớn rộng 1.677 px, preview rộng 583 px. Đã đóng bằng cả nút và Escape. Trên DEV, mã slide LIVE, phiên bản điều khiển, revision Presenter và trạng thái QR khớp trước/sau khi xem. |
| Thống kê riêng | Dialog báo cáo cũng bị giới hạn 430 px. Báo cáo dùng số mặc định trong một số trường hợp chưa có lượt hoặc chưa lưu số người trực tuyến khi đóng. | Trên 1366×768, báo cáo rộng 1.160 px, hai bộ lọc thẳng hàng, chín ô cao cùng 80 px. Biểu đồ và xếp hạng nằm cạnh nhau, bảng chi tiết dùng hết chiều ngang bên dưới. Nội dung cuộn bên trong, phần chứa có độ tràn ngang và dọc bằng 0. Hiển thị riêng “Chưa mở Quiz”, “Không gắn lớp”, “Chưa ghi nhận” và số 0 thực tế. Projector tiếp tục hiển thị nội dung giảng viên đã chọn. |
| Sau khi nộp Quiz | Giao diện còn chọn lượt theo trạng thái đang mở sau khi người học đã có biên nhận. Màn thành công và lịch sử cũng để lộ mã biên nhận. | Sau xác nhận của backend, người học thấy **Đã nộp bài thành công** và nút **Trở về slide**. Lượt đã nộp được loại khỏi lời mời và form theo biên nhận. Đã kiểm tra tải lại, nối lại, Review, Focus, lời mời lượt kế tiếp và kết quả cá nhân khi giảng viên công bố. |
| Giới hạn gửi Chat | Frontend đưa số giây do Nest trả về vào một chuỗi lỗi tĩnh. Chuỗi không cập nhật và không lưu đầy đủ ý định của thao tác thất bại. | Với HTTP 429 thật, Chat tính thời điểm hết hạn từ `retryAfterSeconds` theo nhóm lệnh. Đã đổi tab, đóng/mở Chat, ngắt/nối mạng và tiếp tục gõ. Hết hạn, thông báo tự mất và nút gửi hoạt động. Khi bấm gửi lại, hai yêu cầu dùng cùng mã giao dịch và PostgreSQL chỉ có một tin đã gửi, bản nháp mới vẫn còn. [Kịch bản Chrome](../../tests/discussion-browser.mjs) |
| Biểu cảm Chat | Hàng phản ứng cho slide dùng chung không gian với composer. Tin nhắn chỉ hỗ trợ bộ biểu cảm cũ. | Mỗi tin có bảng chọn **👍 ❤️ 😂 😮 👏** riêng. Biểu cảm hiện số lượt ngay dưới tin, biến mất ở số 0, đồng bộ bằng Socket.IO và giữ phạm vi của Hỏi riêng. Đã kiểm tra bật và gỡ trên đúng tin, rê chuột, bàn phím và chạm. Migration 008 mở rộng ràng buộc hợp lệ, giữ biểu cảm 💡 lịch sử. |

### Kích thước vùng trình chiếu thực tế

Đơn vị px, làm tròn từ khung của chính slide trong Chrome. Ở bản cũ, vùng Xem lớn chỉ rộng 380 px trên cả bốn màn hình.

| Viewport | Preview ở cột phải | Slide trong Xem lớn |
| --- | ---: | ---: |
| 1280×720 | 251 | 1.075×605 |
| 1366×768 | 268 | 1.155×650 |
| 1440×900 | 283 | 1.296×729 |
| 1920×1080 | 352 | 1.677×943 |

## Buổi dạy trên DEV

- Chrome đi từ Dashboard qua Gemini thật, nhận HTTP 200 với hai slide mẫu Học thuật. Giảng viên duyệt bản nháp, mở Editor rồi nhập thêm ba trang từ tệp PowerPoint. Cảnh báo đối tượng phức tạp xuất hiện ở bước xem trước. Đã lưu và tải lại nội dung chỉnh trực tiếp trên cả slide AI lẫn slide nhập.
- Giảng viên niêm phong bài năm slide, tạo lớp ba sinh viên bằng CSV và mở phiên gắn lớp. Hai sinh viên vào bằng MSSV, một Guest tham gia tự do. Ba hồ sơ trình duyệt độc lập đã dùng Chat, Hỏi riêng, Review hoặc Focus. Giảng viên mở Projector, chiếu QR, tạo và duyệt Quiz, chiếu câu hỏi, công bố kết quả rồi kết thúc phiên. Câu hỏi riêng chỉ xuất hiện với người hỏi và giảng viên.
- Báo cáo ghi **3 sinh viên trong lớp, 3 người trực tuyến, 4 người đủ điều kiện, 3 đã nộp và 1 chưa nộp**. Người đủ điều kiện gồm cả sinh viên trong danh sách vắng mặt và Guest đã vào. Điểm tự động lần lượt là **4/4, 1/4, 0/4**. Khoản thưởng 5 điểm được ghi riêng. Đã mở lịch sử và đọc lại tệp Excel sáu trang tính, đối chiếu các dòng điểm, trạng thái và MSSV có số 0 đầu. [Kết quả DEV](http://localhost:4100/?section=results&session=3d2dbbb6-bc27-462c-8c8a-b0c88493c590)

## Các lỗi phát hiện khi sử dụng

- Ở độ rộng 390 px, vị trí cuộn của câu hỏi cuối làm khuất phần đầu thông báo nộp bài. Chuyển vùng cuộn vào nội dung Quiz và dành riêng chỗ cho trạng thái nộp cùng nút trở về.
- Ở Focus dọc, mũi tên lật trang đè lên chữ đầu của tiêu đề TicketBox. Đưa hai nút xuống khoảng trống dưới slide.
- Preview PowerPoint trước đây cũng chỉ rộng 430 px. Bản mới đạt 775 px tại 1366×768. Người dùng thấy cảnh báo chuyển đổi và có thể chọn từng trang để xem trước khi chấp nhận.
- Báo cáo đã dành hết chiều ngang cho bảng điểm, giữ bộ lọc và nút xuất dễ tìm. Tên Guest hiển thị bằng bí danh ổn định thay cho đoạn đầu UUID. Chỉ số trực tuyến lịch sử dùng số đã ghi tại thời điểm đóng.

## Phạm vi kiểm chứng và dữ liệu

- Sau khi cập nhật DEV, Chrome đối chiếu trang HTML, 10 tệp JavaScript và 4 stylesheet của Dashboard với bản xuất trên đĩa. Trang kết quả của phiên đã kết thúc mở lại đúng bốn người, lọc MSSV ra đúng một dòng và hiển thị khoản thưởng 5 điểm trong chi tiết cá nhân. API health trả HTTP 200.
- Đã mở Dashboard Grid/List và menu chi tiết, Editor, quản lý Quiz, Gemini, Import PowerPoint, Lớp học, danh sách và nhập roster, Presenter với ba bố cục và ghi chú, Join sinh viên/Guest, Guest desktop/mobile, Cài đặt, Chat, Hỏi riêng, Review, Focus, Projector, QR, Báo cáo và Lịch sử. Hồi quy Chrome còn kiểm thư viện rỗng, tên dài có dấu, ảnh slide riêng theo vai trò, dùng bàn phím và lỗi mạng.
- Bộ hồi quy theo phạm vi đạt **11/11 kịch bản Chrome, 5/5 test Node và 3/3 test Python**. Kiểm tra Chat và Quiz sau restart Nest dùng cùng cụm PostgreSQL cách ly. Bản build gồm Shared Renderer, NestJS và Next.js với TypeScript. Luồng DEV ở trên dùng Gemini thật.
- Trên bản web bàn giao, **5/5 kịch bản Chrome chạy lại đều đạt**. Đã đo đủ các mục 01–10 của bài Hệ Mặt Trời khi kéo cột phải đến hai giới hạn. Ở 320×568 và 390×844, các nút lật trang Focus nằm ngoài slide và tách khỏi nút LIVE. Đã thử mở biểu cảm bằng hover và bàn phím, ngắt kết nối khi ngừng chiếu câu hỏi riêng, gửi lại đúng thao tác, chuyển LIVE → Review sau khi nộp, nhận Quiz mới và xem báo cáo trước khi có lượt.
- Dấu băm của 737/738 dòng có trước đợt sửa khớp nguyên dòng trên 38 bảng. Dòng còn lại là một phiên vẫn Active. So khớp lại giá trị trước đây xác nhận đúng bốn bộ đếm phiên tăng tương ứng bốn biên nhận chuyển trang **2 → 1 → 2 → 1**. Slide hiện tại, QR, trạng thái và tất cả trường khác của phiên khớp mốc đầu. Cả 11 bài, 11 revision, 63 slide, 11 bài nộp, 21 câu trả lời và mọi reaction cũ đều khớp nguyên dòng.

## Giới hạn còn lại

Bản Sealed được chỉnh tiếp qua bản Working. Trên các mẫu có khung cố định, người dùng chỉnh được chữ trong vùng mẫu. Thành phần trang trí theo mẫu giữ bố cục của mẫu. Chữ nằm trong ảnh PowerPoint vẫn là ảnh. Import báo các đối tượng phức tạp chưa hỗ trợ như biểu đồ hoặc SmartArt. Số người trực tuyến của một lượt cũ có thể hiện “Chưa ghi nhận” nếu lượt ấy thiếu dữ liệu tại thời điểm đóng. Kiểm tra điện thoại dùng Chrome với viewport và thao tác chạm mô phỏng trên Windows.

## Các phần mã chính

| Phần | Nguồn |
| --- | --- |
| Dashboard, bìa và Presenter | [Dashboard](../../apps/web/app/foundation/dashboard.tsx), [component dùng chung](../../apps/web/app/foundation/ui.tsx), [Presenter](../../apps/web/app/foundation/presenter.tsx), [CSS phòng học](../../apps/web/app/foundation/rooms.css), [hình bìa từ revision](../../apps/api/src/session.ts) |
| Editor và nhập bài | [Canvas](../../apps/web/app/editor/canvas.tsx), [thuộc tính](../../apps/web/app/editor/properties.tsx), [trang Editor](../../apps/web/app/editor/page.tsx), [mô hình chỉnh sửa](../../apps/web/app/editor/model.ts), [CSS Editor](../../apps/web/app/editor/editor.css), [CSS nhập bài](../../apps/web/app/intake/intake.css) |
| Quiz và Projector | [Quiz người học](../../apps/web/app/quiz/guest.tsx), [phòng Guest](../../apps/web/app/guest/room.tsx), [điều khiển Quiz](../../apps/web/app/quiz/host.tsx), [báo cáo](../../apps/web/app/quiz/report.tsx), [CSS Quiz](../../apps/web/app/quiz/quiz.css), [thống kê máy chủ](../../apps/api/src/quiz-reports.ts), [Projector](../../apps/web/app/screen/page.tsx) |
| Chat và biểu cảm | [Trạng thái gửi lại](../../apps/web/app/foundation/use-discussion.ts), [giao diện tin nhắn](../../apps/web/app/foundation/chat.tsx), [CSS Chat](../../apps/web/app/foundation/discussion.css), [hợp đồng biểu cảm](../../packages/slides/src/discussion.ts), [lệnh](../../apps/api/src/discussion-command.ts), [đọc thảo luận](../../apps/api/src/discussion.ts), [bí danh Guest](../../apps/api/src/identity.ts), [migration 008](../../db/migrations/008_message_reactions.sql) |

## Bổ sung sau khi sử dụng thực tế · 28/11/2026

| Khu vực | Nguyên nhân | Thay đổi trong đợt này |
| --- | --- | --- |
| Viewer | Các nút tiện ích dùng kích thước theo nhãn. Phần thành viên dùng placeholder dù máy chủ đã ghi nhận người tham gia. | Grid thống nhất kích thước nút. Thành viên hiển thị tổng số người đã vào phiên. QR, link và thao tác sao chép được nhóm cùng nhau. Các file liên quan là `apps/web/app/guest/room.tsx`, `apps/web/app/foundation/rooms.css`, `apps/api/src/discussion.ts` và `packages/slides/src/discussion.ts`. |
| Presenter | Vùng ghi chú là đoạn văn chỉ đọc. Giá trị duy nhất đến từ slide Sealed. | `foundation/session-notes.tsx` và `foundation/presenter.tsx` trong `apps/web/app/` cho phép sửa tại chỗ, tự lưu và thử lại. `apps/api/src/session.ts`, `authoring-http.ts` và `main.ts` trong cùng thư mục xử lý phạm vi phiên, quyền và kích thước nội dung. |
| Chat | Textarea dùng hành vi Enter mặc định của trình duyệt. | `apps/web/app/foundation/chat.tsx` nối Enter vào form gửi hiện có và giữ thao tác Shift + Enter, IME và nút gửi. `use-discussion.ts` giữ ô trả lời riêng mở để tiếp tục nhập khi gửi thành công. |
| Thư viện | Thiếu API xóa và menu trong List. Báo cáo lịch sử cần liên kết đến bài giảng, còn ảnh tải lên thuộc bài giảng. | Dashboard và List dùng chung xác nhận. Các file giao diện trong `apps/web/app/` gồm `foundation/dashboard.tsx`, `foundation/icons.tsx`, `page.tsx`, `lib.tsx`. Các file backend trong `apps/api/src/` gồm `authoring.ts`, `authoring-http.ts`, `session.ts`, `quiz-reports.ts`. |

Migration [009_session_notes_and_history.sql](../../db/migrations/009_session_notes_and_history.sql) bổ sung ghi chú riêng cho mỗi phiên và slide. Khi chủ sở hữu xác nhận xóa, transaction giữ revision đã được phiên sử dụng và lưu từng ảnh cần cho lịch sử một lần. Bản ghi thư viện, bản nháp và tài nguyên chỉ thuộc bài đã xóa được dọn trong cùng transaction.

Bộ kiểm thử mục tiêu chạy bằng `node scripts/verify.mjs followup` trên bản đã build. API nằm trong `tests/authoring-api.test.mjs`. Các luồng Chrome nằm trong `tests/classroom.spec.mjs`, `tests/discussion-browser.mjs`, `tests/quiz-browser.mjs` và `tests/quiz.spec.mjs`. Các bài dùng để thử xóa nằm trong PostgreSQL cách ly.
