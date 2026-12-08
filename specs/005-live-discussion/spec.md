# Feature 003 · Đợt 1 · Tương tác trong phiên

Đợt này thực hiện FR-10 và FR-11 theo BR-09, BR-10 và mẫu `class-chat.js`. FR-06, FR-08 cùng các ca AC-09, AC-10, AC-14, AC-15 và AC-16 là căn cứ tích hợp với trình chiếu. Giảng viên, sinh viên và Guest dùng cùng panel Chat phòng và Hỏi riêng. MSSV chỉ dùng lúc Join. Danh tính và quyền đến từ phiên/cookie theo hợp đồng 004.

- Tin phòng lưu người gửi, giờ và văn bản. Tác giả xóa tin của mình. Host xóa, ghim, khóa phòng và mute từng participant.
- Khóa phòng chặn gửi và reaction trên tin phòng của người học. Hỏi riêng và phản ứng nhanh vẫn mở. Mute chặn mọi lượt gửi và thả emoji của participant trong phiên. Người bị mute vẫn đọc và được xóa nội dung của mình.
- Hỏi riêng chỉ tới người hỏi và Host. Host trả lời riêng hoặc chủ động chiếu nguyên văn câu hỏi ẩn danh theo BR-09. Projector chỉ đọc nội dung đang được chọn. Host có thể thu hồi hoặc thay câu đang chiếu.
- Emoji theo tin là 👍 và 💡, mỗi người có thể bật/tắt từng emoji độc lập. Phản ứng theo slide dùng đúng 👍 ❤️ 😂 😮 👏, có hạn mức hai giây cho mỗi participant. Presenter thấy số lượt theo slide đang giảng. Người học có thể gửi khi Review.
- Mỗi lượt ghi có khóa retry và kiểm quyền tại server. Reload, reconnect và khởi động lại phục hồi trao đổi, moderation, proof và lịch sử. Tương tác giữ độc lập với revision, con trỏ slide và publication.

## Bổ sung từ Cycles 1–7 · Tín hiệu sư phạm trong phiên

Presenter thấy tổng hợp nhanh mức hiểu bài và tín hiệu cần giải thích thêm. Giữ phạm vi tin riêng, chống nhân bản reaction khi retry và khả năng kéo snapshot khi lỡ event.
