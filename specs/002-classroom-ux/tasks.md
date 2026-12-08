# Tasks · UI Foundation

Ưu tiên P1, cùng một lát cắt US8. Trình tự T001 → T002 → đường tích hợp T003–T006 → T007–T009.

- [x] T001 [US8] Chốt phạm vi sản xuất, quyền, nguồn dữ liệu và năm emoji trong spec.md, plan.md và design-system.md.
- [x] T002 [US8] Xây primitives, token và stage 16:9 ở apps/web/app/foundation; giữ nguyên Login.
- [x] T003 [US8] Nối thư viện, tìm kiếm, bảng/thẻ, mở phiên ở apps/web/app/page.tsx và foundation/dashboard.tsx với API presenter.
- [x] T004 [US8] Nối outline, commands, preview, notes và bố cục điều chỉnh cục bộ ở foundation/presenter.tsx.
- [x] T005 [US8] Join có Guest thật và combobox MSSV theo khả năng nguồn ở apps/web/app/join; Guest dùng published, Focus và Settings trong apps/web/app/guest.
- [x] T006 [US8] Đưa slide và QR của projector grant lên apps/web/app/screen/page.tsx.
- [x] T007 [US8] Kiểm build và TypeScript. Chạy tests/api.test.mjs và kiểm Nest restart cùng PostgreSQL trong scripts/verify.mjs.
- [x] T008 [US8] Chạy tests/classroom.spec.mjs cùng hồi quy Login, nhiều vai, responsive, quyền và lỗi JS. Chụp màn thật.
- [x] T009 [US8] Ghi kết quả, ảnh, file và giới hạn thực tế vào foundation-verification.md. Kiểm tra URL local.

## US9 · Tái sử dụng bản duyệt

- [x] T010 Trích bốn bài và tài nguyên thật, kiểm seed lặp và bảo toàn TicketBox.
- [x] T011 Mở rộng projection/renderer tương thích v1, kiểm quyền dữ liệu từng vai.
- [x] T012 Port markup, stylesheet, điều khiển và các trạng thái dùng được sang React.
- [x] T013 Kiểm thử 001, seed DEV và đối chiếu Chrome cùng bài ở desktop/mobile.

## Đối chiếu thay đổi sau mốc 61/61 · Các viewport Desktop và mobile

- Đối chiếu hành vi tại [đặc tả](spec.md) và module tại [kế hoạch](plan.md).
- Chạy lại tests/desktop-responsive.spec.mjs, tests/roster-field.spec.mjs và tests/approved-decks.spec.mjs cho commit đề nghị phát hành. Ghi môi trường, số đạt/trượt và phần chưa thử vào [biên bản kiểm chứng](foundation-verification.md).
- Giữ mốc nghiệm thu ban đầu. Hoàn tất các điều kiện release và nghiệm thu thực địa còn mở theo hồ sơ tương ứng.
