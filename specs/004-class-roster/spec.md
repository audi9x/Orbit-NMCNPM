# Quản lý lớp, import roster và Join MSSV
Tiếp nối FR-08/09, BR-07, AC-08/10/13, MỞ-01 trong SRS, quyết định ClassRoster/JoinIdentity và UX autocomplete Task 05.1. Hồ sơ này triển khai phần định danh trên đường phiên của 001 và quản lý bài giảng của 003-slide-authoring.

- Chủ lớp tạo, đổi tên, mở danh sách và cập nhật thành viên bằng import có xác nhận. Mã thành viên trong một lớp so khớp chính xác cả chữ hoa/thường và số 0 đầu. Lớp khác có thể dùng cùng MSSV.
- Preview tệp Excel/CSV đánh dấu từng dòng thêm, giống, cập nhật, lỗi. Cột vắng giữ giá trị cũ; ô trống trong cột được nhập có thể xóa giá trị tùy chọn sau xác nhận. Cấm trùng mã trong tệp. Lỗi bắt buộc chặn cả lượt nhập.
- Mở phiên từ Dashboard hoặc Editor cho phép gắn lớp và chọn cho phép Guest. Phiên mở tự do vẫn hoạt động. Snapshot giữ danh sách mã/tên cùng khóa thành viên tại thời điểm mở.
- Từ lời mời hợp lệ, chỉ tra trong snapshot, tối thiểu ba ký tự và sáu kết quả tối đa. Chọn MSSV chỉ điền tên. Người dùng nhấn Tham gia để đăng ký. Cookie cùng trình duyệt cho phép trở lại cùng danh tính; thiết bị mất proof liên hệ giảng viên.

- Màn import cung cấp file Excel mẫu với cột MSSV định dạng Text và cột Họ và tên. File mẫu đi qua cùng quy trình xem trước và xác nhận như file của giảng viên.
- Từ migration 010, backend cấp số Guest tăng dần khi tạo participant Guest mới trong từng phiên. Sinh viên dùng MSSV không tiêu thụ số. Reload, reconnect và khởi động lại dùng lại participant và số đã lưu. Participant lịch sử chưa có số vẫn dùng tên hiển thị trước đây.

## Bổ sung từ Cycles 1–7 · MSSV và bố cục danh sách

Giữ số 0 đầu và mã gốc của snapshot. Join ưu tiên khớp chính xác; chỉ dùng khớp không phân biệt hoa/thường khi có đúng một bản ghi. Không gộp hai MSSV cũ chỉ khác hoa/thường. Lỗi và danh sách phải đọc được trên viewport hẹp.
