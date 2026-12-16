# Kế hoạch

Dùng python-pptx trong tiến trình con có timeout. Kiểm gói ZIP, quan hệ, XML và ngân sách tài nguyên trước khi ánh xạ. Không giải nén ra đĩa. Ánh xạ các thành phần hỗ trợ sang Canvas v3 và đưa ảnh qua kho media hiện hành khi xác nhận. Dùng lại luồng upload/preview trong studio-flows.js. Kiểm PPTX thật, nhiều loại đối tượng, ảnh qua phiên và hồi quy tích hợp trên một lần cập nhật DEV.

## Cập nhật triển khai · Cảnh báo PPTX theo revision

Thực hiện trong các module hiện có scripts/pptx/worker.py, apps/api/src/{intake,authoring}.ts và db/migrations/012_slide_import_warnings.sql. Giữ hợp đồng giao dịch, phân quyền và tương thích các bản ghi trước thay đổi theo SRS. Kiểm bằng tests/pptx-conversion.py và tests/content-api.test.mjs. Kết quả của bản tích hợp ghi tại [biên bản kiểm chứng](verification.md).
