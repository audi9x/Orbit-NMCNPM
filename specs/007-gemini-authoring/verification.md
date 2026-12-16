# Feature 004 · Kiểm chứng FR-02 ngày 01/12/2026

T02 đã đạt. Phép kiểm trước khi sửa cho thấy yêu cầu 5 slide nhận về 4 slide vẫn có `warnings: []`. Nhánh Template-first chỉ kiểm độ dài mảng trong giới hạn 2–20. Bản sửa đối chiếu số thực nhận với số cần tạo trước khi cấp Preview.

## Kết quả trên bản build phát hành

Playwright sử dụng Google Chrome 158 trên Windows, NestJS thật và PostgreSQL 18.7 cách ly. Chỉ đầu cuối REST của Gemini được giả lập. Mỗi hàng dưới đây là một yêu cầu riêng trên cùng luồng trình duyệt.

| Số cần tạo | Gemini trả | Kiểm chứng |
|---|---:|---|
| 5 | 5 | Dashboard hiển thị đủ 5 lựa chọn trong Preview, không có cảnh báo. Đóng bản nháp. |
| 5 | 4 | Dashboard báo yêu cầu 5, thực nhận 4. Sửa tiêu đề, chấp nhận và mở Working có đúng 4 slide trong Editor. |
| 5 | 6 | Editor báo yêu cầu 5, thực nhận 6. Quay lại sửa yêu cầu rồi hủy. Nội dung trong PostgreSQL giữ nguyên. |
| Mặc định 5 | 4 | Editor báo rõ số mặc định và thực nhận. Chấp nhận, tải lại thấy 8 slide. Bốn slide ban đầu giữ nguyên. |
| 5 | 1 | API trả 422. Giao diện cho biết cần 5, thực nhận 1 và giới hạn 2–20. Không có thao tác xác nhận. |
| 5 | 21 | API trả 422 và cảnh báo tương ứng với 21. Đọc lại Working cho kết quả như trước cả hai lần từ chối. |

Bốn test Node và một kịch bản Chrome đạt. Test Node còn kiểm tra hai biên 2 và 20, mảng rỗng, yêu cầu bằng chữ, số thuộc chủ đề, phân biệt slide nguồn và slide cần tạo, cấu trúc sai, timeout và lỗi nhà cung cấp. Phép đếm số lần gọi REST xác nhận mỗi lần sinh chỉ có một yêu cầu tới Gemini. Kiểm thử mẫu bao phủ màu, họa tiết và nội dung Canvas của cả sáu thiết kế. [Test Node](../../tests/ai-templates.test.mjs) · [Lỗi nhà cung cấp](../../tests/content-api.test.mjs) · [Test Chrome](../../tests/content.spec.mjs)

Để chạy lại trên Windows sau khi cài các phụ thuộc của dự án, dùng PowerShell từ thư mục gốc. Lệnh cuối tạo cụm PostgreSQL kiểm thử riêng.

```powershell
npm run build
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
node scripts/verify.mjs gemini-count
```

Lượt này dùng phản hồi giả lập để chủ động tạo cả trường hợp thiếu và thừa slide. Lần gọi Gemini thật qua Dashboard và Editor ngày 27/11 có biên bản riêng. Các phép thử thực địa về thiết bị, Wi-Fi, người dùng lần đầu và phục hồi dữ liệu giữ trạng thái của kỳ nghiệm thu trước. [Gemini thật trên DEV](../008-pptx-import/verification.md#gemini-api-thật-trên-dev) · [Nghiệm thu sản phẩm](../009-product-acceptance/verification.md)
