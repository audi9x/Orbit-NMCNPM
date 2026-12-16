# Hợp đồng Chat, Hỏi riêng và phản ứng nhanh

## Đọc theo vai trò

`GET /api/sessions/:sid/discussion?role=presenter|guest` xét phiên Active, hostname và danh tính qua cookie Presenter hoặc proof của participant trong phiên. Với vai trò Guest, DTO gồm tin phòng, câu hỏi và trả lời riêng của chính participant, cờ khóa phòng và cờ mute của bản thân. Presenter nhận thêm danh sách participant, cờ mute từng người, ID câu đang chiếu và tổng lượt emoji theo slide. Thời gian, tên và quyền sở hữu tin do máy chủ xác định. Sinh viên dùng tên trong snapshot lớp, Guest có bí danh ổn định trong phiên.

Tin nhắn gồm `id, name, mine, private, parentId, text, at, pinned, reactions`. Reaction của mỗi emoji có `count` và `mine`. Tin ghim ở đầu, các tin còn lại theo thứ tự máy chủ đã lưu. `parentId` nối câu trả lời vào đúng câu hỏi.

`GET /api/sessions/:sid/projection` yêu cầu bearer Projector thuộc phiên, trả `{"text":null}` hoặc chỉ văn bản của câu hỏi mà Presenter đã chọn. Câu hỏi được trình bày nguyên văn dưới nhãn ẩn danh. Đường này không trả danh tính, tin phòng, phản ứng hoặc câu trả lời.

## Ghi và kiểm quyền

HTTP dùng `POST` tới URL discussion ở trên. Socket dùng `discussion.command` sau `subscribe`, kèm đúng `sid` đã xác thực. Cả hai gọi cùng service. Mỗi lệnh cần `requestId` UUID và `kind`. Các trường bổ sung hợp lệ được liệt kê dưới đây.

| Lệnh | Trường | Quyền và kết quả |
| --- | --- | --- |
| `post` | `text` | Host hoặc participant gửi tin phòng. |
| `ask` | `slideId, text` | Participant hỏi riêng trên slide đã công bố, kể cả khi xem lại. |
| `reply` | `id, text` | Host trả lời câu hỏi gốc, cùng phạm vi người nhận. |
| `react` | `id, emoji, on` | Người đọc được tin bật/tắt 👍 hoặc 💡 độc lập, kể cả trên trao đổi riêng. |
| `quick` | `slideId, emoji` | Participant gửi 👍 ❤️ 😂 😮 👏 vào slide đã công bố đang xem. Chỉ Host nhận tổng số lượt. |
| `delete` | `id` | Tác giả xóa tin mình, Host xóa được mọi tin trong phiên. Xóa câu hỏi gỡ các trả lời và dừng chiếu nếu đang chiếu câu đó. |
| `pin`, `lock`, `mute` | `id, on` cho ghim hoặc mute, chỉ `on` cho khóa | Host ghim tin phòng, khóa phòng hoặc tắt tương tác của participant trong phiên. |
| `project`, `unproject` | `id` cho chiếu, không có trường bổ sung cho ngừng chiếu | Host chọn, thay hoặc thu hồi một câu hỏi theo BR-09. |

Khóa phòng chặn tin phòng và emoji trên tin phòng của người học. Hỏi riêng, reaction riêng và emoji theo slide vẫn khả dụng. Mute chặn gửi và phản ứng của một participant ở cả hai tab cho đến khi Host bỏ mute. Người bị mute vẫn được đọc và xóa tin của mình.

Nội dung văn bản thuần, chuẩn hóa NFC, tối đa 400 đơn vị UTF-16 như `maxlength` của textarea. Hạn mức trong một phút cho mỗi chủ thể trong phiên là 20 tin phòng/trả lời cộng lại, 5 câu hỏi và 60 thao tác reaction theo tin. Phản ứng nhanh tối đa một lượt mỗi hai giây cho mỗi participant, dùng chung trên các tab. Quá hạn mức trả 429 kèm `retryAfterSeconds`.

Biên nhận được lưu cùng giao dịch với thao tác. Gửi lại cùng chủ thể, phiên, khóa và nội dung chuẩn hóa trả kết quả cũ. Dùng lại khóa cho nội dung khác trả 409. Tin riêng ngoài quyền đọc có phản hồi 404. Phiên đã kết thúc trả 410 trước khi ghi hoặc phát lại. Các bản ghi và tổng lượt đã lưu được giữ trong PostgreSQL.

## Thông báo Socket.IO

Sau commit, `discussion.changed` chỉ mang `{sid}`. Với tin phòng, các Presenter và participant đã subscribe đúng phiên nhận tín hiệu. Với câu hỏi, trả lời, reaction riêng và mute, chỉ Host cùng participant liên quan nhận tín hiệu. Khi tổng phản ứng nhanh thay đổi, chỉ Host được thông báo. Projector chỉ nhận `projection.changed` khi trạng thái chiếu thay đổi. Client đọc lại DTO theo quyền sau tín hiệu và khi subscribe lại. Realtime Chat dùng luồng riêng với `controlVersion` và revision trình chiếu.
