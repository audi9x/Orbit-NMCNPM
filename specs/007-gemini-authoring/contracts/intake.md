# Hợp đồng đưa nội dung vào Editor

Trong Editor, **Dùng nội dung slide đang chọn** đưa tiêu đề và chữ đang hiển thị vào ô yêu cầu để giảng viên xem, sửa rồi gửi. Bao gồm chữ PowerPoint vừa chỉnh trên Working. `sourceSlide` gắn nội dung sinh thêm với ID slide nguồn trong cùng revision. Speaker Notes được giữ riêng.

`POST /api/intake/ai` nhận `templateId`, `instruction`, `requestId` và đích tùy chọn. Dashboard tạo bài Working. Editor truyền `deck`, `rid` và `editVersion` để bổ sung slide. API cũng đọc được yêu cầu `topic`/`source` từ client cũ. `POST /api/intake/pptx` tiếp tục nhận byte PPTX và đích ở query.

Preview trả ID, thời hạn, tiêu đề, slide Canvas v3 có Notes và cảnh báo theo slide/đối tượng. Ảnh tạm chỉ chủ bản nháp đọc được. Bản xem trước AI có thể sửa tiêu đề và nội dung qua cùng phép ánh xạ sang Canvas. POST /api/intake/:id/confirm kiểm chủ, đích, version, dữ liệu Working chưa lưu và phần sửa đề cương. Một giao dịch ghi bài, slide, ảnh và biên nhận. Xác nhận lại cùng payload trả cùng đích. Xung đột trả 409. POST /api/intake/:id/cancel hủy preview; thời hạn mặc định 30 phút. Notes và bản nháp không xuất hiện trong DTO của lớp.

Backend đọc khóa từ `GEMINI_API_KEY` và model từ `GEMINI_MODEL` (tương thích `GOOGLE_API_KEY` và `AI_MODEL`). Một lần gọi Gemini diễn giải yêu cầu, chọn ngôn ngữ, chọn bố cục `focus`/`outline` và sinh nội dung 2–20 slide (mặc định 5). Backend kiểm lại giới hạn và chỉ nhận tiêu đề, các ý, ghi chú và tên bố cục hợp lệ. Orbit cấp ID, màu, họa tiết, font, vị trí và kích thước. Sáu `designId` nằm trong JSON Canvas v3 của từng slide. Thumbnail và Shared Renderer dùng chung cấu hình và hình nền vector.

Với Template-first, Orbit xác định số cần tạo từ yêu cầu. Khi phải phân biệt số slide nguồn và số slide mới hoặc diễn giải số lượng gián tiếp, Gemini trả cả cụm từ căn cứ và số lượng trong cùng lần sinh. Backend đếm lại mảng slide. Nếu số thực nhận nằm trong 2–20 nhưng khác số cần tạo, Preview trả cảnh báo `{kind:"slide-count", expected, actual, defaulted}`. Dashboard và Editor hiển thị cảnh báo trước nút chấp nhận. Giảng viên có thể duyệt số thực nhận, sửa yêu cầu hoặc hủy. Phản hồi dưới 2 hoặc trên 20 trả HTTP 422 với `AI_OUTPUT_COUNT_RANGE` và hai số lượng. Yêu cầu số lượng ngoài giới hạn trả HTTP 400. Chỉ xác nhận Preview mới ghi bài Working.

Giao diện gửi `requestId` khi tạo nháp AI. PostgreSQL khóa việc xử lý trong 60 giây. Retry cùng yêu cầu nhận lại bản xem trước đã có. Mẫu, yêu cầu, đích và `editVersion` thuộc chữ ký yêu cầu. Editor mở với mẫu của slide đang chọn nếu nhận diện được. Xác nhận nối thêm slide và giữ thay đổi chưa lưu qua cùng giao dịch Working.

Xác nhận ghi nhận duyệt đúng phiên bản slide AI. Thay đổi nội dung hoặc ghi chú đưa slide trở lại danh sách chờ duyệt. Editor liệt kê các slide đó để giảng viên duyệt khi niêm phong. Bản Sealed và kết quả Quiz cũ tiếp tục tham chiếu đúng revision.
