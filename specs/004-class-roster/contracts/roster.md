# Hợp đồng lớp và danh tính
Các đường ghi cần Origin của bề mặt. Chủ lớp dùng cookie Presenter. Tệp chỉ được đọc sau kiểm tra chủ sở hữu. Dữ liệu snapshot công khai qua tra cứu chỉ gồm MSSV và tên, với mã mời của phiên đang mở.

| API | Kết quả |
|---|---|
| GET/POST /api/classes | Danh sách lớp của chủ hiện tại hoặc tạo lớp |
| GET/POST /api/classes/:id | Chi tiết và danh sách thành viên, hoặc đổi tên lớp |
| POST /api/classes/:id/imports?format=xlsx hoặc csv | Bytes → preview theo dòng. Có lỗi thì không được cấp mã xác nhận. |
| POST /api/classes/:id/imports/:previewId/confirm | Kiểm lại đề xuất dưới khóa lớp. Thay đổi liên quan trả 409 để xem lại. Thử lại preview đã commit trả đúng kết quả trước. |
| POST /api/presentations/:id/sessions | Nhận thêm classId và allowGuests. Mặc định phòng mở. |
| POST /api/join/lookup | `code` mời, `prefix` và `exactOnly` tùy chọn. Tối đa 6 mục gồm `id` (MSSV) và `name`, ưu tiên mã khớp chính xác. Giới hạn 90 truy vấn/phút/IP. |
| POST /api/join | code, mode guest hoặc student, studentCode khi chọn student. Tên, ID nội bộ và dữ liệu proof không lấy từ form. |

Lớp và thành viên có ID bền vững. Snapshot lưu mã và tên, không cần email để vào phòng. Mỗi thành viên chỉ có một participant trong một phiên. Đăng ký đầu là tự khai MSSV. Trở lại cần đúng cookie HttpOnly đã cấp. Yêu cầu đổi danh tính hoặc chiếm chỗ đã nhận trả 409. Không có quy trình tự khôi phục khi mất cookie.

Preview nhận `application/octet-stream` và trả `id`, số dòng tệp, MSSV, kết quả, lỗi, các trường trước/sau và tổng số theo loại. Cột bắt buộc là MSSV và Họ tên. Cột tùy chọn gồm Lớp, Email và Ghi chú. XLSX đọc một trang tính có dữ liệu. CSV nhận UTF-8 và UTF-16 có BOM. Giới hạn 2 MiB, 2.000 dòng sinh viên, 40 cột. Mã Excel dạng văn bản giữ nguyên. Ô số nguyên an toàn có mặt nạ toàn số 0 giữ độ rộng hiển thị.

Preview có lỗi trả `id: null`. Khi xác nhận, xung đột trả HTTP 409 với `message: ROSTER_CHANGED` và `lines` là các dòng phải xem lại. Giao dịch giữ khóa lớp trong khi so và cập nhật. Mở phiên giữ khóa chia sẻ trên cùng hàng lớp cho tới khi sao chép xong roster. Mỗi phiên lưu tên lớp tại thời điểm mở.

Phòng gắn lớp bổ sung `roster` vào preview lời mời. Gợi ý bắt đầu từ 3 ký tự. Nếu danh sách có MSSV ngắn hơn, UI chỉ đối chiếu chính xác để tự điền tên, không mở gợi ý cho mã ngắn. Lookup không cấp cookie. Join gửi `studentCode` và `mode: student`, không nhận tên hoặc ID nội bộ do client cung cấp. Mỗi proof sinh viên là cookie HttpOnly theo phiên trong 24 giờ. `views/guest` và subscribe Socket.IO chỉ trả `self` của chính cookie đó. Phiên không gắn lớp giữ nguyên hợp đồng Guest.
