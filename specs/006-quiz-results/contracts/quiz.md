# Hợp đồng Quiz
- Định nghĩa thuộc một revision. Mỗi lần lưu nội dung tạo một edition. Duyệt yêu cầu tên, ít nhất một câu, bốn lựa chọn khác nhau, đúng một đáp án, giải thích và nguồn trong revision. Ở bản Working, thay đổi nội dung nguồn thu hồi duyệt với Quiz liên quan. Chuyển thứ tự slide hoặc sửa Speaker Notes giữ trạng thái duyệt. Fork tạo định nghĩa nháp riêng. Presenter dùng edition đã duyệt trên đúng Sealed revision tại bất kỳ slide nào của phiên Active, kể cả khi nguồn chưa được công bố. Mở Quiz giữ nguyên slide hiện tại và tập slide đã công bố. Mỗi định nghĩa mở tối đa một lần mỗi phiên. Các phiên khác có thể dùng lại.
- Draft, Approved (chuẩn bị), Open, Closed, Published. Sau khi Closed, Host có thể chọn công bố riêng cho học viên hoặc chọn riêng một cảnh công khai. Thu quyền xem cá nhân giữ lịch sử biên nhận. Kết thúc phiên đóng lượt, thu cảnh, giữ kết quả.
- Người đủ điều kiện mỗi lượt gồm toàn bộ snapshot lớp và Guest vô danh đã vào theo chính sách trước khi lượt đóng. Trực tuyến đếm người học có socket xác thực duy nhất, tách Host. Tham gia tính khi bấm tham gia/chọn đáp án. Bài nộp hợp lệ trả cùng biên nhận khi retry trong phiên Active. Bài thiếu không được tự nộp.
- Đúng nhận điểm cấu hình cho câu (mặc định 1), sai 0. Thời gian hoàn thành từ lúc bắt đầu đến lúc nhận bài theo giờ máy chủ, dùng lúc mở nếu nộp trực tiếp. Từng lượt xếp theo điểm giảm, thời gian tăng, thời điểm nhận tăng và khóa ổn định. Tổng buổi theo tổng điểm giảm, số bài đã nộp giảm, tổng thời gian tăng, thời điểm nhận cuối tăng và khóa ổn định. Người chưa nộp có hàng và hạng trống. Điểm thưởng có người cấp, người nhận, thời điểm và giá trị riêng.
- A/B/C/D dùng số bài hợp lệ của câu làm mẫu số; mẫu số 0 cho 0%. Thời điểm bắt đầu phiên lấy từ lần công bố slide đầu, giờ kết thúc của dữ liệu cũ có thể chưa được ghi.
- Projector chỉ nhận cảnh đã chọn. Top chỉ xuất tên hiển thị rút gọn, hạng, điểm và thời gian. Trước khi công bố cá nhân, DTO người học không có khóa đáp án, điểm hay giải thích. Chủ phiên mới xem/xuất báo cáo. Excel dùng chuỗi tường minh cho MSSV và dữ liệu người dùng.

## HTTP và Socket.IO

| Đường dẫn dưới `/api/quiz` | Quyền và nội dung |
| --- | --- |
| `GET/POST /library/:rid` | Chủ bài xem hoặc lưu Quiz. Ghi kèm `expectedVersion`, `requestId` và `sourceVersion` của bản Working. |
| `POST /library/:rid/suggest` | Chủ bài chọn các ID slide trong revision, số câu từ 1 đến 10 và `sourceVersion`. Server lấy tiêu đề và chữ hiển thị của đúng các slide ấy, gọi Gemini một lần rồi trả đề xuất để đối chiếu, sửa và duyệt. Tên, bốn lựa chọn, đáp án, giải thích và các căn cứ được kiểm tra trước khi hiển thị. Phiên bản nguồn thay đổi trả 409. Chỉ thao tác lưu hoặc duyệt mới tạo edition. |
| `GET /sessions` và `GET /sessions/:sid/report` | Giảng viên xem danh sách phiên của mình và báo cáo của phiên được chọn. |
| `GET /sessions/:sid/mine` | Người học xem lượt đủ điều kiện và biên nhận riêng. Để xem điểm, đáp án và giải thích phải có bài nộp được chấp nhận và quyền công bố đang bật. |
| `GET /sessions/:sid/scene` | Vé màn chiếu của đúng phiên. Chỉ trả các trường cần để dựng cảnh hiện tại. |
| `POST /sessions/:sid/commands?role=presenter` | `open`, `close`, `publish`, `scene` dùng phiên bản điều khiển. `award` cộng riêng một khoản có nhật ký. |
| `POST /sessions/:sid/commands?role=guest` | `begin` và `submit` xác thực danh tính từ cookie của phiên. Lệnh nộp mang ID câu và lựa chọn của từng câu. |
| `GET /export?sid=…`, `?sid=…&run=…`, `?classId=…` | Chủ phiên hoặc chủ lớp tải Excel từ cùng mô hình thống kê và xếp hạng. Phạm vi lớp giữ từng phiên và snapshot riêng. |

Mọi lệnh Quiz mang `requestId`. Socket đã đăng ký đúng vai và phiên dùng `quiz.command` với cùng hợp đồng ghi như HTTP. Sau commit, `quiz.changed` báo cho người nhận có quyền tải lại dữ liệu, `projection.changed` làm mới cảnh chiếu. Sự kiện thông báo mang ID phiên. Chỉ phản hồi nộp hợp lệ mới cấp biên nhận. Khóa phiên và ràng buộc duy nhất trong PostgreSQL tuần tự hóa nộp bài, đóng Quiz và lặp lệnh.

Thời hạn bắt đầu từ lúc mở. Giao diện tính đồng hồ từ giờ server. Quyết định chấp nhận luôn kiểm tra trên server. Tác vụ định kỳ nhận lại các hạn đang mở sau restart. Khi Quiz hết hạn, người thiếu bài giữ trạng thái hết thời gian. Giảng viên có thể chiếu đáp án, phân bố hoặc Top sau khi đóng, kể cả khi chưa bật quyền xem kết quả cá nhân. Mở báo cáo riêng chỉ đọc dữ liệu.
