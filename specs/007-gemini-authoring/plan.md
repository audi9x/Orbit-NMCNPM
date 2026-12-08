# Kế hoạch

1. Chuẩn hóa bản xem trước theo Canvas v3 và tái sử dụng kiểm tra của Authoring.
2. Dùng REST generateContent, schema JSON giới hạn, khóa và model ở server. Chuyển bố cục bằng template của Orbit.
3. Dashboard và Editor dùng chung màn chọn mẫu theo `orbit-ai-template-picker-reference.tsx`, phần chỉnh đề cương và Preview hiện có. Hai đường vào tiếp tục dùng chung giao dịch xác nhận với PPTX.
4. Kiểm server giả lập HTTP cách ly tại ranh giới nhà cung cấp, Chrome và tình trạng cấu hình thật trên DEV.

## Cập nhật triển khai · Văn bản dài và AI theo slide

Thực hiện trong các module hiện có apps/api/src/{gemini,intake,intake-http}.ts và apps/web/app/{editor,intake}. Giữ hợp đồng giao dịch, phân quyền và tương thích các bản ghi trước thay đổi theo SRS. Kiểm bằng tests/content-api.test.mjs, tests/content.spec.mjs và suite gemini-count. Kết quả của bản tích hợp ghi tại [biên bản kiểm chứng](verification.md).
