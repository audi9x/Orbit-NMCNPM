# Feature 006 · Nghiệm thu sản phẩm và bàn giao DEV

Giảng viên chuẩn bị lớp, soạn bài và Quiz, dạy cùng người học rồi xem kết quả của chính buổi đó. Phiên giữ nguyên revision đã niêm phong, danh sách lớp tại thời điểm mở và tập slide đã công bố. Bộ nghiệm thu kế thừa các hợp đồng của Feature 001–005 và thiết kế Task 05.1.

| Mốc | Bằng chứng |
| --- | --- |
| Soạn bài | Sáu mẫu tương ứng với sáu thiết kế Canvas. Gemini thật tạo bài, bổ sung slide và gợi ý Quiz từ các slide giảng viên chọn. PowerPoint cung cấp văn bản, ảnh, bullet và hình có thể sửa. |
| Dạy học | Presenter, Projector và ba người học dùng cùng phiên. Chat, câu hỏi riêng, phản ứng, Quiz, công bố và chiếu kết quả tuân theo quyền của từng vai trò. |
| Bàn giao | Một buổi đã kết thúc có báo cáo và Excel. Có thể mở buổi mới từ cùng bài và lớp. DEV khởi động với `--no-seed`, các dòng dữ liệu trước nghiệm thu được đối chiếu, các phép thử vật lý dành cho giảng viên. |

## Hợp đồng sau nghiệm thu

| Thao tác | Hành vi và dữ liệu |
| --- | --- |
| Viewer mở Cài đặt phòng | Các nút chức năng, tổng số người đã tham gia và lời mời QR/link nằm trong ba nhóm. Snapshot thảo luận của Viewer trả `memberCount`. Danh sách thành viên để quản lý phiên chỉ dành cho Presenter. |
| Presenter sửa ghi chú | `POST /api/sessions/:sid/slides/:id/notes` nhận `{notes: string}` từ giảng viên sở hữu phiên Active. Mỗi cặp phiên và slide có tối đa một bản ghi. Khi chưa có bản ghi, Presenter đọc ghi chú Sealed. Chuỗi rỗng là giá trị đã lưu. Viewer và Projector không nhận trường ghi chú. Bản nháp tự lưu sau khi ngừng gõ, giữ lại khi chuyển slide hoặc khi lưu lỗi. |
| Chat phòng và hỏi đáp riêng | Enter và nút gửi dùng chung yêu cầu. Shift + Enter chèn dòng mới. Enter xác nhận ký tự trong IME chỉ kết thúc việc nhập ký tự. Khi mất phản hồi, thử lại cùng mã yêu cầu. Nội dung mới gõ trong lúc chờ được giữ nguyên. |
| Chủ sở hữu xóa bài giảng | Grid và List cùng yêu cầu xác nhận tên bài. `DELETE /api/presentations/:id` xóa vật lý trong một transaction. Trả 404 nếu bài không tồn tại hoặc thuộc người khác, 409 `PRESENTATION_ACTIVE` khi còn phiên Active. Mở phiên và xóa khóa cùng bài giảng. Phiên đã kết thúc giữ revision, media cần thiết, lượt làm, đáp án và điểm để xem lịch sử và xuất Excel. |

## Hồi quy sản phẩm từ Cycles 1–7

Kiểm build, hồi quy trên PostgreSQL cách ly, nâng từ schema 010 lên 012 và tương thích các bản ghi hiện có. Kiểm UI, Quiz và PPTX. Ghi riêng các kết quả từ mock, thiết bị thật và Gemini thật.
