# NMCNPM Constitution

## Core Principles

### I. Mỗi feature giao được một hành vi của lớp học

Dẫn FR, BR và AC của [SRS](../../docs/01-SRS.md) ở từng feature. Mỗi user story có tình huống độc lập và bằng chứng kiểm thử. Lát cắt đầu đi từ một bài mẫu đến hai Guest theo giảng và xem lại. Quiz, Gemini và nhập PPTX có feature riêng.

### II. Một mô hình slide, nhiều góc nhìn

Renderer React dùng Slide JSON có phiên bản. Máy chủ tạo DTO theo vai trò trước khi gửi. Notes, dàn ý toàn bài và slide tương lai chỉ được phục vụ trong phạm vi quyền của Presenter. Giao diện hiển thị văn bản từ dữ liệu theo schema.

### III. PostgreSQL quyết định trạng thái phiên

Một NestJS modular monolith xử lý HTTP và Socket.IO qua cùng quy tắc. Con trỏ hiện tại, tập đã công bố, biên nhận và phiên bản thay đổi trong một giao dịch. ACK và thông báo thành công phát sau commit. Snapshot theo vai trò phục hồi sự kiện mất. Con trỏ Review thuộc từng tab.

### IV. Quyền được kiểm ở đường đọc và đường ghi

Xác thực chủ bài, phiên và vai trò trên server. Presenter dùng cookie riêng của origin giảng viên. Projector dùng vé một lần đổi lấy quyền chỉ đọc. Guest chỉ đọc slide đã công bố của phiên đang tham gia. Mỗi thay đổi quyền phải có ca kiểm thử cho trường hợp được phép và bị từ chối.

### V. Môi trường thay đổi bằng cấu hình

Đóng gói frontend tĩnh và một backend chạy liên tục. Truyền origin, địa chỉ lắng nghe, kết nối PostgreSQL và secrets qua môi trường. Mọi thay đổi DB có migration chạy được trên PostgreSQL. Git chỉ chứa cấu hình mẫu và nội dung được phép phân phối.

### VI. Mỗi bản cài đặt sở hữu dữ liệu nghiệp vụ riêng

Dữ liệu nghiệp vụ thuộc cụm PostgreSQL đã ghi dữ liệu đó. Các bản cài đặt có thể cùng source, phiên bản ứng dụng, schema và lịch sử migration với dữ liệu nghiệp vụ khác nhau. Tiêu chí nghiệm thu dữ liệu áp dụng riêng cho mỗi bản cài đặt.

## Kiến trúc và phạm vi

[Architecture](../../docs/02-Technical-Architecture-and-Reuse-Assessment.md) là căn cứ chọn Next.js, React, TypeScript, NestJS, PostgreSQL, Socket.IO, Gemini và python-pptx. Mã nghiệp vụ phải chạy được với cấu hình local, dịch vụ hosting tách rời và self-host. Chỉ thêm phụ thuộc khi giải quyết nhu cầu của feature đang thực hiện.

## Phát triển và nghiệm thu

Đi từ Constitution, Specify, Plan, Tasks, Analyze đến Implement rồi kiểm chứng các tiêu chí đã viết. Lỗi code cần bản sửa và test hồi quy phù hợp. Lỗi thiết kế cần sửa đúng mục tham chiếu. Thay đổi nghiệp vụ cần quyết định riêng. Ghi nhận ảnh hưởng sơ đồ trong hồ sơ feature và đồng bộ ở mốc ổn định.

## Governance

Kiểm các nguyên tắc khi duyệt plan và khi xác nhận feature. Nếu cần sửa hiến chương, ghi lý do, ảnh hưởng và cách chuyển tiếp trong thay đổi được review. Tăng MAJOR khi bỏ hoặc đổi nghĩa nguyên tắc, MINOR khi thêm nguyên tắc và PATCH cho diễn đạt. SRS và Architecture tiếp tục quy định nghiệp vụ và hợp đồng chi tiết.

Thay đổi ngày 2026-12-06 bổ sung nguyên tắc VI để làm rõ ranh giới dữ liệu. Áp dụng khi lập plan và review thay đổi dữ liệu. Các migration đã chạy giữ nguyên.

**Version**: 1.1.0 | **Ratified**: 2026-11-23 | **Last Amended**: 2026-12-06
