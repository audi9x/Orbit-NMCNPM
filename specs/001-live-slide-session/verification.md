# Verify · Phiên trình chiếu trực tiếp

Ngày 23/11/2026, nhánh `001-live-slide-session`. Kết quả dưới đây áp dụng cho bài mẫu TicketBox v1 và phạm vi của [đặc tả 001](spec.md).

## Kết quả chạy

Trên Windows x64, `npm ci` cài lại dependency từ lockfile. `npm test` build renderer, Nest và Next static export, rồi chạy trên cụm PostgreSQL 18.7 riêng. Migration và seed đều chạy hai lần trên cùng DB. Tổng cộng **6/6 ca đạt**, exit code 0, Playwright chạy với retries bằng 0.

| Tiêu chí | Bằng chứng quan sát được |
|---|---|
| SC-01 · Mở lớp | Presenter đăng nhập, mở bài sáu slide ở S1 và mở Projector. Một Guest dùng link. Guest còn lại dùng URL giải mã từ pixel của ảnh QR do chính Projector hiển thị. |
| SC-02 · Đồng bộ và xem lại | Cả lớp đi từ S1 đến S2. Khi Presenter nhảy S4, Projector và Guest Follow Live hiện S4. Guest Review vẫn xem S1 và thấy chỉ báo đang giảng S4. Sau khi Presenter lùi S2, Guest bấm **Về bài giảng**, thấy S2 rồi theo tới S6. |
| SC-03 · Phân quyền phía server | Guest đọc S4 đã công bố được 200. Khi phiên đã đi S1 → S2 → S4 → S2, đọc trực tiếp S3 hoặc S5 được 404. Guest thuộc phiên khác và Projector đọc slide cũ cũng được 404. Guest gửi lệnh điều khiển nhận 403. Snapshot lớp vắng các trường Notes, dàn ý và nội dung tương lai. |
| SC-04 · Phục hồi | Review giữ S1 qua tải lại và mất mạng. Guest Follow Live nối lại nhận S6. Guest vào muộn nhận đúng slide. Hai lệnh điều khiển cùng phiên bản cho một lần thành công và một 409. Gửi lại đúng lệnh đã commit nhận ACK cũ. Kết thúc phiên thu hồi quyền đọc và đưa ba màn hình lớp về trạng thái kết thúc. |

| Bộ kiểm | Số ca | Phạm vi |
|---|---:|---|
| [Slide JSON](../../tests/slides.test.mjs) | 2 | Projection theo danh sách trường công khai tới phần tử lồng nhau, schema version, ID phần tử và danh sách sai. |
| [API và Socket.IO](../../tests/api.test.mjs) | 3 | PostgreSQL thật, ticket một lần, snapshot theo vai trò, tập công bố từng phiên, quyền đọc trực tiếp, lệnh đồng thời và ACK sau commit. |
| [Playwright](../../tests/classroom.spec.mjs) | 1 | Bốn trang trong Chrome. Presenter và Projector chung một ngữ cảnh, hai Guest ở hai ngữ cảnh riêng với viewport 390 × 844 và 412 × 915. |

## Khởi động lại qua lệnh local

Đã chạy `npm run setup:local` và `npm run dev` bằng cấu hình local. Trang Presenter và health trả 200. Tài khoản demo đăng nhập, mở một phiên mới và chuyển từ S1 thẳng đến S4. Sau khi dừng cả Nest và PostgreSQL, chạy lại `npm run dev` với cùng thư mục dữ liệu. Presenter đọc lại đúng phiên ở S4 với controlVersion 2. Một Guest vào sau lần khởi động lại nhận tập công bố chính xác `[S1, S4]`, đọc S3 được 404. Kết thúc phiên thử nghiệm cho kết quả 410 ở đường đọc của Guest.

## Đối chiếu hồ sơ

Spec Kit 1.4.3 trên Windows dùng integration Codex, PowerShell và extension Git. Constitution v1.0.0, ba user story và bốn tiêu chí thành công dẫn về các FR/BR/AC của SRS. Checklist đặc tả đạt 16/16. Bước Analyze xác định kế hoạch cloud cần nói rõ đường đi cùng origin của HTTP và Socket.IO. Quyết định đã được ghi vào [plan](plan.md) và [research](research.md) trước khi triển khai.

Cả 26 tệp của bộ hồ sơ Task 01–04 khớp SHA-256 ban đầu. Thiết kế triển khai tiếp tục theo D04 và hợp đồng quyền của SRS. Các mốc sau sẽ cập nhật sơ đồ nếu vòng đời hoặc mô hình nghiệp vụ thay đổi.

## Phạm vi bằng chứng

Đã kiểm với Node.js 24.19.0, Next.js 16.4.6, React 19.3.1, NestJS 12.6.0 và Playwright 1.65.1. Việc quét bằng camera điện thoại thật, hiệu năng theo sĩ số lớp và triển khai trên hạ tầng cloud hoặc self-host thuộc các lần nghiệm thu sau. Editor, quiz, Gemini và PPTX có thứ tự triển khai trong [README](../../README.md).

## Hồi quy đăng nhập Presenter trên DEV

Ngày 23/11/2026, Chrome tại `localhost:4100` gửi đúng origin và hai giá trị lấy từ `.env`. Trước khi sửa, Nest trả `401 INVALID_LOGIN`. Email cũ ánh xạ đúng vào `demo-owner`, nhưng phép so Argon2id với mật khẩu trong tệp trả về sai. Seed cũ bỏ qua bản ghi đã tồn tại và từ chối mật khẩu DEV dưới 12 ký tự.

Sau khi seed đồng bộ đúng bản ghi, phép so Argon2id trả về đúng. Chrome nhận 401 với mật khẩu sai, 200 với tài khoản DEV trong tệp, 200 khi đọc thư viện và 201 khi mở TicketBox. Trang Presenter hiển thị S1 và đọc lại được sau reload. Cookie là HttpOnly, SameSite=Strict và chỉ gửi về host giảng viên. Đối chiếu bản ghi phiên và lịch sử công bố có từ trước cho cùng kết quả trước và sau đồng bộ.

`npm test` đạt **11/11** trên PostgreSQL 18.7 và Chrome, gồm sáu ca Feature 001 ban đầu và [năm ca hồi quy](../../tests/demo-account.test.mjs). Các ca mới kiểm đổi thông tin của chủ bài, seed lặp lại, trùng email với người khác, cấu hình DEV và việc chặn cả seed lẫn cookie demo ở Production.
