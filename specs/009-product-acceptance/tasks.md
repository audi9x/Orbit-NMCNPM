# Trạng thái Feature 006

- [x] T01 Kiểm tra các hồ sơ hiện hành, đối chiếu mẫu và hoàn thiện Dashboard.
- [x] T02 Tạo Quiz từ slide nguồn, duyệt và chạy lượt trên cùng revision. Hoàn thiện đường dùng chữ của slide đã nhập cho yêu cầu AI trong Editor.
- [x] T03 Hoàn tất hồi quy sản phẩm trên PostgreSQL riêng, đo đọc snapshot, chuyển slide và nộp bài ở tải 50 người học.
- [x] T04 Hoàn tất phiên DEV với Gemini thật từ Dashboard, Editor và Quiz, PPTX, Chat, niêm phong, điểm và Excel. Đọc lại kết quả trong PostgreSQL.
- [x] T05 Kiểm lại bản xuất cuối, khởi động DEV với `--no-seed`, đối chiếu dữ liệu cũ và bàn giao lớp nghiệm thu.

Các tác vụ phần mềm tách biệt với nghiệm thu thiết bị và trải nghiệm của người dùng thật. [Biên bản và dữ liệu demo](verification.md)

## Hồi quy Cycles 1–7 sau mốc 61/61

- Đối chiếu hành vi tại [đặc tả](spec.md) và module tại [kế hoạch](plan.md).
- Kiểm UI, nghiệp vụ, nâng schema và tính toàn vẹn dữ liệu trong môi trường cách ly. Ghi môi trường, số đạt/trượt và phần chưa thử vào [biên bản kiểm chứng](verification.md).
- Giữ mốc nghiệm thu ban đầu và theo dõi riêng các bước nghiệm thu thực địa còn mở.
