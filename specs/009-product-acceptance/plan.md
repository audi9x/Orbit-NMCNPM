# Kế hoạch kiểm tra trên bản bàn giao

1. Kiểm source, bộ test và các tác vụ còn thiếu theo SRS. Chụp dấu kiểm của dữ liệu DEV trước khi tạo dữ liệu nghiệm thu.
2. Hoàn thiện Dashboard và những đường vào AI còn thiếu. Dùng chung Gemini, Quiz Library, Canvas, cơ chế duyệt và hợp đồng lưu hiện có.
3. Build renderer, Nest và Next. Chạy bộ hồi quy trên PostgreSQL cách ly. Đo thêm 50 danh tính trong một lớp, với Presenter, Guest và Projector bằng Chrome.
4. Dạy một buổi trên DEV qua các giao diện thật. Đọc lại roster snapshot, revision, lượt công bố, điểm và Excel, đối chiếu với lịch sử trên Dashboard.
5. Phục vụ bundle đã kiểm tra trên localhost, đăng nhập và mở lớp nghiệm thu. Ghi số đo và các bước kiểm chứng vật lý vào biên bản.

## Kế hoạch hồi quy Cycles 1–7

Dùng `scripts/verify.mjs` và `tests/playwright.config.mjs` trên DB kiểm thử cách ly. Dùng `node scripts/verify.mjs upgrade` để kiểm nâng schema và bảo toàn dữ liệu. Giữ hợp đồng giao dịch và phân quyền theo SRS. Ghi kết quả vào [biên bản kiểm chứng](verification.md).
