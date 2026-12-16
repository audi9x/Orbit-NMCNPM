# Implementation Plan · US8 UI Foundation

**Nhánh** 002-classroom-ux · **Ngày** 25/11/2026 · [Đặc tả US8](spec.md#us8--ui-foundation-kết-nối-phiên-thật-p1)

## Phạm vi và Constitution Check

Giữ monorepo Next.js static export, Nest modular monolith, PostgreSQL và Socket.IO. Một Shared Slide Renderer cho cả ba vai và preview. Tái sử dụng api, useView, quyền theo từng role và presenter controller. US8 sử dụng dữ liệu 001 sẵn có. US9 bên dưới bổ sung migration, mẫu hiển thị và các phép đọc cần cho bốn bài đã duyệt. Login có stylesheet riêng.

## Thứ tự triển khai

1. Token và primitive React ở apps/web/app/foundation. Slot 16:9 co theo cả hai chiều, nội dung dài cuộn trong vùng khi cần. Overlay dùng dialog native để giữ focus, Esc và khôi phục focus. Dùng cùng một surface cho popover/sheet.
2. Dashboard đọc thư viện có quyền. Điều hướng thư viện, lọc theo tiêu đề, hai cách xem và trạng thái chức năng chờ được thực hiện ở client.
3. Presenter nhận snapshot và callback đã có. Giữ requestId và expectedControlVersion cho lệnh điều khiển. Tách state chia cột, tỉ lệ Notes/preview và preset khỏi controller. Preview không gọi slide.select.
4. Join yêu cầu xác nhận Guest rồi mới gọi POST join. Tách autocomplete với adapter có thể hủy yêu cầu. Guest đọc published và slide theo role hiện có. Projector dùng token theo tab. Ba vai dùng chung stage.
5. Kiểm tra kiểu, xuất Next, chạy bộ 001 với PostgreSQL thật. Đo desktop/mobile và mất kết nối. Khởi động lại **chỉ tiến trình Nest trong DB test** và đọc lại bằng cùng cookie/grant. Ghi ảnh và kết quả.

## Rủi ro và kiểm soát

| Rủi ro | Quyết định và phép kiểm |
|---|---|
| Lộ slide tương lai hoặc ghi chú | Guest chỉ duyệt published; HTTP vẫn kiểm quyền. Test guest/projector và kiểm tra API của 001. |
| Giao diện thay đổi slide cả lớp | Resize, Notes, preview, Focus chỉ dùng React/storage của vai. So sánh hai màn công khai trước và sau khi đổi layout. |
| Mất địa chỉ mời, vé hoặc cookie | Giữ origin do backend cấp, URL mời thực trong tab Guest; fragment vé được đổi và xóa như 001. Không ghi thông tin đăng nhập/URL mang vé vào báo cáo. |
| Hiển thị thống kê hoặc danh tính sai | Dùng id/title của thư viện, slide từ snapshot và roster adapter tùy chọn. Hiển thị rõ trạng thái thiếu dịch vụ. |
| Control/reconnect sai sau thay giao diện | Giữ refresh dựa trên rev, thứ tự công bố và lệnh có phiên bản. Kiểm thử với hai Guest, một Projector và restart. |

Các quyết định, trạng thái và đường kiểm thử được ghi tại [research](research.md), [data model](data-model.md), [hợp đồng UI](contracts/ui.md) và [quickstart](quickstart.md).

## Điều chỉnh US9 được duyệt 26/11

Trích fixture và tài nguyên từ source chuẩn. Seed bốn bài qua khóa ổn định trong transaction DEV, giữ nguyên các hàng đã có. Migration cộng thêm metadata bài và bố cục JSONB cho slide v2, giữ nguyên v1 và lịch sử migration. Renderer dùng hai template chỉ đọc với danh sách theme/asset cố định, dựng chữ và ảnh riêng. API chỉ đọc metadata thư viện, bìa lời mời và preview được kiểm quyền. Presenter và phòng dùng snapshot cùng Socket.IO của 001. So sánh Chrome trên cùng bài sau tích hợp.

## Cập nhật triển khai · Các viewport Desktop và mobile

Thực hiện trong các module hiện có apps/web/app/{foundation,editor,guest,quiz}. Giữ hợp đồng giao dịch, phân quyền và tương thích các bản ghi trước thay đổi theo SRS. Kiểm bằng tests/desktop-responsive.spec.mjs, tests/roster-field.spec.mjs và tests/approved-decks.spec.mjs. Kết quả của bản tích hợp ghi tại [biên bản kiểm chứng](foundation-verification.md).
