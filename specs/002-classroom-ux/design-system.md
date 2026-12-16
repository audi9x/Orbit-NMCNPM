# Design system · Phòng học tương tác

Bản duyệt ngày 25/11/2026 dùng phong cách Modern EdTech SaaS và Glassmorphism cho công cụ lớp học. Slide chiếm vùng lớn nhất. Các thao tác thường dùng nằm trong tầm nhìn; các tiện ích truy cập qua Settings. [Danh mục mockup](http://127.0.0.1:4173/review.html) · [Đặc tả](spec.md) · [Bằng chứng kiểm thử](review.md)

## Màu, chữ và bề mặt

| Vai trò | Giá trị | Cách dùng |
|---|---|---|
| Chữ chính / phụ | `#202035` / `#595B73` | Tương phản chữ chính trên nền `#F5F5FA` là 14,65∶1. Chữ phụ trên trắng đạt 6,63∶1. |
| Thao tác, lựa chọn hiện tại | `#6047C8`, `#47319E`, nền `#EEEAFA` | Nút chính trắng trên tím đạt 6,50∶1. Số slide được chọn có nền và viền. |
| LIVE | `#126747` trên `#E4F3E9` | Một nút kèm chấm và chữ. Tương phản 5,99∶1. Khi Review, Về LIVE kèm số slide đang giảng. |
| Nền và panel | Gradient tím nhạt/xám xanh, viền `#DFDEEA` | Toolbar trắng 86%. Sheet trên điện thoại có nền gần đục. Blur 6 px áp dụng cho điều khiển Focus. |
| Slide | `#121624`, chữ `#FCF9F2` | Nền đục, ảnh và chữ sắc nét trong khung 16:9. Tỷ lệ tương phản hai màu gốc là 17,13∶1. |
| Lỗi / chờ | `#9A2443` và nhãn bằng chữ | Báo lỗi ở form, giữ bản nháp khi mất mạng, báo gửi thành công bằng vùng trạng thái. |

Giao diện dùng Inter, Segoe UI và phông hệ thống cục bộ. Georgia dùng cho tựa bài thiên văn. Tiêu đề header Guest 16–23 px, số slide dùng chữ số cùng độ rộng, nội dung panel 13–16 px. Lưới khoảng cách 4/8/12/16/24/32 px. Bề mặt bo 9–18 px, bóng nhẹ tập trung ở popover và sheet.

## Bố cục và tương tác

| Thành phần | Desktop | Mobile |
|---|---|---|
| Header Guest | Tên bài bên trái và icon thoát bên phải, cao 52 px. Tiêu đề dài cắt bằng ellipsis. | Một hàng 48 px ở dọc, 39 px ở ngang. Icon có tên truy cập và mở xác nhận thoát. |
| Slide và điều hướng | Slide mở rộng theo chiều rộng và chiều cao khả dụng. Bên dưới có S đang xem, hai mũi tên, năm số khi đủ slide, LIVE/Về LIVE, Chat, Settings và Focus. | Tối đa ba số. Ở 320 px bỏ nhãn S riêng và biểu tượng mũi tên trang trí trong Về LIVE. Vùng nhấn nút số cao 42 px ở dọc. |
| Settings | Popover neo cạnh bánh răng. Danh sách thành viên, lịch sử và kết quả mở trong cửa sổ rộng có Quay lại và Đóng. | Bottom sheet có tay nắm, cuộn nội dung, hỗ trợ vùng an toàn. |
| Chat | Hai thẻ Chat phòng và Hỏi riêng. Panel cao bằng vùng slide thực, list tin cuộn, composer ở đáy. Tin nhắn có người gửi, giờ, reaction và quyền điều tiết. | Truy cập từ Settings, đóng sheet trả về con trỏ cũ. |
| Quiz Live | Lớp tương tác nằm trong vùng trình chiếu. Các lựa chọn, nộp bài, biên nhận và kết quả dùng chung một vị trí. | Vùng Quiz tăng chiều cao để có chỗ cho câu hỏi và nút nộp. Đóng Quiz trả về slide trước. |
| Quiz đã làm | Lịch sử theo từng lượt cá nhân. Giờ tham gia và biên nhận nộp riêng biệt. Hiện điểm, đáp án, giải thích khi Presenter cấp quyền. | Cùng thông tin trong sheet cuộn, chuyển câu bằng hai nút cạnh. |
| Focus | Giữ 16:9, Esc, phím trái/phải, phóng to. Chạm nền làm hiện hai mũi tên cạnh trong 1,8 giây. | Cảm ứng, thử fullscreen rồi khóa ngang khi API cho phép. Nếu thiếu API hoặc yêu cầu bị từ chối, viewport vẫn mở Focus và hiện hướng dẫn xoay tay ở dọc. Nút thoát luôn có thể tiếp cận. |
| Presenter và Projector | Presenter có ba chế độ chia cột, thanh điều hướng slide cố định trong khung và preview riêng bên phải. Ghi chú và Dàn ý thu gọn độc lập. Projector có layout riêng, hiển thị slide hoặc nội dung giảng viên đã chọn. | Presenter hiển thị thông báo cần máy tính. Projector vẫn là màn chỉ đọc. |

Điều khiển có focus ring, tên truy cập và trạng thái disabled. Nút số hiện tại dùng `aria-current`. Nút Chat dùng tên truy cập và trạng thái mở. Khi mở sheet, phím Tab đi trong sheet, Esc đóng và trả focus về nút mở. Đáp án đúng và lựa chọn cá nhân có nhãn chữ cạnh thanh, kể cả khi màu khó phân biệt. [Nguồn kiểu và bố cục Guest](prototype/guest.css)

## Tra MSSV ở màn Join

Trên máy tính và điện thoại, ô MSSV của phiên gắn lớp nhận gợi ý từ ký tự thứ ba. Mỗi dòng ghi mã và họ tên, cao ít nhất 44 px. Danh sách có tối đa sáu kết quả, ưu tiên mã bắt đầu bằng chuỗi nhập. Người dùng chạm một lần hoặc dùng mũi tên rồi Enter để chọn. Escape đóng danh sách. Khớp chính xác điền tên ngay. Nút **Tham gia phòng** là bước đăng ký riêng.

Dropdown có cùng chiều rộng với input, nổi dưới trường và cuộn bên trong. Khi bàn phím chừa quá ít chỗ bên dưới, dropdown có thể mở lên trên. Vị trí và chiều cao theo phần viewport đang nhìn thấy. Trường họ tên giữ chỗ, ở chế độ chỉ đọc và có nhãn **Thông tin từ danh sách lớp**. Sửa MSSV xóa tên và dấu xác nhận cũ ngay.

Trong lúc gõ, ô MSSV giữ cùng phần tử DOM và giữ quyền điều khiển caret cho trình duyệt. Đợi kết thúc composition để lọc chữ ghép. Cập nhật trạng thái phiên và thay đổi chiều cao viewport chỉ làm mới dữ liệu hoặc vị trí cần thiết. Đồng bộ trạng thái bàn phím hệ điều hành cần được thử riêng trên thiết bị thật. [Mở Join mẫu K24](http://127.0.0.1:4173/?view=join&session=demo-join-k24)

## Studio giảng viên

Dashboard dùng sidebar bốn đích. Với laptop, thư viện xếp ba thẻ mỗi hàng. Tên, số slide, ngày cập nhật và trạng thái nằm cùng thẻ. Tạo bài là nút chính, hai cách nhập nội dung đứng cạnh. Editor dành chiều rộng còn lại cho canvas 16:9 giữa hai panel thu gọn. Bảng điểm dùng tiêu đề cột cố định khi cuộn. Ở cỡ điện thoại, Dashboard, Editor và Presenter hiển thị hướng dẫn mở trên máy tính.

Các nút hành động dùng chiều cao 36–42 px, ô nhập và bảng có viền rõ, hộp thoại hành động có nút đóng và hỗ trợ Escape. Màu trạng thái đi kèm nhãn Working/Sealed. Màu accent, chữ, viền và nền Studio lấy từ token gốc. Ảnh bìa môn học dùng lại palette và đồ họa trong canvas. Projector ưu tiên nền phẳng, cỡ chữ theo màn hình và tương phản cao. [Kiểu Studio](prototype/product.css) · [Chat và Presenter](prototype/interaction.css) · [Bản đồ component](product-design.md)

### Không gian Presenter

Chiều cao bàn dạy bằng viewport. Header phòng cao 48 px, hàng tên bài chứa các chế độ bố cục. Mỗi slide nằm trọn trong khung 16:9 và co theo cạnh chạm giới hạn trước. Giới hạn cột phải được tính sau khi dành chỗ cho cột giữa và Dàn ý. Preview dừng mở rộng khi đã vừa chiều ngang. Muốn xem lớn hơn, giảng viên có thể kéo rộng cột hoặc mở hộp thoại.

Vùng bắt kéo rộng 12 px. Khi nhận focus, thanh chia cho biết hướng và kích thước hiện tại. Phím mũi tên dịch 12 px theo hướng kéo, Home/End tới hai biên, nhấp đúp trả về mặc định của chế độ. Notes thu gọn còn hàng tiêu đề 37 px. Trong phòng, danh sách chỉ cuộn bên trong panel của nó. Ô soạn Chat và ba thẻ luôn có chỗ riêng. [Kiểu Presenter](prototype/interaction.css) · [Thao tác bố cục](prototype/presenter-workspace.js)

## Tích hợp React sau khi duyệt

| Nhóm | Component dự kiến | Ranh giới nghiệp vụ |
|---|---|---|
| Trình chiếu | GuestRoom, GuestHeader, SlideToolbar, FocusStage | Lấy snapshot được cấp quyền từ Feature 001, tái sử dụng Shared Slide JSON Renderer. Một con trỏ Review theo tab dùng cho cả màn thường và Focus. |
| Tiện ích và danh tính | RoomSettings, ParticipantList, JoinIdentityForm | Dùng cùng mô hình cho popover và sheet. Feature 001 cần migration tương thích participant cũ, hai ràng buộc duy nhất theo phiên, token khôi phục và danh sách hiện diện đúng quyền. |
| Q&A và Quiz | PrivateQuestions, LiveQuizOverlay, QuizHistory, PersonalResults, QuestionChart | Feature 003 trả dữ liệu theo participant và lượt. Unique constraint và xử lý ACK bảo đảm một lần nộp. Máy chủ lọc đáp án, bài làm và thống kê trước khi gửi cho từng vai trò. |
| Điều phối | PresenterWorkspace, ClassResults, ProjectorStage | Chủ phiên quản lý công bố. Quyền xem của học viên và nội dung tổng hợp đang chiếu là hai trạng thái độc lập. |
| Thư viện | PresenterLogin, LectureLibrary | Tái sử dụng xác thực, cookie, thư viện và lệnh mở phiên đã được kiểm thử trong 001. |

Đây là ranh giới component để duyệt. Mỗi feature đi theo Specify → UX Approved → Plan → Tasks → Analyze → Implement → Verify. Quyết định MỞ-01/MỞ-05 được theo dõi ở SRS cho lần đồng bộ sơ đồ tại mốc ổn định. [SRS](../../docs/01-SRS.md) · [Architecture](../../docs/02-Technical-Architecture-and-Reuse-Assessment.md)

## Tư liệu và nền tảng

Ảnh Sao Thổ PIA11141 do NASA/JPL/Space Science Institute cung cấp. Bài thiên văn được dùng để thử khả năng đọc của slide. [Ảnh gốc và ghi công](https://science.nasa.gov/resource/saturn-four-years-on/) · [Tư liệu khoa học](https://science.nasa.gov/saturn/facts/)

Fullscreen và khóa hướng có điều kiện khác nhau giữa trình duyệt và thiết bị. Bản mẫu kiểm khả năng ngay lúc người học nhấn nút và xử lý trường hợp API từ chối. Đã thử các nhánh đó trong Chrome. Cử chỉ thoát, thanh trình duyệt Safari iPhone và khóa xoay thật của Chrome Android cần đối chiếu trên thiết bị. [WebKit về Fullscreen và Screen Orientation](https://webkit.org/blog/13966/webkit-features-in-safari-16-4/) · [W3C Screen Orientation](https://www.w3.org/TR/screen-orientation/)

## Phản ứng nhanh và dữ liệu của UI Foundation

Thứ tự cố định **👍 ❤️ 😂 😮 👏**. Mỗi nút chỉ hiện một emoji, có tên truy cập cho trình đọc màn hình. Dùng hàng nhỏ trong vùng phản ứng sẵn có, phản hồi nhấn ngắn và tắt chuyển động khi thiết bị yêu cầu. Đợi hành vi realtime của Feature 003 mới bật các nút trong lớp thật.

Dùng đích thư viện, dàn ý, phiên, preview và con trỏ Guest của Feature 001. Trường dữ liệu chưa có nguồn được lược khỏi thẻ. Chức năng đang chờ dịch vụ có nhãn “Chưa khả dụng”. Biểu đồ và số người học cần có dữ liệu đã xác thực trước khi hiển thị.
