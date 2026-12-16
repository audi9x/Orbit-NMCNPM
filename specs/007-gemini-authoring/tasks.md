# Công việc

- [x] T01 Hợp đồng preview, quyền sở hữu, version, receipt và transaction Working.
- [x] T02 Gemini REST, validate đầu vào/ra, giới hạn, timeout và lỗi. Đã kiểm chứng số slide yêu cầu và mặc định, cảnh báo lệch số, từ chối kết quả ngoài giới hạn và quyết định duyệt tại Dashboard/Editor. [Biên bản FR-02 ngày 01/12/2026](./verification.md)
- [x] T03 Hai đường vào, duyệt đề cương, edit và lưu.
- [x] T04 Kiểm thử tích hợp và ghi nhận trạng thái nhà cung cấp trên DEV.
- [x] T05 Kiểm tra thiết kế thực tế của sáu mẫu, nguồn PowerPoint trong ô yêu cầu và Gemini thật từ Dashboard, Editor, Quiz. [Bàn giao sản phẩm](../009-product-acceptance/verification.md)

Ngày 27/11/2026, sau khi cấp khóa cho DEV, Google đã trả nội dung thật bằng `gemini-3.5-flash-lite` cho cả Dashboard và Editor. Giảng viên xác nhận hai bản nháp vào cùng một bài, nhập thêm PowerPoint rồi trình chiếu và chấm Quiz trên cùng revision. Khi kiểm tra model cấu hình `gemini-3.8-flash`, Google cho phép tra cứu model nhưng từng trả HTTP 503 vì tải cao. [Báo cáo nghiệm thu chung](../008-pptx-import/verification.md#gemini-api-thật-trên-dev)

## Đối chiếu thay đổi sau mốc 61/61 · Văn bản dài và AI theo slide

- Đối chiếu hành vi tại [đặc tả](spec.md) và module tại [kế hoạch](plan.md).
- Chạy lại tests/content-api.test.mjs, tests/content.spec.mjs và suite gemini-count cho commit đề nghị phát hành. Ghi môi trường, số đạt/trượt và phần chưa thử vào [biên bản kiểm chứng](verification.md).
- Giữ mốc nghiệm thu ban đầu. Hoàn tất các điều kiện release và nghiệm thu thực địa còn mở theo hồ sơ tương ứng.
