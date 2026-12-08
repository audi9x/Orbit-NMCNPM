# Tasks · Phiên trình chiếu trực tiếp

Nhánh 001. Đầu vào gồm [spec](spec.md), [plan](plan.md), [mô hình](data-model.md) và [hợp đồng](contracts/session.md). Chỉ đánh dấu sau khi có hiện vật và kiểm tra tương ứng.

## Nền tảng

- [X] T001 Tạo workspaces Node, build TypeScript/Next và cấu hình mẫu tại package.json, apps/ và .env.example.
- [X] T002 Viết migration khóa/ràng buộc, bộ chạy migration và seed idempotent trong db/ và scripts/.
- [X] T003 Chuẩn bị môi trường PostgreSQL local, origin riêng và tài khoản dev qua scripts/local.mjs.

## US1 · Giảng viên và màn chiếu

- [X] T004 [US1] Thực hiện SlidePublic và renderer ba layout tại packages/slides/.
- [X] T005 [US1] Tạo đăng nhập, chủ bài, mở phiên idempotent và vé Projector dùng một lần tại apps/api/src/.
- [X] T006 [US1] Màn hình Presenter và Projector cho bài mẫu, dàn ý, notes, QR tại apps/web/app/.

## US2 · Theo giảng và xem lại

- [X] T007 [US2] Xử lý chuyển slide, tập công bố, socket và snapshot tại apps/api/src/.
- [X] T008 [US2] Tạo luồng join, Follow Live, Review và Về bài giảng theo tab ở apps/web/app/.

## US3 · Phân quyền và phục hồi

- [X] T009 [US3] Kiểm tra vai trò, kết thúc phiên, phát lại, stale version và reconnect trong apps/api/src/ và apps/web/.
- [X] T010 [US3] Kiểm tích hợp bằng PostgreSQL thật cho giao dịch, đọc trực tiếp, grant và cô lập phiên ở tests/.
- [X] T011 [US2] Chạy kiểm thử bốn màn hình trong trình duyệt. Presenter và Projector dùng chung trình duyệt của giảng viên, hai Guest có ngữ cảnh độc lập. Kiểm xem lại, quay về và phục hồi tại tests/.
- [X] T012 Hoàn tất README.md, hướng dẫn môi trường và biên bản verify trong specs/001-live-slide-session/.

## Phụ thuộc và chạy độc lập

T001–003 cấp DB và công cụ cho các story. T004–006 cung cấp một phiên có thể chiếu. T007–008 bổ sung hai Guest. T009–011 kiểm các giới hạn quyền và đồng bộ trước khi ghi kết quả T012. Sau khi có hợp đồng, có thể xây UI Guest và truy vấn snapshot độc lập bằng hai fixture cùng schema.

## Đối chiếu thay đổi sau mốc 61/61 · Realtime phiên bản

- Đối chiếu hành vi tại [đặc tả](spec.md) và module tại [kế hoạch](plan.md).
- Chạy lại tests/api.test.mjs, tests/restart-session.mjs và tests/classroom.spec.mjs cho commit đề nghị phát hành. Ghi môi trường, số đạt/trượt và phần chưa thử vào [biên bản kiểm chứng](verification.md).
- Giữ mốc nghiệm thu ban đầu. Hoàn tất các điều kiện release và nghiệm thu thực địa còn mở theo hồ sơ tương ứng.
