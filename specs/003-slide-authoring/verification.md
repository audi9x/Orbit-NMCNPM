# Nghiệm thu kỹ thuật · Feature 002

## Mở trên DEV

Đăng nhập ở [thư viện](http://localhost:4100/). Mở [Sóng và sự giao thoa](http://localhost:4100/editor/?deck=dev-051-waves) hoặc [Hình học trong tự nhiên](http://localhost:4100/editor/?deck=dev-051-geometry). Tạo bài riêng, nhập nội dung rồi bấm **Lưu**. Tải lại, kiểm tra nội dung, bấm **Trình chiếu** và chọn lớp. Mở bài trong Editor ở tab khác để sửa và lưu lần nữa. Phiên hiện hữu vẫn dùng nội dung ban đầu.

## Những hành vi được kiểm chứng

| Phạm vi | Bằng chứng |
|---|---|
| Hợp đồng | Kiểm 28 fixture V2, ID và khung của sheet, HTML thiên văn, V1 với cấp bullet, chữ tiếng Việt ở NFC khi vẽ, lọc trường riêng trước khi gửi. |
| Giao dịch PostgreSQL | Tạo có thể thử lại, lưu đồng thời chỉ nhận một bản, từ chối editVersion cũ, không lưu tài liệu có tham chiếu ảnh sai bài, niêm phong rồi tạo Working đồng thời chỉ sinh một revision. |
| Phiên và quyền | Phiên cũ giữ tiêu đề, nội dung, ảnh, thứ tự và publication sau khi bài có revision mới. Guest đọc lại ảnh đã công bố, yêu cầu slide bị bỏ qua hoặc ảnh gắn sai slide bị từ chối. Projector chỉ lấy ảnh của slide hiện tại. Trình chiếu TicketBox, socket, vé màn chiếu và Review tiếp tục được kiểm. |
| Chrome | Đi từ Dashboard đến Editor và mở phiên. Chỉnh chữ tại chỗ, chọn/thay thế, Enter, Escape, bấm ngoài, nhóm Undo/Redo, định dạng, kéo, resize, xóa đối tượng, thêm/nhân bản/đổi thứ tự/xóa slide, thay ảnh, Notes và tải lại. Kiểm thử lỗi lưu và tab cũ giữ lại dữ liệu. Xem bài đã soạn ở Presenter, Guest và Projector qua API thật. |
| Tương thích | Mở hai Working mẫu. Trên PostgreSQL kiểm thử, sao chép TicketBox và bài thiên văn sang Working, sửa bullet hoặc dòng nghiêng rồi xem lại bằng renderer chung. Bài V2 trình chiếu giữ kiểm thử dấu sắc Cassini. |

## Môi trường và dữ liệu

Build và TypeScript của Shared Renderer, NestJS và Next.js đã đạt. PostgreSQL 18.7 và Chrome 158.0.8127.88 chạy đủ **14/14 ca** của lệnh kiểm thử mục tiêu, gồm 9 ca schema/seed/phiên, 2 ca API soạn bài và 3 ca Playwright. Ca nhập trực tiếp kiểm tra sự kiện bắt đầu/kết thúc composition, nội dung sau khi chốt và giá trị tương ứng trong panel.

Ở DEV thật, Chrome mở từ Dashboard tới hai Working tại 1366×768. Canvas đều có tỷ lệ 16:9. So với Preview V2 cùng bài, tọa độ và kích thước tương đối của đoạn văn trên slide đầu lệch tối đa 0,003 điểm phần trăm. Font, cỡ chữ theo chiều rộng slide, màu và căn lề khớp. Không có lỗi JavaScript trong hai lượt mở.

Migration `003_slide_authoring.sql` đã áp dụng trên PostgreSQL DEV. So sánh dấu vân tay SQL của 34 slide, 5 revision theo các cột cũ, 13 phiên và 38 bản ghi công bố trước/sau migration đều khớp. Dịch vụ DEV nạp bản mới với `node scripts/local.mjs --no-seed`. Ba phiên mang trạng thái Active trước cập nhật vẫn được lưu. Các thao tác tạo bài, sửa mẫu, upload và niêm phong trong kiểm thử chạy trên PostgreSQL cách ly.

Lệnh dựng ứng dụng là `npm.cmd run build`. Sau khi dựng, `node scripts/verify.mjs authoring` khởi tạo PostgreSQL kiểm thử riêng và chạy các bài kiểm liên quan của Feature 001/002. Route Editor nằm trong bản xuất tĩnh của Next.js.

## Phạm vi nghiệm thu thủ công

Chrome kiểm tra nhập tiếng Việt, xuống dòng, đồng bộ panel và sự kiện composition qua giao thức DevTools. Cần người dùng xác nhận trải nghiệm với UniKey/EVKey hoặc bộ IME của thiết bị thật, nhất là khi giữ chuỗi tổ hợp đang nhập rồi bấm Escape hoặc click ra ngoài. Editor lưu thủ công. Ảnh hỗ trợ PNG, JPEG, WebP tới 4 MiB. Các thành phần nền và bố cục gốc của mẫu tiếp tục do template vẽ.
