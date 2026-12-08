# Hợp đồng PPTX

Dùng [hợp đồng nhập chung](../../007-gemini-authoring/contracts/intake.md). Ảnh nhúng hợp lệ được sao lưu thành media bất biến của bài. Trình phân tích không truy cập mạng. Kiểu phức tạp, font thay thế và định dạng chữ không biểu diễn được sinh cảnh báo gắn số slide và tên đối tượng. Tệp không có văn bản sử dụng được, gói hỏng hoặc vượt ngân sách trả lỗi trước khi ghi bài.

| Thành phần PowerPoint | Kết quả trong Orbit |
| --- | --- |
| Tiêu đề, text box, dòng và danh sách | Text box theo đúng thứ tự chồng lớp. Bullet lấy ở đoạn, layout hoặc master. Danh sách đánh số quy về số thập phân. Inspector và canvas cùng sửa đối tượng tiêu đề. |
| Chữ | Giữ tiếng Việt NFC, cỡ chữ, màu trực tiếp hoặc màu chủ đề và căn trái/giữa/phải. Canvas dùng serif và sans-serif. Một text box có một bộ định dạng. |
| Ảnh | Đọc ảnh nhúng, áp dụng vùng cắt được hỗ trợ, thu ảnh quá lớn xuống tối đa 2560 px mỗi chiều. Preview và bài đã nhập cùng dùng các byte ảnh đã kiểm. |
| Hình, nền và tỷ lệ | Rectangle và ellipse thành hình sửa được. Màu nền đơn được giữ. Định vị theo một hệ số cho cả hai trục, căn giữa bản nguồn trong canvas 16:9. |
| Ghi chú | Notes lưu riêng trên revision, giảng viên xem trong Preview/Editor. |
| Thành phần phức tạp | Bảng, chart, SmartArt, nhóm, audio/video và hình không đọc được có cảnh báo theo đối tượng. Hiệu ứng, góc xoay, viền, chuyển sắc và họa tiết master có giới hạn. |

Tiến trình Python đọc tệp qua stdin và trả JSON qua stdout, với timeout 30 giây và ngân sách đầu ra. Gói vượt 20 MiB nén, 100 MiB giải nén, 2.000 thành phần hoặc 100 slide bị từ chối. Worker kiểm gói và XML trước khi gọi python-pptx. Các phần tạm được giữ trong RAM của worker hoặc vùng preview kiểm quyền, còn biên nhận xác nhận tiếp tục tồn tại để xử lý gửi lặp sau restart.
