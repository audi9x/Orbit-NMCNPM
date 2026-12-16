# Audit UI Foundation · 25/11/2026

Đây là hiện trạng trước US9. Ngày 26/11/2026, phạm vi được duyệt thêm seed DEV cho bốn bài mẫu và hai mẫu hiển thị tương thích v1. Kết quả trên bản React và bảng A/B/C/D sau tích hợp nằm trong [biên bản nghiệm thu](foundation-verification.md).

## Baseline và nguồn kiểm tra

PostgreSQL DEV được đọc trong giao dịch READ ONLY. Thư viện của giảng viên DEV có duy nhất TicketBox, mã ticketbox, phiên bản Sealed, 6 slide v1. Toàn bảng presentations cũng chỉ có tên này. GET /api/presentations với cookie của giảng viên trả HTTP 200 và cùng cặp id/title. Trong sáu slide có năm paragraph và một danh sách bullets. [Seed](../../db/seed.mjs) · [Truy vấn thư viện và projection đã kiểm quyền](../../apps/api/src/session.ts)

Mockup dựng bốn bài qua subjects/seedWorkspace, gồm Khám phá Hệ Mặt Trời, Sóng và sự giao thoa, Hình học trong tự nhiên và Ánh sáng và quang phổ. Slide Sao Thổ dùng starfield, orbit-path, ảnh saturn.webp, tựa và footer HTML. Đó là dữ liệu và cách vẽ trong prototype. [Fixture thư viện](prototype/product-data.js) · [Slide Sao Thổ](prototype/views.js) · [Trạng thái phòng mẫu](prototype/model.js)

SlidePublic v1 có title, layout title/content/quiz và danh sách phần tử có id, slot body. projectSlide chấp nhận paragraph hoặc bullets có mức 0–3. SlideRenderer vẽ h2, p, ul/li, thụt dòng theo mức. Layout quiz ở đây là cách trình bày slide. Hình ảnh, nền ảnh do tác giả chọn, text box có tọa độ, kiểu chữ theo đối tượng và luồng nộp Quiz đều nằm ngoài khả năng này. [Hợp đồng và renderer](../../packages/slides/src/index.tsx)

## Sai lệch đã xác minh trước khi sửa

| Loại | Màn | Bằng chứng và nguyên nhân | Xử lý |
|---|---|---|---|
| A | Dashboard 1366 | Sidebar 218 thay vì 205 px. Thẻ đầu ở y269 thay vì 233, bìa cao 175 thay vì 142. Padding và tỉ lệ cover của React khác bản duyệt. | Khớp sidebar, hàng tiêu đề, khoảng cách và tỉ lệ bìa. |
| A | Presenter 1366 | Cột công cụ, preview, Notes đúng thứ tự. Outline rộng 195 so với 179 px, Notes cao 103 so với 78, preview rộng 330 so với 268. State preset React dùng phần trăm chung. Nút ẩn dàn ý chiếm chỗ trước tên bài dù dàn ý đã mở. | Khớp khoảng cách và tỷ lệ preset, giới hạn preview theo cột, trả nút ẩn về Dàn ý. Giữ kéo và bàn phím. |
| A | Guest desktop/mobile | Header thêm brand, trên slide xuất hiện hàng trạng thái riêng. Slide ở y89/81/81 thay vì 64/55/55 tại 1366/390/320. Các số dồn về trái. | Đưa trạng thái vào toolbar, giữ một dòng header, căn giữa nhóm số và phục hồi kích thước stage. |
| A | Projector | Khi tắt QR vẫn còn footer cao 42 px. Ở 1366×768 slide chỉ rộng 1255 so với 1365 px. Khi bật QR còn padding ngoài 10 px. | Tắt QR trả toàn bộ viewport cho slide. Khi cần chỉ hiện chân mời và phản hồi kết nối. |
| A | Join | Desktop có card đơn rộng 440 so với hai cột rộng tổng 1090 px. Card mobile 390 bắt đầu ở y159 thay vì 13. Không phụ thuộc nội dung Sao Thổ. | Khôi phục hai cột và định vị mobile. Trước khi được cấp quyền, vùng phải giải thích thời điểm xuất hiện nội dung. |
| B | Thư viện và mọi màn trình chiếu | DEV/API cung cấp TicketBox với sáu slide. Prototype có bốn bài và asset Sao Thổ. API thư viện chỉ có id/title, Guest thiếu tên bài riêng, không có môn/ảnh bìa/ngày sửa/sĩ số. | Dùng dữ liệu có thật; header Guest dùng tên slide đang xem. |
| C | Renderer và Editor | Slide JSON v1 chưa có ảnh, toạ độ hoặc định dạng đối tượng. Editor, Working/Sealed và tương thích tài liệu v1 cần đặc tả Feature 002. | Giữ Shared Renderer, đề xuất mẫu v1 ở dưới. |
| C | Các chức năng theo vai | Guest ẩn danh có dịch vụ đăng ký, tra roster/định danh chưa có. Chat, reaction, Quiz, công bố kết quả, import, AI, điểm và lịch sử chưa có dịch vụ tương ứng. Quyền xem trước nội dung khi chưa tham gia cũng chưa có. | Duy trì trạng thái khả dụng đúng theo 001. Bộ phản ứng chờ Feature 003 là 👍 ❤️ 😂 😮 👏. |
| D | Hồi quy 001 | Lần chạy trước chỉnh sửa đã xác nhận các lệnh thật, Follow/Review, kiểm quyền, QR, reconnect và restart cùng DB. Chưa ghi nhận lỗi hồi quy ở các đường này. | Chạy lại toàn bộ suite sau chỉnh sửa, kèm ảnh mới. |

Mỗi phép so dùng cùng kích thước và trạng thái chức năng. Ảnh Dashboard dùng thư viện có dữ liệu, Presenter dùng Tiêu chuẩn/S1, Projector dùng S1 với QR bật hoặc tắt. Guest LIVE ở S4, Review ở S3. Join đang chọn Sinh viên và ô MSSV trống. Thao tác chỉ đặt trạng thái trong tab mockup riêng. Ảnh React dùng luồng thực trên DB test riêng của 001.

## Đề xuất nội dung trình chiếu dùng schema v1

Có thể chuẩn bị riêng bài “Quan sát vành đai Sao Thổ” với một slide title, một slide content cho mục tiêu quan sát và một slide có ba gạch đầu dòng để thảo luận. Dùng paragraph và bullets của v1. Khi có yêu cầu tạo dữ liệu, cấp presentation_id và rid riêng qua quy trình DEV được duyệt, giữ nguyên seed và các id của TicketBox. Hình ảnh và bố cục tự do cần Feature 002 đánh giá tương thích. Đợt này chỉ đề xuất.
