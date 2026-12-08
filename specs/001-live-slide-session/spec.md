# Feature Specification · Phiên trình chiếu trực tiếp

**Nhánh** `001-live-slide-session` · **Ngày** 2026-11-23 · **Phạm vi** Lát cắt 001 theo Task 05.

## User Scenarios & Testing

### US1 · Mở bài và chiếu lên màn hình (P1)

Giảng viên có tài khoản cấp trước và bài mẫu TicketBox gồm sáu slide. Mở phiên hiển thị S1, ghi chú, slide kế tiếp và dàn ý trên laptop. Mở cửa sổ Projector để chiếu S1 và hiển thị QR/link vào phiên. Ca kiểm độc lập dùng một giảng viên và một cửa sổ màn chiếu.

1. Khi bắt đầu một phiên mới, chỉ S1 được công bố. Gửi lại thao tác mở cùng định danh trả về cùng phiên.
2. Khi chọn S2, màn chiếu chuyển sang S2. Tại S6, phần slide kế tiếp báo đã hết bài.
3. Cửa sổ chiếu chỉ đọc slide hiện tại. Ghi chú riêng ở lại màn hình Presenter.

### US2 · Hai Guest theo trực tiếp hoặc xem lại (P1)

Hai sinh viên dùng cùng link lớp trên hai điện thoại. Mỗi tab ban đầu theo giảng trực tiếp. Ca kiểm độc lập khởi tạo một phiên mới, hai Guest và một Presenter.

1. Khi lớp đến S2, Guest A chọn xem lại S1. Presenter nhảy đến S4. Projector và Guest B thấy S4, Guest A thấy S1 cùng chỉ báo đang giảng S4.
2. Presenter lùi về S2. S4 vẫn có trong lịch sử, S3 vẫn chưa công bố. Guest A bấm **Về bài giảng**, thấy S2 và tiếp tục theo lần chuyển sau.
3. Guest vào muộn nhận đúng trạng thái hiện hành. Tải lại tab đang xem lại vẫn giữ slide được phép.

### US3 · Bảo vệ và khôi phục trạng thái đã công bố (P1)

Mỗi lớp có tập công bố riêng. Ca kiểm độc lập tạo hai phiên cùng bài và sử dụng dữ liệu có dấu nhận biết riêng trong Notes và slide tương lai.

1. Guest yêu cầu trực tiếp S3 đã bị bỏ qua hoặc S5 chưa công bố bị từ chối. Guest của lớp khác và Projector đọc slide cũ cũng bị từ chối.
2. Sau khi mất và nối lại kết nối, người đang theo giảng thấy slide mới, người đang Review giữ lựa chọn hợp lệ. Một tab Presenter gửi lệnh đã lỗi thời nhận trạng thái đồng bộ để giảng viên chọn lại.
3. Khi giảng viên kết thúc phiên, các màn hình về trạng thái kết thúc. Quyền của phiên cũ hết hiệu lực.

### Edge Cases

Số thứ tự hiển thị trong dàn ý chỉ dành cho giảng viên. Hai tab điều khiển từ cùng phiên bản chỉ chốt một thay đổi. Phát lại đúng lệnh sau khi mất xác nhận trả lại kết quả cũ. Tắt QR giữ nguyên link tham gia.

## Requirements

### Functional Requirements

| Yêu cầu SRS | Phạm vi nghiệm thu của 001 | Story |
|---|---|---|
| FR-05, BR-03/13, AC-08 | Mở/kết thúc phiên bài mẫu, cấp link và QR theo phiên | US1, US3 |
| FR-06/07, BR-01, AC-08/09 | Dàn ý, notes, tiếp theo và màn chiếu độc lập chỉ đọc | US1 |
| FR-08, BR-03/04/05, AC-09/16 | Hai Guest, xem lại theo tab, về bài giảng và phục hồi | US2, US3 |
| FR-12, BR-01/05/13, AC-10/17 | Kiểm quyền theo phiên, tập công bố và phiên bản điều khiển | US3 |

### Key Entities

Bài mẫu gồm một phiên bản cố định và sáu slide. Một phiên có chủ, slide hiện tại, tập đã công bố và nhiều người tham gia. Projector có quyền riêng theo phiên. Trạng thái xem lại thuộc tab Guest.

## Success Criteria

- SC-01. Một giảng viên mở được bài mẫu và chiếu S1, cấp link/QR cho hai Guest.
- SC-02. Cả bốn màn hình thể hiện đúng từng bước S1 → S2 → S4 → S2, kể cả khi Guest A chọn xem lại và quay về.
- SC-03. Tất cả các lần đọc ngoài phạm vi trong US3 bị từ chối. Hai bản giao cho lớp đều vắng dấu nhận biết của Notes và slide chưa công bố.
- SC-04. Sau khi kết nối lại, từng tab phục hồi theo chế độ đã chọn và hai tab điều khiển cũ không ghi đè nhau.

## Assumptions

Giảng viên có tài khoản demo được cấp ở môi trường chạy. Hai danh tính Guest được tạo từ hai trình duyệt. Bài mẫu là dữ liệu tự soạn. Editor, quiz, AI, PPTX, media tải lên và thống kê sẽ có các feature riêng. AC-10/16/17 của toàn đồ án còn các trường hợp gắn với quiz và media. [SRS](../../docs/01-SRS.md)

## Bổ sung từ Cycles 1–7 · Realtime phiên bản

Head gộp theo nhịp, đồng bộ lại khi mất event hoặc reconnect, phát thay đổi sau commit. Hết hạn hoặc logout thu hồi subscription đã cấp. Ngữ nghĩa Live/Review và giới hạn projection giữ như AC gốc.
