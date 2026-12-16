# Spec Kit Analyze · trước triển khai US8

| Yêu cầu | Phần kế hoạch | Tasks | Kiểm rủi ro |
|---|---|---|---|
| UF-01 | thư viện | T002–003, T008 | đối chiếu chính xác kết quả API |
| UF-02 | Presenter | T004, T008 | resize, cuộn, notes, preview riêng |
| UF-03 | Guest | T005, T008 | published không liên tục, reconnect, reload |
| UF-04 | Join | T005, T008 | focus không mất và không giả xác nhận MSSV |
| UF-05 | Projector | T006–008 | quyền, vé một lần, QR thật |
| UF-06 | primitive / khả dụng | T001–006, T008 | Login cách ly CSS, reaction đợi 003 |
| UF-07 | hồi quy | T007–009 | restart trên cùng DB, nhiều client |

Đã đối chiếu Constitution, spec, plan, tasks và 001. Hai khác biệt so với prototype cần xử lý trong implementation là Join phải chờ xác nhận Guest và Dashboard không nhận được ngày sửa/số slide. Hợp đồng giải quyết cả hai. Không có xung đột kiến trúc hay yêu cầu chưa có task. SC của mockup không được tính là kết quả production.

## Đánh giá US9

Seed DEV mới được yêu cầu trực tiếp. Schema v2 giữ nhánh projection v1, dùng trường bố cục riêng và danh sách giá trị cho phép. Test riêng cho bài Working, đọc slide chưa công bố, dữ liệu qua restart, chạy seed nhiều lần và so nội dung/ảnh cùng viewport. Hành vi Editor, roster và các nghiệp vụ 003–005 tiếp tục theo lộ trình.
