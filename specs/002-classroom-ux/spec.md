# Feature Specification · Studio giảng dạy và phòng học tương tác

**Task 05.1 · Thiết kế UI/UX đã duyệt · US9 tích hợp UI Foundation ngày 26/11/2026**
Nhánh `002-classroom-ux` dùng số hồ sơ Spec Kit. Feature soạn bài 002 trong lộ trình có phạm vi riêng.

## User Scenarios & Testing

### US1 · Vào lớp và khôi phục đúng người (P1)

Mở link hoặc quét QR dẫn tới lựa chọn Sinh viên (MSSV, họ tên) hoặc Guest (tên hiển thị). Máy chủ tương lai cấp một participantId theo phiên. Credential đã cấp cho phép tiếp tục trên cùng trình duyệt sau tải lại, mất kết nối hoặc rời phòng. Nhập lại tên hay MSSV đã đăng ký chỉ nhận thông báo trùng. Với phiên gắn lớp, nhập ít nhất ba ký tự MSSV để nhận tối đa sáu gợi ý từ danh sách của chính phiên. Chọn một gợi ý hoặc nhập đủ mã khớp chính xác để điền họ tên chỉ đọc, rồi nhấn Tham gia phòng. Sửa mã xóa ngay xác nhận cũ. Phòng mở dùng tên/MSSV tự khai. Chính sách phòng quyết định quyền vào dưới dạng Guest. Hai tab của một người đóng góp một đơn vị vào danh sách hiện diện. Hộp xác nhận Thoát phòng cho phép hủy hoặc rời phiên.

### US2 · Theo bài và xem lại (P1)

Header Guest chỉ có tên bài một dòng và biểu tượng thoát. Khi tập đã công bố là S1, S4 và S7, bấm Tiếp từ S1 tới S4. Khi giảng viên đổi slide, người Follow Live cập nhật, người Review giữ trang. Một nút LIVE hoặc Về LIVE hiện ở thanh công cụ ngay dưới slide. Settings, Hỏi đáp và kết quả mở/đóng giữ cách xem, vị trí và slide đang giảng. Focus giữ tỷ lệ, trạng thái và hỗ trợ bàn phím, cảm ứng, hai nút cạnh tự ẩn sau 1,5–2 giây. Tại điện thoại ưu tiên landscape và có hướng dẫn xoay bằng tay khi cần.

### US3 · Dùng tiện ích khi cần (P1)

Settings là popover desktop hoặc bottom sheet trên điện thoại. Người học mở lại QR, sao chép link, kiểm tra Host, thành viên, Chat và Quiz đã làm. Desktop có nút Chat giữa LIVE và Settings. Chat phòng và Hỏi riêng dùng hai thẻ. Panel cao bằng slide, vùng tin nhắn cuộn độc lập, ô soạn nằm đáy. Mobile mở Chat từ Settings và giữ nguyên Review khi đóng.

### US4 · Làm Quiz và xem lại kết quả (P1)

Giảng viên mở Quiz. Người đang theo bài có thể trả lời ngay tại vùng trình chiếu. Người đang Review hoặc Focus chỉ thấy lời mời. Tự chọn Tham gia mở lớp tương tác và đóng lại trở về cách xem trước đó. Lịch sử ghi thời điểm người học chọn tham gia hoặc bắt đầu trả lời. Biên nhận ghi thời điểm nộp riêng. Danh sách cho thấy tên, trạng thái, số câu, lựa chọn đã nộp và kết quả khi được phép. Sau khi được cấp quyền, người học xem điểm cá nhân, lựa chọn đã nộp, đáp án và giải thích của chính lượt đó.

### US5 · Điều phối và công bố (P1)

Presenter có slide hiện tại/kế, dàn ý, notes, QR, danh sách hiện diện, Hỏi đáp, Quiz, kết quả theo câu và người học. Tổng hợp lớp phân biệt người đã tham gia, người hoàn thành, bài làm từng người và phân bố A/B/C/D. Khi giảng viên cho phép, Projector độc lập hiển thị đề, câu hỏi đã bỏ định danh hoặc biểu đồ tổng hợp. Ba thao tác độc lập gồm công bố đáp án cá nhân, chiếu biểu đồ và chiếu Top 3/5. Mở thống kê riêng giữ nguyên nội dung đang chiếu.

Trên laptop, giảng viên theo dõi slide đang dạy cùng slide kế tiếp bên dưới các thẻ Phiên, Chat, Quiz ở cột phải. Có thể chọn Tiêu chuẩn, Tập trung hoặc Chuẩn bị, sau đó tự chia lại diện tích. Lần mở sau khôi phục lựa chọn trong giới hạn màn hình hiện tại. Xem trước slide hoặc QR là thao tác riêng của giảng viên.

### US6 · Chuẩn bị bài và lớp (P1)

Giảng viên vào thư viện bằng Login hiện hành. Có thể tạo mới, soạn thủ công, tạo từ chủ đề hoặc đề cương bằng AI, hoặc nhập PPTX. Xem và chấp nhận bản nháp trước khi thêm vào thư viện hoặc bài Working. Editor chung cung cấp canvas, dàn ý và ghi chú, hỗ trợ Undo/Redo, Preview, Save và Seal. Mở phiên dùng một snapshot Sealed. Tạo bản Working kế tiếp cho phép sửa trong khi phiên trước dùng phiên bản cũ.

### US7 · Danh sách lớp và kết quả buổi học (P1)

Giảng viên tạo lớp, duyệt tệp danh sách, kiểm tra từng dòng rồi xác nhận bổ sung sinh viên. Kết thúc buổi, giảng viên tìm phiên theo lớp và buổi học, xem từng Quiz hoặc tổng cả buổi. Thứ hạng dựa trên điểm, thời gian hoàn thành, thời điểm nhận hợp lệ rồi khóa ổn định. Điểm thưởng có cột riêng. [Kiến trúc UI, 35 mục và quyết định nghiệp vụ](product-design.md)

## Requirements

| ID | Điều kiện nghiệm thu | Tham chiếu |
|---|---|---|
| UX-01 | Header Guest có đúng tiêu đề một dòng và icon thoát có tên truy cập, xử lý ellipsis và xác nhận. | FR-08 |
| UX-02 | Toolbar một hàng chứa S hiện xem khi đủ chỗ, Previous/Next, 3 số mobile hoặc 5 số desktop khi đủ slide, LIVE duy nhất, Chat desktop, Settings, Focus. Bỏ các tab và nhãn phụ cũ. | BR-03–05, AC-09 |
| UX-03 | Tập công bố có thể rời rạc. Kiểm quyền đối với URL, API và sự kiện ở phía máy chủ. Giữ Review khi có sự kiện live, khi mở tiện ích hoặc sau nối lại. | BR-03–05, AC-09/10/16 |
| UX-04 | Focus 16:9, chạm nền chỉ hiện mũi tên, thao tác đặt lại 1,8 giây, khóa hai đầu, Esc/nút thoát, zoom. Thử khóa landscape khi API cho phép. | FR-08 |
| UX-05 | Danh sách hiện diện gộp theo danh tính, có Host, Sinh viên, Guest và trạng thái đang tải/trống/mất kết nối. Link/QR tới bước định danh và khôi phục theo credential. | MỞ-01, AC-08/13 |
| UX-06 | Chat phòng hỗ trợ tin mới, emoji, ghim, khóa và xóa theo vai trò. Hỏi riêng chỉ hiển thị cho người gửi và Host. Presenter có thể chủ động chiếu câu hỏi ẩn danh. | FR-10/11, BR-09/10 |
| UX-07 | Quiz Live trên vùng slide có chưa mở, mở, đang trả lời, đã nộp, đã đóng/chờ công bố và đã công bố. Quiz giữ nguyên tài liệu Slide JSON. | FR-09, BR-06/07 |
| UX-08 | Lịch sử chỉ đọc theo participantId và lượt Quiz. Cá nhân thấy danh sách tham gia và đáp án, giải thích của mình sau khi được công bố. Mỗi lượt/câu tính một lần nộp hợp lệ. | BR-06–08, MỞ-05 |
| UX-09 | Đúng, sai và tỷ lệ chính xác chỉ tính trên câu đã trả lời có quyền xem kết quả. Trường hợp mẫu số bằng 0 có trạng thái rõ ràng. | MỞ-05 |
| UX-10 | Presenter thấy tổng hợp toàn lớp và theo người có quyền; Projector chỉ đọc nội dung được chọn, giữ riêng notes, MSSV, đáp án cá nhân. | FR-06/07/12, BR-08 |
| UX-11 | Duyệt đủ 35 khả năng và đi xuyên 21 bước. Kiểm 1920×1080, 1440×900, 1366×768, 390×844, 320×568 và ngang 844×390. | Task 05.1 §19–21 |
| UX-12 | Dashboard có bốn đích, năm trạng thái thư viện. Các luồng soạn/AI/PPTX cùng đi vào Editor ngay trước khi mở phiên. | 002, 004, 005 |
| UX-13 | Tra lớp, bảo toàn MSSV và kết quả cũ, duyệt rồi xác nhận bản nhập hợp lệ. | Định danh 001 và yêu cầu lớp 05.1 |
| UX-14 | Giảng viên xem sĩ số đủ điều kiện, trực tuyến, đã tham gia, đã nộp, chưa nộp, tỷ lệ và biểu đồ từng câu. Top 3/5 và bảng đầy đủ có thứ tự xác định. | 003 |
| UX-15 | Lịch sử lưu lớp, bài, buổi, người, Quiz, trạng thái. Xem tổng buổi và từng Quiz, điểm thưởng riêng, có bản xem trước Export Excel. | 003 và Dashboard |
| UX-16 | Trong Editor của bản Working, nhấp một lần chọn đối tượng văn bản và hiện tay nắm. Nhấp đúp đặt con trỏ tại chữ. Có thể bôi đen, thay thế, nhập tiếng Việt và xuống dòng bằng Enter. Escape hoặc nhấp ra ngoài giữ nội dung vừa nhập. Ô Nội dung trong Thuộc tính đồng bộ hai chiều. Delete/Backspace sửa ký tự khi nhập. Delete xóa đối tượng khi đang chọn nó trên canvas. | US6 · Task 05.1, A4 |
| UX-17 | Header gộp phòng, số người và trạng thái. Tên bài, Mở Projector, Trước/Tiếp, Dàn ý, Notes, ba thẻ và preview nằm trong tầm thao tác. Dàn ý ẩn/hiện, Notes gập/mở và kéo cao. Preview 16:9 theo đúng thứ tự, có trạng thái cuối bài và xem lớn riêng. Phiên cho xem QR, sao chép link và chủ động chiếu QR. | US5 · FR-06/07/12, AC-08/09/10 |
| UX-18 | Kéo cạnh trái cột phải để đổi chiều rộng, kéo ranh giới hai panel phải để đổi tỷ lệ, nhấp đúp khôi phục tỷ lệ mặc định. Ba chế độ giữ nội dung, bản nháp Chat và trạng thái Quiz. Kích thước thủ công, Notes, Dàn ý và chế độ gần nhất được khôi phục theo viewport. | US5 · Task 05.1 Presenter §5–11 |
| UX-19 | Join dùng cùng thao tác trên điện thoại và máy tính. Gợi ý nổi ưu tiên đầu mã, hỗ trợ chạm một lần và phím mũi tên/Enter/Escape. Họ tên lấy từ danh sách lớp, nút tham gia cần MSSV hợp lệ. Phòng mở và Guest dùng chính sách định danh hiện có. | US1 · MỞ-01, AC-08/13 · Task 05.1 Join |

### Key Entities

Phiên, Host, participantId, credential khôi phục, tập hiện diện, tập slide được công bố, con trỏ Review theo tab, lượt Quiz, biên nhận nộp, quyết định cho học viên xem, nội dung được chọn cho Projector.

### Edge Cases

Một slide công bố, hai biên, tiêu đề dài, hai tab cùng người, đăng ký trùng, số người đang thay đổi, mất mạng khi soạn, gửi lại bài sau mất ACK, thu quyền xem sau công bố, chưa có bài cá nhân, câu có 0 lượt, Quiz mở trong Focus hoặc Review, trình duyệt thiếu Fullscreen hoặc từ chối khóa hướng.

## Success Criteria

- SC-01. Mỗi viewport hiển thị header và toolbar một hàng, đủ số nút, nội dung không tràn ngang, slide đúng 16:9.
- SC-02. Mở, đóng Settings, Chat, lịch sử cá nhân và Quiz khi ở Review trả về đúng slide. Đóng Hỏi đáp trên desktop tăng chiều rộng slide.
- SC-03. Hai tab một người, rời tab cuối và khôi phục có số đếm đúng. Hai tên trùng không cho chiếm định danh.
- SC-04. Mỗi câu có bốn lựa chọn với số lượt và tỷ lệ dùng mẫu số của chính câu. Nộp lặp giữ một biên nhận. Lịch sử cá nhân, thống kê giảng viên và cảnh Projector tuân theo quyền riêng.
- SC-05. Người duyệt có thể mở trực tiếp mỗi trạng thái, thử trường hợp thiếu API, xem ảnh và số đo trước khi quyết định triển khai.

- SC-06. Demo import đúng 50 sinh viên, tạo bài, soạn thêm bằng AI/PPTX, duyệt, niêm phong, mở phiên, dạy, thu Quiz rồi truy lại kết quả đúng phiên.
- SC-07. Ở 1366×768, dàn ý, canvas và thuộc tính tách biệt. Điện thoại thấy thông báo phạm vi khi vào không gian giảng viên.
- SC-08. Ở 1366×768 và 1920×1080, khi chuyển từ chọn sang nhập, khung chữ giữ nguyên vị trí, kích thước, định dạng và tỷ lệ slide 16:9. Nội dung dài cuộn trong khung nhập. Một lượt sửa tạo một bước Undo/Redo, tiếp nối lịch sử thêm, di chuyển, đổi kích thước và xóa. Kéo đối tượng hoặc tay nắm chỉ thay đổi hình học.

- SC-09. Ở 1280×720, 1366×768, 1440×900 và 1920×1080, cả ba chế độ dùng được trong một viewport. Sau khi kéo thật, các vùng điều khiển vẫn tiếp cận được, slide và preview giữ 16:9 và cuộn nội bộ. Mở preview, QR và ghi chú giữ nguyên slide công bố, con trỏ Guest và nội dung Projector. Tải lại và thu nhỏ cửa sổ vẫn hiển thị đầy đủ các khu vực.

- SC-10. Trên 1366×768, 1440×900, 390×844, 320×568 và điện thoại ngang, cập nhật gợi ý giữ nguyên ô nhập, focus, caret, giá trị đang soạn và chiều cao form. Khoảng nhìn thu hẹp vẫn cho truy cập gợi ý. Có trạng thái đang tải, trống, lỗi và mất kết nối. Tên cũ được xóa khi thay mã, đăng ký và khôi phục vẫn tuân theo phạm vi phiên. Kết luận về bàn phím hệ điều hành cần đối chiếu trên điện thoại thật.

## Assumptions

- Trong bản tinh chỉnh, tổng hiện diện gồm Host và các người học đang có mặt. Projector độc lập và các kết nối bổ sung của cùng người không tăng số đếm. Người học thấy MSSV rút gọn của bạn học. Presenter thấy MSSV đủ.
- Một người được tính là đã tham gia khi chọn Tham gia hoặc bắt đầu trả lời. Một Quiz hoàn thành khi biên nhận đã ghi đủ các câu bắt buộc. Tỷ lệ hoàn thành lớp dùng số người học đủ điều kiện trong phiên, loại Host. Độ chính xác cá nhân dùng các câu đã chấm được phép xem.
- Các fixture trong trình duyệt phục vụ duyệt UX. Bảo mật kết quả thật, uniqueness và idempotency thuộc hợp đồng Nest/PostgreSQL trong Feature 001/003 sau duyệt. Quyết định MỞ-01 và MỞ-05 cho vòng UX nằm trong hồ sơ toàn sản phẩm.
- [SRS](../../docs/01-SRS.md) · [Architecture](../../docs/02-Technical-Architecture-and-Reuse-Assessment.md) · [Constitution](../../.specify/memory/constitution.md) · [Feature 001](../001-live-slide-session/spec.md) · [Design system](design-system.md) · [Bằng chứng duyệt](review.md)

## US8 · UI Foundation kết nối phiên thật (P1)

Ngày 25/11/2026 người dùng duyệt chuyển các màn lớp học sang React. Các story US1–US7 và SC-01–10 vẫn mô tả bản thiết kế toàn sản phẩm. US8 là phạm vi sản xuất của đợt này trên nhánh hiện hành.

- UF-01. Giảng viên đăng nhập qua màn hiện tại, thấy đúng các bài của mình từ thư viện, có thể tìm bài và mở phiên. Khi một chức năng thiếu dịch vụ, giao diện cho biết trạng thái. Danh sách trống và lỗi có phản hồi riêng.
- UF-02. Trong Presenter, slide hiện tại và kế tiếp giữ 16:9. Dàn ý, điều khiển trước/sau, ghi chú, QR của phiên và ba thẻ Phiên/Chat/Quiz cùng nằm trong viewport 1366×768. Ba chế độ, kéo các thanh chia, ẩn dàn ý, thu gọn ghi chú và xem lớn preview chỉ thay đổi màn giảng viên.
- UF-03. Sau khi chọn Guest và xác nhận tham gia qua lời mời thật, người học thấy slide trực tiếp. Chọn một slide đã công bố để Review, kể cả khi các số không liên tiếp. Reload và reconnect giữ con trỏ Review theo tab. Về LIVE và Focus cùng dùng con trỏ này. Header một dòng, thanh điều khiển hiện tối đa năm số trên desktop và ba trên mobile. Settings dùng popover/sheet và mở lại QR/link lời mời.
- UF-04. Join có lựa chọn Sinh viên và Guest. Ô MSSV giữ focus, caret và hỗ trợ IME. Adapter tra theo phiên cung cấp tối đa sáu gợi ý từ ba ký tự, chọn điền họ tên. Khi chưa có nguồn được cấp quyền, hiển thị trạng thái chưa khả dụng và chỉ cho tham gia Guest.
- UF-05. Projector dùng vé một lần, chỉ hiện slide thật và QR theo điều khiển của Presenter. Notes và slide kế tiếp chỉ thuộc Presenter.
- UF-06. Nút, trường nhập, card, dialog, popover, sheet, bảng, điều hướng và trạng thái dùng chung token của bản duyệt. Bộ phản ứng nhanh gồm đúng 👍 ❤️ 😂 😮 👏. Khi Feature 003 cung cấp hành vi thật, từng nút chỉ hiển thị emoji, có tên truy cập, nằm gọn trong vùng phản ứng và tôn trọng giảm chuyển động.
- UF-07. Phiên thật giữ trạng thái sau khi Nest khởi động lại với cùng PostgreSQL. Kiểm tra quyền đọc, idempotency và đồng bộ nhiều vai bằng bộ hồi quy 001, cùng kiểm tra TypeScript, Next export, ảnh Playwright desktop/mobile và lỗi JavaScript.
- Ngoài đợt này có Editor chuyên sâu (Feature 002), roster/định danh, tương tác lớp học (Feature 003), AI, nhập PPTX/Excel và chấm điểm. Hợp đồng Slide JSON và bộ dữ liệu 001 là baseline.

Nghiệm thu bằng việc mở Dashboard, Presenter, Projector và hai Guest trên bản Next thực, đối chiếu thư viện với API và duy trì Review khi giảng viên đổi slide, tải lại trang, mất kết nối rồi vào lại. Chụp ảnh từ luồng này với PostgreSQL cách ly.

## US9 · Chuyển trực tiếp thiết kế đã duyệt sang ứng dụng

Ngày 26/11/2026 thay đổi quyết định của US8 về dữ liệu DEV và renderer. Giữ bốn bài mẫu đúng tên, chủ đề, số slide, nội dung và trạng thái từ prototype. Khám phá Hệ Mặt Trời dùng từng lớp DOM của bố cục thiên văn. Ba bài khác dùng bố cục sheet theo chủ đề. Cả hai đọc dữ liệu PostgreSQL. Slide v1 và TicketBox tiếp tục hoạt động. Thư viện, bố cục Presenter, Join, Guest và Projector lấy markup/CSS/assets từ Task 05.1. Bài Working xem trước được cho chủ sở hữu. Chỉ revision Sealed được mở phiên. Chỉ hiện các chức năng có dịch vụ thật. Tiêu chí nghiệm thu gồm seed lặp, quyền theo vai, hình ảnh và số đo cặp cùng nội dung/viewport/trạng thái.

## Bổ sung từ Cycles 1–7 · Các viewport Desktop và mobile

Dashboard, Lớp học, Presenter, báo cáo và Editor thích ứng trên cửa sổ hẹp và khi zoom. Guest ưu tiên đọc slide, điều khiển không che nội dung. Presenter vẫn có nav bàn phím và focus; không mở thêm kênh UI riêng.
