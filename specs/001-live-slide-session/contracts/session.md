# Hợp đồng phiên

Các đường dẫn phía dưới có prefix `/api`. Request thay đổi trạng thái của trình duyệt phải đến từ origin đúng vai trò. Presenter dùng cookie HttpOnly ở host giảng viên. Guest dùng cookie ở host lớp. Projector gửi bearer token riêng theo tab.

| Thao tác | Đường dẫn / thông điệp | Kết quả |
|---|---|---|
| Đăng nhập, mở bài mẫu | POST /auth/login, GET /presentations, POST /presentations/:id/sessions | Tài khoản cấp trước. Gửi requestId khi mở phiên. Trả sid. |
| Mời và mở màn chiếu | POST /sessions/:sid/projector-tickets, POST /projector/exchange, POST /join | Ticket một lần, token chỉ đọc hoặc tư cách Guest cùng phiên. |
| Đọc | GET /sessions/:sid/views/:role, GET /sessions/:sid/slides/:id | Presenter được đọc bản dàn ý và notes. Projector chỉ nhận slide hiện tại. Guest chỉ được đọc tập đã công bố. |
| Điều khiển | POST /sessions/:sid/commands hoặc socket command | `requestId,kind,expectedControlVersion,data`, hỗ trợ slide.select, qr.set, session.end. Trả controlVersion sau commit. Lỗi phiên bản cũ 409. |
| Trực tiếp | subscribe, view.changed, view.head | Credential và sid quyết định room của vai trò. Event mang sid, rev và thông tin thay đổi cho phép. Trình duyệt lấy snapshot khi rev mới và sau reconnect. |

Tài nguyên ngoài phạm vi trả 403/404, thiếu xác thực trả 401, phiên đã kết thúc trả 410 cho thành viên. Snapshot đọc trong một transaction nhất quán. Khi snapshot xác nhận Ended, client bỏ nội dung đang hiển thị.

Phiên gắn lớp nhận thêm lựa chọn lớp và chính sách Guest khi mở. Sinh viên tham gia bằng MSSV qua lời mời và dùng cookie riêng của phiên khi kết nối lại. [Hợp đồng roster](../../004-class-roster/contracts/roster.md)
