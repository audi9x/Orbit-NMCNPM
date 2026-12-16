# Đối chiếu trước triển khai

Dashboard của mockup có số slide, ngày sửa và nhiều công cụ. GET /presentations của 001 chỉ trả id và title. Dùng các trường đó và đếm đúng số kết quả trả về.

Snapshot Presenter có outline, nextSlide, notes, controlVersion và joinUrl. Projector nhận projection riêng có slide và trạng thái QR. Guest chỉ có slide, currentSlideId và published. Tiêu đề slide là thông tin công khai cho header. Guest giữ lời mời đã dùng trong tab để chia sẻ đúng link sau reload.

Socket.IO báo revision; dữ liệu hiển thị lấy qua projection hiện có. Chat, reaction, Quiz, điểm và roster chưa có API nghiệp vụ. Các quyết định màn hình theo product-design và design-system. Xem lại slide cũ vẫn gọi endpoint được phân quyền. Chọn CSS container units để renderer dùng cùng quy tắc cho preview và sân khấu lớn.

## Kết quả US9

Thư viện hiện trả metadata từ PostgreSQL cho cả bìa và các điều khiển theo revision. Snapshot cung cấp tên bài để Guest giữ đúng tiêu đề khi đang Review. Bốn bài dùng nội dung từ `workspace().decks`; bố cục thiên văn dùng `views.js` và `slideData`, ba chủ đề còn lại dùng `product-data.js`. Ảnh và nền sao đến từ cùng hai file nguồn. [Đối chiếu và kết quả](foundation-verification.md)
