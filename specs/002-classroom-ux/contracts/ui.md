# Hợp đồng tích hợp với 001

| Màn | Nguồn hoặc lệnh |
|---|---|
| Dashboard | GET /api/presentations trả thư viện theo chủ sở hữu. GET /api/presentations/{id}/preview yêu cầu quyền giảng viên trên bài. POST /api/presentations/{id}/sessions mở revision Sealed. |
| Presenter | view presenter, slide.select, qr.set, session.end và cấp projector-tickets |
| Projector | POST /api/projector/exchange rồi view projector với grant; xử lý kết thúc phiên |
| Join | POST /api/join/preview nhận mã mời đang hoạt động và chỉ trả title, subject, theme. POST /api/join với code khi người dùng xác nhận Guest. |
| Guest | view guest và GET /api/sessions/{sid}/slides/{slideId}?role=guest cho Review |
| Autocomplete | adapter tùy chọn nhận tiền tố và AbortSignal, trả mã và tên tối thiểu đã được cấp quyền cho phiên |

Snapshot bổ sung tên bài giảng. Projection v2 cho phép hai mẫu bố cục và các trường công khai đã liệt kê trong renderer. Quyền theo vai, published, mã lỗi, thứ tự lệnh và Socket.IO dùng [hợp đồng Feature 001](../../001-live-slide-session/spec.md).
