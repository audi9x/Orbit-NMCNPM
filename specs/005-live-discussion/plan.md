# Kế hoạch

1. Thêm migration độc lập sau roster. Ghi tin, phản hồi, moderation, reaction và biên nhận cùng giao dịch. Tái sử dụng principal, kiểm Active và tập slide đã công bố.
2. HTTP đọc DTO đã lọc theo người gọi. HTTP và Socket.IO ghi qua cùng service. Sau commit, socket báo cho đúng phiên và đúng người nhận để tải trạng thái mới.
3. Chuyển class-chat.js sang một panel React với stylesheet đã duyệt. Tách bản nháp khỏi dữ liệu nhận realtime. Mở Chat qua toolbar desktop hoặc Settings trên điện thoại, giữ presenter presets và Focus.
4. Kiểm PostgreSQL cách ly, restart Nest, nhiều context Chrome, rồi nạp DEV không seed và tạo một phiên nghiệm thu riêng.

## Cập nhật triển khai · Tín hiệu sư phạm trong phiên

Thực hiện trong các module hiện có apps/web/app/foundation/presenter.tsx, chat.tsx, use-discussion.ts và apps/api/src/realtime.ts. Giữ hợp đồng giao dịch, phân quyền và tương thích các bản ghi trước thay đổi theo SRS. Kiểm bằng tests/discussion.spec.mjs và tests/restart-discussion.mjs. Kết quả của bản tích hợp ghi tại [biên bản kiểm chứng](verification.md).
