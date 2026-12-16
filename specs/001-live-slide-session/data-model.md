# Dữ liệu của lát cắt 001

Tên vật lý dùng snake_case. Các quan hệ ánh xạ về Architecture §4.

| Nhóm | Khóa và quy tắc |
|---|---|
| Users, AuthSessions | Email duy nhất, mật khẩu Argon2id. Cookie ngẫu nhiên chỉ lưu hash, có hạn sử dụng. |
| Presentations, DeckRevisions, Slides | Bài thuộc owner, revision cố định. PK slide theo (rid, slide_id), thứ tự duy nhất trong revision. JSON v1 và notes riêng. |
| PresentationSessions | sid, owner/creator, rid, join_code, Active/Ended, current_slide_id, control_version và phiên bản từng view. Khóa yêu cầu mở duy nhất theo creator. |
| SessionPublishedSlides | PK (sid,slide_id). FK về đúng revision của phiên và đúng slide. FK current của phiên trỏ lại tập công bố, kiểm ở commit. |
| SessionParticipants, ProjectorGrants | Guest gắn credential đã băm vào đúng sid. Một ticket chỉ đổi được một lần thành token Projector theo phiên. |
| CommandReceipts | (sid,actor_key,request_id) duy nhất. Cùng nội dung trả ACK gốc. Hai tab cùng phiên bản chỉ một lần đổi trạng thái được commit. |

Bắt đầu ở S1 và tập {S1}. S2 → S4 chỉ thêm S2 và S4. Lùi về S2 giữ nguyên tập. Ended là trạng thái cuối. Mode và slide review được lưu riêng theo tab, có kiểm lại tập cho phép sau reconnect.
