# Kế hoạch triển khai
1. Migration thêm định nghĩa Quiz có phiên bản, câu/lựa chọn/nguồn, lượt, participation, biên nhận và điểm thưởng. Dùng lại session, danh tính, snapshot lớp và cơ chế giao dịch.
2. Nest lọc DTO riêng cho Host, người học và Projector. Đồng hồ máy chủ đóng lượt quá hạn sau restart. Socket.IO báo thay đổi sau commit và đếm các participant đang kết nối.
3. Tái sử dụng cấu trúc và class của `roles.js`, `views.js`, `reports.js`, `learning.js` và `teacher.js`. Cùng một mô hình báo cáo cho giao diện, Top và workbook ExcelJS.
4. Kiểm PostgreSQL cách ly và Chrome, kiểm hồi quy sát phạm vi. Sau khi đạt, migration trên DEV, restart --no-seed, chạy một buổi riêng đến Ended và đọc lại tệp tải qua Chrome.

## Cập nhật triển khai · Biến thể câu hỏi và báo cáo

Thực hiện trong các module hiện có apps/api/src/{quiz-library,quiz-live,quiz-reports,quiz-export}.ts và apps/web/app/quiz. Giữ hợp đồng giao dịch, phân quyền và tương thích các bản ghi trước thay đổi theo SRS. Kiểm bằng tests/content-api.test.mjs, tests/quiz-live.mjs và tests/quiz.spec.mjs. Kết quả của bản tích hợp ghi tại [biên bản kiểm chứng](verification.md).
