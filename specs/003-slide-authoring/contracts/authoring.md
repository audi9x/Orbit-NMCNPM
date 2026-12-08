# Hợp đồng soạn bài
Tất cả đường ghi cần cookie Presenter và origin giảng viên. Đọc soạn bài kiểm chủ sở hữu. ID bài, revision và slide là ba định danh riêng.

| Đường dưới /api | Hành vi |
|---|---|
| POST /presentations | Tạo bài và Working đầu tiên với một slide |
| GET /presentations/:id/editor | Đọc Working hiện có, hoặc bản Sealed mới nhất làm điểm bắt đầu chỉnh sửa |
| POST /presentations/:id/working | Mở lại Working hiện có hoặc sao chép revision Sealed mới nhất |
| POST /presentations/:id/save | Editor gửi publish=true, requestId, rid, editVersion và document. Một giao dịch kiểm tra, ghi tài liệu và tạo bản trình chiếu. Lời gọi cũ thiếu publish tiếp tục lưu bản đang chỉnh sửa |
| POST /presentations/:id/seal | Đường tương thích cho client cũ. Editor hiện tại chỉ dùng /save |
| POST, GET /presentations/:id/media[/<assetId>] | Thêm ảnh bất biến vào bài đang soạn hoặc đọc ảnh của chủ bài |
| GET /sessions/:sid/slides/:slideId/media/:assetId?role=… | Đọc ảnh có trong slide mà vai trò đang được đọc |

Canvas phiên bản 3 là phần mở rộng cho đối tượng có tọa độ. V1 giữ thứ tự và cấp bullet. V2 giữ bố cục, typography, asset và hai dòng tiêu đề thiên văn. Notes nằm ngoài DTO public. Máy chủ trả 409 cho nội dung xung đột với phiên bản trên máy chủ, 400 cho nội dung không hợp lệ. Kho ảnh nhận PNG/JPEG/WebP và trả ID. Trình duyệt không truyền thông tin đăng nhập trong URL ảnh.

## Dữ liệu và vòng đời

- `visual.template` chọn `classic`, `astronomy` hoặc `sheet`. `visual.objects` là mảng có thứ tự vẽ. Mỗi đối tượng có ID và khung `{x,y,w,h}` tính theo phần trăm của canvas 16:9. Văn bản có font, cỡ theo chiều rộng slide, màu và căn lề. Ảnh có mô tả và ID media hoặc asset mẫu. Hình khối có dạng và màu.
- Adapter giữ paragraph/bullet cùng cấp thụt lề của V1. Mẫu thiên văn giữ hai dòng tiêu đề và phần thân theo layout gốc. Đoạn văn của sheet trở thành đối tượng có đúng ID, khung và cỡ chữ cũ. Việc mở Editor chỉ đọc dữ liệu. Khi ghi nội dung mới, Editor dùng schema 3. Nếu dữ liệu cũ có trường phần tử hoặc trường trình bày chưa được hỗ trợ, trả 422.
- `version_no` xác định thứ tự revision của bài. `edit_version` kiểm soát ghi đồng thời vào một Working. Một lần lưu kiểm quyền sở hữu và khóa bài, so phiên bản, xác nhận ID ảnh thuộc bài, rồi ghi nội dung, thứ tự và Notes trong một giao dịch. Bài mới chốt chính Working vừa lưu. Sửa một bản đã lưu tạo revision mới và giữ bản cũ. Gửi lại cùng yêu cầu cho cùng nội dung trả về kết quả đang lưu. Dữ liệu không hợp lệ làm giao dịch hoàn tác. Mở phiên có thể chỉ định `rid`. Tên, chủ đề và nội dung của phiên được đọc từ revision đã gắn.
- Dashboard dùng lại `requestId` khi thử lại yêu cầu tạo bài. Yêu cầu tạo Working đồng thời dùng chung một bản nháp. Việc mở phiên tiếp tục dựa trên biên nhận của Feature 001.
- Tải ảnh gắn tài nguyên với bài thuộc sở hữu. Chỉ lần lưu tiếp theo mới gắn ảnh mới vào slide và phiên bản trình chiếu. Ảnh tải lên có dung lượng tối đa 4 MiB. Backend lưu MIME và bytes vào `presentation_media`; thay ảnh tạo ID mới. Ảnh mẫu vẫn dùng asset đã đóng gói. Chủ bài đọc ảnh ở origin giảng viên. Projector đọc media của slide hiện tại bằng bearer riêng. Guest chỉ đọc media trên slide thuộc tập công bố của phiên. Các phản hồi media có `private, no-store`.
