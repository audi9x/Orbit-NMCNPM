# Trạng thái UI theo vai

| Chủ sở hữu | Trạng thái | Thời gian sống |
|---|---|---|
| PostgreSQL / Nest 001 | thư viện, phiên, slide hiện tại, published, trạng thái QR, rev/controlVersion | theo hợp đồng 001 |
| Dashboard | truy vấn và cách xem thư viện | màn hình hiện tại |
| Presenter | preset, dàn ý, cỡ cột, chiều cao notes/preview | tùy chọn cục bộ của Presenter |
| Guest | con trỏ Review, URL mời đã dùng | sessionStorage theo sid và tab |
| Guest | Focus, settings, trạng thái overlay | màn hình hiện tại |
| Join | chế độ, chuỗi MSSV, kết quả từ adapter và lựa chọn | trong form; chỉ Guest có dịch vụ đăng ký |
| Projector | grant hiện có | sessionStorage của tab màn chiếu |

Overlay và thao tác bố cục không ghi DB. API vẫn là nguồn quyết định vòng đời và quyền.

US9 lưu môn học, chủ đề và ngày cập nhật trên bài giảng. Slide v1 tiếp tục dùng title, layout và elements. V2 thêm `visual` để mô tả bố cục thiên văn hoặc khung chữ theo chủ đề. Ghi chú nằm riêng trong DB và chỉ có trong snapshot giảng viên. Seed dùng khóa bài và revision ổn định, bỏ qua nguyên bài khi khóa đã tồn tại. [Migration](../../db/migrations/002_classroom_slide_design.sql) · [Seed DEV](../../db/seed-classroom.mjs) · [Kiểu và phép chiếu](../../packages/slides/src/visual.tsx)
