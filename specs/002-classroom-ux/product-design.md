# Studio giảng dạy · Hồ sơ duyệt toàn sản phẩm

**Task 05.1 · Chờ người dùng duyệt UX/UI · 25/11/2026.** Dashboard là điểm bắt đầu để chuẩn bị bài, lớp và xem các buổi đã dạy. Trong tiết học, Presenter điều phối, Guest học trên thiết bị cá nhân, Projector chỉ đọc cảnh giảng viên chọn. [Mở danh mục tương tác](http://127.0.0.1:4173/review.html) · [Đặc tả](spec.md) · [Design System](design-system.md) · [Bằng chứng Chrome](product-verification.md)

## Điều hướng

```mermaid
flowchart LR
    Login["Login giảng viên"] --> Library["Bài giảng"]
    Library --> Manual["Soạn thủ công"]
    Library --> AI["Tạo từ chủ đề / đề cương"]
    Library --> PPT["Import PowerPoint"]
    Manual --> Editor["Slide Editor · Working"]
    AI --> Draft["Duyệt bản nháp"]
    PPT --> Draft
    Draft --> Editor
    Editor --> Preview["Preview → Sealed"]
    Preview --> Open["Mở phiên và chọn lớp"]
    Library --> Open
    Classes["Lớp học"] --> Excel["Import Excel → kiểm tra → xác nhận"]
    Excel --> Roster["Danh sách lớp"]
    Roster --> Open
    Open --> Presenter["Presenter"]
    Presenter --> Screen["Projector"]
    Presenter --> Join["QR / link"]
    Join --> Guest["MSSV hoặc Guest → Follow / Review / Focus"]
    Guest --> Chat["Chat phòng / Hỏi riêng"]
    Guest --> Quiz["Quiz Live → Quiz đã làm"]
    Presenter --> ClassReport["Thống kê riêng → chọn nội dung chiếu"]
    ClassReport --> Screen
    Presenter --> End["Kết thúc phiên"]
    End --> History["Lịch sử → Kết quả"]
```

### Các nhóm mở trực tiếp

| Vai trò | Điểm vào và cách sử dụng |
|---|---|
| Giảng viên | [Bài giảng](http://127.0.0.1:4173/?view=dashboard) · [Editor](http://127.0.0.1:4173/?view=editor&deck=waves) · [Lớp học](http://127.0.0.1:4173/?view=classes) · [Presenter](http://127.0.0.1:4173/?view=presenter) · [Kết quả](http://127.0.0.1:4173/?view=results) · [Lịch sử](http://127.0.0.1:4173/?view=sessions) |
| Sinh viên | [Tham gia lớp K24](http://127.0.0.1:4173/?view=join&session=demo-join-k24) · [Guest Desktop](http://127.0.0.1:4173/?view=guest) · [Guest Mobile có thể thao tác](http://127.0.0.1:4173/device.html?view=mobile-live&size=390x844) · [Thông tin phòng](http://127.0.0.1:4173/?view=room-info) |
| Máy chiếu | [Projector](http://127.0.0.1:4173/?view=projector) · [Câu hỏi](http://127.0.0.1:4173/?view=projector&example=prompt) · [Biểu đồ](http://127.0.0.1:4173/?view=projector&example=result) · [Top 3](http://127.0.0.1:4173/?view=projector&example=top) |

## Danh mục nghiệm thu

Mã A/B/C tương ứng danh mục 35 khả năng của đề bài. Những trạng thái dùng chung một màn hình có thể mở bằng thao tác ghi trong bảng. Các URL có tham số `example` và `stage` dành cho xem mẫu trực tiếp. Trong luồng dạy thử, mở Projector từ chính Presenter để liên kết đúng phiên.

| Mục | Màn hình / trạng thái | Thao tác duyệt |
|---|---|---|
| A1–A3 | Dashboard, danh sách, tạo bài | Bốn đích bên trái. Tìm kiếm, sắp xếp, preview, menu nhân bản, tạo Working. Danh mục có link tải/trống/lỗi. Tìm từ khóa lạ để xem trạng thái không có kết quả. |
| A4 | Slide Editor | Thêm, xóa, nhân bản, kéo đổi thứ tự hoặc dùng Lên/Xuống. Chọn đối tượng, kéo thân hoặc tay nắm, chỉnh thuộc tính, ghi notes. Thu hai panel, Undo/Redo, lưu, Preview, Seal, tạo Working kế tiếp. |
| A5 | Tạo bằng AI | Chọn chủ đề hoặc dán đề cương. Điền mục tiêu/số slide, thử lỗi rồi retry, chỉnh đề cương và chấp nhận. Mở từ thư viện để tạo bài hoặc từ Editor qua Nhập nội dung để bổ sung slide. |
| A6 | Import PPTX | Kéo/chọn tệp hoặc dùng fixture. Xem tải lên, phân tích, các slide và cảnh báo. Chuyển đổi rồi xác nhận để mở Editor chung. |
| A7–A9 | Lớp học, Import Excel, danh sách | Tạo/đổi tên lớp, mở danh sách, chọn .xlsx/.csv, xem trước, kiểm tra rồi xác nhận dòng hợp lệ. Mẫu có 50 sinh viên. Thử các trường hợp thiếu cột, trùng MSSV và dòng lỗi. |
| A10–A12 | Presenter, điều tiết Chat, điều khiển Quiz | Bố cục Tiêu chuẩn, Tập trung, Chuẩn bị. Dàn ý gập trái, slide và notes ở giữa, preview riêng dưới ba thẻ bên phải. Ba thẻ Phiên, Chat, Quiz. Host ghim/xóa, khóa Chat phòng, trả lời riêng hoặc chiếu câu hỏi ẩn danh. |
| A13–A15 | Thống kê từng Quiz, tổng buổi, thứ hạng | Chọn lớp/buổi/Quiz. Xem tám chỉ số, phân bố A–D từng câu, Top 3/5 và bảng đầy đủ. Tổng buổi có từng Quiz, số lượt tham gia, số lượt nộp, tổng câu đúng và cột điểm thưởng. |
| A16 | Lịch sử phiên | Mỗi hàng có bài, lớp, ngày, số người, số Quiz và trạng thái. Mở chi tiết đúng buổi, xem dự kiến nội dung Export Excel. |
| B17–B18 | Tham gia bằng MSSV hoặc Guest | Trong phiên gắn lớp, nhập ba ký tự để nhận tối đa sáu gợi ý. Chọn sinh viên hoặc nhập trọn MSSV, kiểm tra họ tên chỉ đọc và nhấn Tham gia phòng. Trong phiên mở, dùng tên/MSSV hoặc tên Guest theo chính sách. |
| B19–B21 | Guest Desktop đóng/mở Chat, Guest Mobile | Header một dòng. Toolbar tối đa 5 số trên desktop, 3 trên mobile. Chat desktop nằm giữa LIVE và Settings. Mobile dùng sheet. |
| B22–B24 | Settings, thông tin phòng, thành viên | QR và link cùng session, sao chép/chia sẻ, Host, số người, danh sách và trạng thái hiện diện. MSSV của người khác được rút gọn. |
| B25–B26 | Chat phòng, Hỏi riêng | Gửi, emoji theo tin, tin chưa đọc, xóa tin của mình. Chuyển thẻ để hỏi riêng và nhận phản hồi. |
| B27–B28 | Quiz Live và Quiz đã làm | Làm/nộp trên vùng trình chiếu. Xem biên nhận, lựa chọn, đúng/sai và giải thích theo quyền công bố cá nhân. |
| B29–B30 | Review, Focus | Chọn slide đã công bố, giữ Review khi Presenter chuyển tiếp, Về LIVE. Trong Focus chạm/click hiện mũi tên, thao tác tiếp tục đặt lại thời gian tự ẩn. |
| C31–C32 | Slide và QR tham gia | Mở cửa sổ Projector từ Presenter. Phiên mới mở với QR lớn. Thẻ Phiên cho mở lại QR lớn hoặc bật/tắt QR ở chân slide. |
| C33 | Quiz | Host chọn chiếu lời mời, đề hoặc đáp án từng câu. Trên Projector người xem đọc nội dung, trả lời bằng thiết bị cá nhân. |
| C34–C35 | Biểu đồ và bảng xếp hạng | Host chủ động chọn biểu đồ A/B/C/D hoặc Top 3/5, rồi trở lại slide. Kết thúc buổi hiển thị màn kết thúc. |

## Kịch bản dạy thử

1. Từ danh mục chọn **Dạy thử từ Login**, dùng form điền sẵn. Muốn bắt đầu ngay ở thư viện, chọn **Mở Dashboard**. Cả hai nút dùng cùng địa chỉ chia sẻ LAN. Mở **Lớp học → Tạo lớp → Import Excel**, dùng tệp mẫu, kiểm tra và xác nhận 50 sinh viên.
2. Vào **Bài giảng → Tạo bài giảng**. Trong Editor chọn **Nhập nội dung → Tạo bằng AI** hoặc **Import PowerPoint**. Duyệt đề cương/kết quả chuyển đổi, xác nhận thêm vào bài đang soạn. Sửa slide, lưu, Preview, niêm phong.
3. Chọn **Trình chiếu**, gắn lớp vừa tạo và mở Presenter. Mở Projector bằng nút trên Presenter. Trong tab mới cùng địa chỉ và cùng hồ sơ Chrome, mở link từ QR, nhập **SV00**, chọn **SV001**, kiểm tra tên rồi nhấn **Tham gia phòng**. Từ Guest mở Settings → Thông tin phòng để lấy lại QR.
4. Chuyển vài slide ở Presenter. Tại Guest quay lại slide cũ, chuyển tiếp ở Presenter để thấy Review giữ nguyên, sau đó bấm Về LIVE. Mở Chat, gửi tin, thả emoji, hoặc hỏi riêng.
5. Presenter vào **Quiz → Mở Quiz**. Guest Review nhận lời mời, chọn tham gia và nộp cả hai câu. Đóng Quiz. Mở thống kê riêng, chọn câu, so điểm/thời gian. Chủ động cấp quyền đáp án cho Guest, chiếu biểu đồ, rồi chiếu Top 3.
6. Kết thúc phiên, mở lịch sử, chọn **Xem chi tiết** của chính buổi vừa dạy. So sánh kết quả từng Quiz và cả buổi. Hai phiên lưu mẫu trong Dashboard có dữ liệu đối chiếu nhiều Quiz.

## Quyết định UX và nghiệp vụ đề nghị duyệt

| Quyết định | Hiệu lực trong thiết kế | Chủ thể thực thi khi triển khai |
|---|---|---|
| Bài giảng có Working và Sealed | Thư viện cho sửa trước buổi dạy. Mở phiên từ snapshot Sealed. Tạo Working tiếp theo giữ snapshot và notes riêng của buổi cũ. | 001 và 002 |
| Một mô hình nội dung, một Editor | Manual, AI, PPTX tạo cùng loại slide. Bản duyệt dùng trường v1 và phần mở rộng khung/ảnh/hình để thử thao tác. Hợp đồng v1 đang chạy hỗ trợ paragraph và bullets. | 002 định phiên bản tương thích, 004 và 005 trả bản nháp theo hợp đồng đó |
| Roster và danh tính | Khi gắn lớp, tra MSSV trước xác nhận. Tách danh sách lớp, người có mặt và Host. Cập nhật danh sách theo MSSV, giữ dữ liệu lớp và lịch sử của phiên đã dạy. | Chốt tại Specify của định danh/lớp |
| Chat và Hỏi riêng | Người gửi xóa tin của mình, Host điều tiết phòng. Khóa Chat phòng vẫn cho phép hỏi riêng. Chiếu câu hỏi chỉ dùng nội dung do Host chọn. | 003, quyền theo vai trò tại Nest |
| Bài nộp và công bố | Biên nhận lần nộp hợp lệ đầu tiên quyết định kết quả. Quyền xem cá nhân, cảnh biểu đồ và cảnh Top là ba hành động độc lập. Guest xem dữ liệu của mình. | 003, lọc dữ liệu trước khi truyền |
| Xếp hạng | Điểm giảm dần, thời gian hoàn thành tăng dần, thời điểm backend nhận bài hợp lệ tăng dần, rồi khóa định danh ổn định. Mỗi hạng chỉ có một người. Điểm thưởng là trường riêng. | 003, thời gian và điểm do backend tính |
| Công khai trên Projector | Thông báo Quiz, đề, đáp án, biểu đồ, Top hoặc QR do Presenter chọn. Top công bố tên hiển thị, điểm và thời gian. Chỉ Presenter có đầy đủ MSSV, bài nộp và notes. | Projection DTO riêng của 001/003 |

### Điểm cần người duyệt quyết định

- **Tra MSSV khi tích hợp backend.** Phạm vi truy vấn phải theo phiên và lớp được phép, có giới hạn tần suất và số kết quả để chống dò mã hàng loạt. Chỉ trả mã và tên cần cho thao tác chọn. Backend đối chiếu lại khi đăng ký. Giới hạn sáu dòng thuộc trải nghiệm hiển thị của bản mẫu.
- **Định danh trên thiết bị mới.** Bản mẫu cho tiếp tục trên trình duyệt cũ, từ chối MSSV/tên đã có trong phòng. Cần chốt cách giảng viên hỗ trợ sinh viên mất thiết bị trước khi đặc tả tích hợp.
- **Điểm cả buổi.** Mockup cộng điểm Quiz, cộng thời gian hợp lệ, dùng biên nhận cuối để phân hạng khi vẫn hòa. Người chưa nộp có hàng trong tổng buổi và hiển thị dấu gạch ở hạng. Điểm thưởng hiện riêng. Cần chốt điểm thưởng có ảnh hưởng đến xếp hạng cuối kỳ hay không.
- **Phạm vi tệp.** Mockup thể hiện dòng nào được thêm, dòng nào bỏ qua và lý do. Giới hạn kích thước, chính sách cập nhật thông tin đã tồn tại, hỗ trợ ảnh tĩnh từ PPTX và nội dung file export cần chốt tại Specify từng feature.

## Bố cục khi đang dạy

Header đặt mã phòng, số người và trạng thái cạnh nhau. Hàng tên bài chứa bộ chọn bố cục và Mở Projector. Giảng viên chuyển slide từ thanh Trước/Tiếp phía trên slide hoặc chọn mục trong Dàn ý. Cột giữa dành phần chiều cao còn lại cho slide sau khi tính vùng ghi chú. Cột phải đặt Phiên, Chat, Quiz phía trên và preview 16:9 phía dưới.

| Chế độ | Dàn ý và ghi chú | Cột phải |
|---|---|---|
| Tiêu chuẩn | Dàn ý mở, ghi chú mở gọn | Preview vừa, ba thẻ luôn với tới |
| Tập trung | Dàn ý ẩn, ghi chú gập | Cột hẹp, vẫn mở được Chat và Quiz |
| Chuẩn bị | Dàn ý và ghi chú mở | Ưu tiên chiều rộng và chiều cao cho slide sắp dạy |

Kéo cạnh trái cột phải để chia chiều rộng. Kéo đường phân cách dưới ba thẻ hoặc ngay trên ghi chú để chia chiều cao. Nhấp đúp đặt lại kích thước của thanh đang chọn theo chế độ hiện hành. Nút Dàn ý cạnh tên bài mở lại danh sách. Xem lớn và Hiện QR mở hộp thoại riêng, Escape trả về bàn điều khiển. Chỉ nút Chiếu QR lớn gửi lựa chọn lên Projector. Tùy chọn bố cục thuộc hồ sơ trình duyệt của giảng viên. [Mở Presenter](http://127.0.0.1:4173/?view=presenter)

## Lộ trình UI Foundation sau duyệt

| Thứ tự | Component dự kiến và đầu vào | Điều kiện Verify |
|---|---|---|
| 1 · Foundation / 001 | Token chung, Button, Input, Dialog, Popover/Sheet, Table, WorkspaceShell. PresenterShell cần hỗ trợ ba chế độ, thanh chia có bàn phím, khôi phục theo viewport và hai hộp thoại xem riêng. Kết nối Library, PresenterShell, GuestToolbar, FocusStage, RoomInfo và ProjectorStage với snapshot hiện hành. Login dùng component đã duyệt. | So ảnh 1366/390/320, quyền slide theo vai trò, Review và bàn phím. |
| 2 · 002 | DeckCard, EditorShell, ThumbnailRail, SlideCanvas, Inspector, Notes và Preview. Tái sử dụng Shared Renderer. Chốt schema mới và adapter tài liệu v1 trước migration. | Đối chiếu nội dung ở Editor/Presenter/Guest/Projector, immutable Sealed, thao tác Undo/Redo. |
| 3 · Lớp và 003 | ClassRoster, ImportPreview, JoinIdentity, RoomChat, PrivateThread, LiveQuiz, PersonalHistory, TeacherReports, ProjectionControls, SessionHistory. Bố trí theo feature nghiệp vụ được duyệt. | Uniqueness, chống chiếm danh tính, lọc theo vai trò, idempotency, server clock và từng quyền công bố. |
| 4 · 004 | AIRequest, OutlineDraft và DraftAcceptance, tích hợp Gemini phía máy chủ ở giai đoạn feature. | Retry giữ đầu vào, kết quả chờ duyệt, chấp nhận một lần vào Working. |
| 5 · 005 | FilePicker, ConversionPreview, CompatibilityWarnings, DraftAcceptance. | Đối chiếu fixture PPTX với hỗ trợ thực, ảnh tĩnh và phần bị bỏ qua. |

Mỗi feature tiếp tục theo **Specify → UX Approved → Plan → Tasks → Analyze → Implement → Verify**. Mốc duyệt mockup đã hoàn tất. Đợt UI Foundation triển khai US8 trên cùng nhánh theo hồ sơ [kế hoạch](plan.md), [tasks](tasks.md) và [nghiệm thu ứng dụng thật](foundation-verification.md). [Constitution](../../.specify/memory/constitution.md) · [SRS](../../docs/01-SRS.md) · [Architecture](../../docs/02-Technical-Architecture-and-Reuse-Assessment.md) · [Feature 001](../001-live-slide-session/spec.md)
