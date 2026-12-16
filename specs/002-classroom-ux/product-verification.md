# Biên bản kiểm tra Chrome · Task 05.1

**Ngày 25/11/2026. Đối tượng kiểm tra là bộ mockup toàn sản phẩm.** Chrome 158.0.8127.88 và Playwright 1.65.1 chạy trên Windows. Mỗi lượt dùng hồ sơ trình duyệt tạm và danh tính mẫu. Máy chủ phục vụ UI từ cổng 4173. [Danh mục đang chạy](http://127.0.0.1:4173/review.html) · [Hồ sơ và sơ đồ điều hướng](product-design.md)

**Kết quả** · 33/33 nhóm kiểm tra Playwright đạt, 0 lỗi JavaScript được ghi nhận. Ma trận responsive bao phủ 70 tổ hợp màn hình và kích thước. Bộ duyệt có 39 mục, gồm 38 ảnh mới và ảnh Login đã duyệt. Trong fixture tổng buổi, SV003 có 40 điểm từ hai Quiz và 5 điểm thưởng ở cột riêng.

## Nghiệm thu tối ưu Presenter

Chrome 158.0.8127.88 và Playwright 1.65.1 đã chạy **26/26 nhóm kiểm thử Presenter**, gồm **12 tổ hợp** của ba chế độ trên bốn viewport. Cả 12 tổ hợp có chiều cao tài liệu bằng chiều cao viewport, thanh điều khiển nằm trọn trong màn hình và cả hai slide giữ tỷ lệ 16:9. Bộ kiểm đối chiếu khung bao và phần tử nhận click ở tâm mỗi nút, đồng thời theo dõi lỗi JavaScript. Kết quả là 0 lỗi. [Mở Presenter](http://127.0.0.1:4173/?view=presenter) · [Kịch bản Playwright](verify-presenter-workspace.mjs)

### Số đo trước và sau

Đơn vị là CSS pixel, kích thước slide làm tròn đến pixel gần nhất. Cột giới hạn ghi chiều rộng hai biên mà thanh chia cho phép trong viewport đó.

| Viewport | Chiều cao trang cũ → mới | Slide hiện tại cũ → Tiêu chuẩn | Preview cũ → Tiêu chuẩn | Giới hạn cột phải |
|---|---:|---|---|---:|
| 1280×720 | 806 → 720 | 619×348 → 723×406 | 185×104 → 251×141 | 300–497 |
| 1366×768 | 856 → 768 | 704×396 → 772×434 | 185×104 → 268×151 | 300–531 |
| 1440×900 | 923 → 900 | 820×461 → 816×459 | 185×104 → 283×159 | 300–560 |
| 1920×1080 | 1083 → 1080 | 1096×617 → 1160×653 | 185×104 → 352×198 | 300–600 |

Ở 1366×768, preview cũ bắt đầu tại y=711 và kết thúc tại y=815. Người dạy phải cuộn trang để thấy 47 px cuối. Với bố cục mới, header phòng, tên bài, hai slide và cả hai nút chuyển slide đều có mặt ngay khi mở. Ở 1440×900, chế độ Tiêu chuẩn dành thêm chiều rộng cho preview và slide giữa hẹp hơn 4 px so với bản cũ.

| Bố cục trên laptop 1366×768 | Slide hiện tại | Slide kế tiếp | Cột phải | Notes |
|---|---:|---:|---:|---:|
| Tiêu chuẩn | 772×434 | 268×151 | 339 | 78 |
| Tập trung | 969×545 | 204×115 | 300 | 37 |
| Chuẩn bị | 620×349 | 475×267 | 491 | 163 |

### Đối chiếu với thao tác của giảng viên

Bản cũ có các mục gập. Để đối chiếu với các chế độ mới, cột trước ghi lại thao tác gần nhất thực hiện được lúc đó trên viewport thật ở 1366×768.

| Tình huống | Trước | Sau |
|---|---|---|
| Tiêu chuẩn | Mở phòng | Bàn điều khiển vừa một viewport |
| Tập trung | Gập Dàn ý và Notes | Chế độ Tập trung |
| Chuẩn bị | Cuộn xuống preview và Notes | Chế độ Chuẩn bị |
| Dàn ý ẩn | Gập danh sách trong cột cũ | Ẩn cả cột Dàn ý |
| Slide kế tiếp mở rộng | Preview cố định 185 px | Kéo ranh giới hoặc mở hộp thoại Xem lớn riêng |
| Ghi chú mở rộng | Notes dưới slide | Kéo tăng chiều cao, cuộn độc lập với bài 48 slide và Notes dài |
| Xem QR trên Presenter | QR đặt sẵn trong cột phải | Hộp thoại riêng |

### Hành vi đã kiểm chứng

- Playwright kéo chuột qua nhiều điểm trên ba thanh chia, kéo theo hai chiều, kiểm tra hai biên và nhấp đúp khôi phục preview. Dàn ý mở lại đúng bề rộng. Gập Notes sau khi kéo cao cấp lại diện tích cho slide. Tải lại khôi phục lựa chọn và kích thước. Khi chuyển từ 1920×1080 về 1280×720, giá trị hữu hiệu được giới hạn lại.
- Mở riêng slide 06 khi Presenter đang dạy slide 05 và Guest đang Review slide 01. Đóng bằng Escape trả focus về Xem lớn. Slide 06 vẫn ở ngoài tập đã công bố. Nút Tiếp và Xem lớn chuyển sang trạng thái cuối bài đúng lúc.
- Mã QR đọc bằng bộ giải mã trong Chrome trùng link tham gia trong clipboard và đúng mã phiên. Hiện QR giữ nguyên cảnh Projector. Chiếu QR lớn đưa mã lên Projector. Công tắc QR chân slide bật/tắt đúng phần chân. Các bản mẫu Guest và Projector chỉ đồng bộ thời gian thực giữa các tab cùng origin và hồ sơ trình duyệt.
- Kiểm Chat hai chiều, bản nháp sau khi kéo/chuyển thẻ/đổi chế độ, mở và đóng Quiz, thống kê riêng, công bố biểu đồ, cấp quyền xem đáp án và kết thúc phiên trên ba màn hình. Bài soạn có 48 slide dùng chung renderer cho slide hiện tại và preview. Dàn ý, danh sách người tham gia và ghi chú dài cuộn độc lập với trang.
- Bộ hồi quy toàn mockup đối chiếu cả Guest và Projector ở bảy viewport, gồm luồng Follow/Review, QR, Chat, Quiz và quyền công bố. Thay đổi trong mã dùng chung chỉ thêm badge ở nhánh header giảng viên và gắn bộ xử lý bố cục tại đường vào Presenter.

### File của vòng Presenter

| Hạng mục | File |
|---|---|
| Giao diện và tích hợp | [roles.js](prototype/roles.js) · [views.js](prototype/views.js) · [app.js](prototype/app.js) · [interaction.css](prototype/interaction.css) |
| Điều khiển bố cục và kiểm thử mới | [presenter-workspace.js](prototype/presenter-workspace.js) · [verify-presenter-workspace.mjs](verify-presenter-workspace.mjs) |
| Hồ sơ Task 05.1 | [Đặc tả US5, UX-17/18, SC-09](spec.md) · [Thiết kế và lộ trình UI Foundation](product-design.md) · [Design System](design-system.md) · [Checklist](checklists/requirements.md) · biên bản này |

Lệnh chạy riêng từ thư mục gốc khi preview đang mở. Thêm `--capture` để cập nhật ảnh của bố cục mới.

```powershell
node specs/002-classroom-ux/verify-presenter-workspace.mjs
```

## Nghiệm thu Join và gợi ý MSSV

Lớp K24 có 50 sinh viên mẫu. Trên máy tính hoặc điện thoại, nhập **SV00**, chọn **SV002** để thấy **Trần Khánh Linh**, rồi nhấn **Tham gia phòng**. Nhập trọn mã cũng xác nhận họ tên. Với phiên mở, sinh viên tiếp tục tự khai MSSV và tên. Chế độ Guest nhận tên hiển thị theo chính sách phiên. [Join Desktop](http://127.0.0.1:4173/?view=join&session=demo-join-k24) · [Join Mobile 390×844](http://127.0.0.1:4173/device.html?view=join&session=demo-join-k24&size=390x844)

**Nguyên nhân đã tái hiện.** Trên Join cũ, nhập `SV00`, đặt caret ở vị trí 2, rồi đổi trạng thái QR từ tab thứ hai của cùng phiên. Sự kiện Web Storage chạy lại hàm render và thay toàn bộ form qua `root.innerHTML`. Chrome ghi nhận ô cũ rời DOM, ô mới rỗng, caret về 0 và focus chuyển sang `BODY`. Đường đối chiếu MSSV cũ cũng dựng lại form để hiện tên.

**Cách sửa.** Trong cùng phiên và chế độ, Join giữ nguyên input cùng form. Lọc trực tiếp trong snapshot lớp, từ ba ký tự, tối đa sáu dòng. Họ tên chỉ đọc và dấu xác nhận cập nhật ngay. Khi có composition, trình duyệt giữ chuỗi đang soạn và Join đối chiếu sau sự kiện kết thúc. Nhấp, chạm hoặc Enter chọn gợi ý. Đăng ký vẫn qua kiểm tra trùng của phiên khi người dùng nhấn nút tham gia.

**Playwright trên Chrome 158.0.8127.88.** Đạt 20/20 nhóm Join và 33/33 nhóm hồi quy toàn mockup. Cả hai bộ ghi nhận 0 lỗi JavaScript. Bảng đo cùng DOM trước và sau khi dropdown xuất hiện. [Bộ kiểm thử Join](verify-join-autocomplete.mjs) · [Bộ hồi quy](verify-preview.mjs)

| Viewport | Dịch chuyển ô MSSV | Thay đổi chiều cao form | Lần mất focus khi lọc | Chiều cao dòng nhỏ nhất |
|---|---:|---:|---:|---:|
| 1366×768 | 0 px | 0 px | 0 | 44 px |
| 1440×900 | 0 px | 0 px | 0 | 44 px |
| 390×844 | 0 px | 0 px | 0 | 44 px |
| 320×568 | 0 px | 0 px | 0 | 44 px |
| 844×390 | 0 px | 0 px | 0 | 44 px |

- Chrome giữ cùng input, vùng chọn và chuỗi nhập qua lần cập nhật trạng thái cùng phiên từ tab khác. Đã kiểm mũi tên, Enter, Escape, Tab, một lần nhấp/chạm, thay MSSV và xóa xác nhận cũ. Cuộn đến gợi ý thứ sáu chỉ dịch nội dung danh sách.
- Đã kiểm composition tiếng Việt bằng giao thức DevTools của Chrome, thay đổi viewport xuống 390×345 và mô phỏng phần viewport nhìn thấy chỉ cao 315 px trong khi chiều cao bố cục giữ nguyên. Dropdown vẫn tiếp cận được, quay lên trên khi thiếu chỗ. Bàn phím mềm, hoạt ảnh và hành vi cuộn thực tế của Chrome Android và Safari iOS chưa được thử trên thiết bị vật lý.
- Đã kiểm các trạng thái đang tải, không có kết quả, danh sách lỗi, lớp trống và mất mạng. Sau khi kết nối lại, Join tra chuỗi mới nhất và giữ focus. Gõ mã trùng bị từ chối, danh tính hợp lệ có thể vào lại bằng trình duyệt cũ. Sau đăng ký, màn Guest hiển thị đúng bài.
- Hai phiên có danh sách khác nhau được kiểm độc lập. Với link Join mới mở trong hồ sơ khác, mockup chỉ dựng lại bộ sinh viên mẫu khi mã và tên của danh sách nguồn khớp mẫu. Link của lớp tùy chỉnh mang mã phiên và tên lớp. Khi thiết bị thiếu snapshot lớp, Join báo thiếu danh sách. Các link mockup cũ mang riêng sĩ số tiếp tục dùng quy ước dữ liệu mẫu của phiên bản đó. Khi tích hợp dữ liệu thật, cần truy vấn có quyền theo phiên, giới hạn tần suất, giảm dữ liệu trả về và kiểm tra lại MSSV lúc đăng ký.

**File của vòng Join**

| Hạng mục | File |
|---|---|
| Form, gợi ý và link tham gia | [roles.js](prototype/roles.js) · [app.js](prototype/app.js) · [join-autocomplete.js](prototype/join-autocomplete.js) · [layout.css](prototype/layout.css) · [invitation.js](prototype/invitation.js) |
| Kiểm thử và danh mục duyệt | [verify-join-autocomplete.mjs](verify-join-autocomplete.mjs) · [verify-preview.mjs](verify-preview.mjs) · [scenarios.mjs](prototype/scenarios.mjs) |
| Hồ sơ Spec Kit Task 05.1 | [US1, UX-19 và SC-10](spec.md) · [Design System](design-system.md) · [Thiết kế sản phẩm](product-design.md) · [Checklist](checklists/requirements.md) · biên bản này |

Để chạy lại khi preview đang mở, dùng lệnh sau từ thư mục gốc. Tùy chọn `--capture` cũng ghi lại ảnh của năm viewport.

```powershell
node specs/002-classroom-ux/verify-join-autocomplete.mjs --capture
```

## Luồng xuyên suốt

| Bước | Bằng chứng quan sát trong Chrome |
|---|---|
| 1–2 | Đăng nhập bằng form mẫu điền sẵn. Tạo lớp mới. Xem trước 50 dòng, kiểm tra rồi xác nhận. Danh sách lớp sau xác nhận có 50 sinh viên. |
| 3–6 | Tạo một bài Working. Thêm đề cương AI vào đúng bài đó, thử lỗi và retry, chỉnh đề cương trước khi nhận. Sửa văn bản, kéo và đổi kích thước hình, Undo/Redo, ghi notes, Save, Preview, Seal. |
| 7–10 | Mở phiên Sealed gắn đúng lớp. Mở cửa sổ Projector, giải mã QR và đối chiếu với link Presenter. Tại viewport điện thoại, nhập MSSV không tồn tại, sau đó nhập SV001 và xác nhận đúng tên. QR mở lại từ Guest dẫn tới cùng phiên. Một hồ sơ Chrome độc lập mở được phần nội dung công khai mang theo link. |
| 11–13 | Presenter chuyển slide. Guest theo LIVE, giữ trang khi Review, quay lại đúng slide live. Gửi Chat, thả emoji, ghim, khóa Chat công cộng, trả lời riêng và xóa tin đúng vai trò. |
| 14–16 | Guest ở Review nhận lời mời Quiz. Chọn hai đáp án và nộp, nhận biên nhận chỉ đọc. Sau khi đóng, lịch sử vẫn giấu đáp án cho tới khi Host cấp quyền. |
| 17–19 | Báo cáo riêng có tám chỉ số và bốn lựa chọn mỗi câu. Mở báo cáo giữ nguyên Projector. Chiếu biểu đồ trước khi công bố đáp án cá nhân, cấp quyền để Guest thấy **20/20**, rồi chiếu Top 3/5 và đáp án. Projector không có MSSV hoặc notes riêng trong nội dung hiển thị. |
| 20–21 | Kết thúc làm Guest và Projector chuyển sang màn kết thúc. Lịch sử dẫn tới đúng buổi vừa dạy, bảng tổng buổi có 50 sinh viên. Export Excel mở bản xem trước các cột. |

Các nhóm kiểm bổ sung bao gồm Dashboard tải/trống/lỗi/tìm kiếm, luồng AI từ đề cương, PPTX sai định dạng và chuyển đổi, Excel thiếu cột/trùng/dòng lỗi, cảnh báo chưa lưu, sắp xếp thumbnail bằng chuột, bản Working kế tiếp, khôi phục danh tính, khóa cuối khi hòa hạng, nhiều Quiz, Focus, các link ảnh và thiết bị mô phỏng. [Kịch bản xuyên suốt](verify-preview.mjs) · [Kịch bản bổ sung và responsive](verify-studio.mjs)

## Responsive và đối chiếu ảnh

Chiều cao là pixel CSS đo từ hình chữ nhật thực của slide và panel khi mở Chat. Ma trận dùng 10 đường dẫn ở mỗi kích thước, kiểm cả biên của nút trong toolbar và tỷ lệ canvas. Chat trên điện thoại mở thành sheet.

| Viewport | Số nút số Guest khi đủ slide đã công bố | Chat / slide | Kiểm tra trọng tâm |
|---|---:|---|---|
| 1920×1080 | 5 | 828 / 828 px | Dashboard màn rộng, công cụ giảng viên, Projector |
| 1440×900 | 5 | 576 / 576 px | Bố cục ba vai trò, QR và Quiz |
| 1366×768 | 5 | 546 / 546 px | Dashboard và Editor, hai panel tách khỏi canvas |
| 390×844 | 3 | Bottom sheet | Chat và Settings trên điện thoại |
| 320×568 | 3 | Bottom sheet | Header một dòng, Về LIVE và các nút nằm trong toolbar |
| 844×390 | 3 | Bottom sheet | Guest ngang, slide và toolbar nằm trong viewport |
| 820×1180 | 5 | 275 / 275 px | Guest tablet, toolbar thu gọn khi mở Chat |

38 ảnh PNG mang tiền tố `p-` được chụp cho vòng này. Danh mục có thêm ảnh Login từ vòng đã duyệt. Khi xem ảnh desktop, đã chỉnh bìa Sao Thổ để hòa với nền, thu gọn thao tác thumbnail để luôn với tới trên laptop, và cân lại vùng ghi chú của Presenter. Ảnh điện thoại cho phép so trực tiếp không gian dành cho slide, bottom sheet và Quiz.

| Nội dung | Các trạng thái đã chụp |
|---|---|
| Thư viện và soạn bài | Dashboard laptop · Desktop 1920 · Editor · AI · PPTX |
| Lớp học | Quản lý lớp · Kiểm tra Excel · Danh sách |
| Dạy và học | Presenter · Chat desktop · Guest mobile · Review 320 · Chat di động · Focus ngang |
| Quiz và kết quả | Quiz Live · Kết quả cá nhân · Thống kê riêng · Tổng buổi · Top trên Projector · QR trên Projector |

## Phạm vi dữ liệu và chạy lại

Không gian mockup dùng dữ liệu mẫu riêng trong Web Storage. Để các vai trò cùng nhận thay đổi, mở Dashboard từ danh mục, rồi dùng các tab trong cùng hồ sơ Chrome và cùng địa chỉ LAN. Khi mở bằng một thiết bị hoặc hồ sơ độc lập, QR mang mã phiên, chính sách và phần xem trước của slide hiện tại. Đồng bộ đa thiết bị thật, xác minh danh tính và phân quyền dữ liệu thực thuộc các feature triển khai. Kiểm thử viewport và giải mã QR bằng Chrome chỉ xác nhận hành vi trình duyệt. Khả năng camera vật lý bắt mã ở cuối phòng phụ thuộc thiết bị và khoảng cách.

AI, PPTX, Excel và bảng điểm đều sử dụng fixture. Tệp người dùng chọn chỉ cung cấp tên/dung lượng trong bản mẫu. Thời gian hoàn thành và thứ tự tiếp nhận dùng dữ liệu giả lập do kịch bản cấp. Phần mềm chính thức sẽ lấy hai giá trị này từ backend.

Máy chủ mockup hiện chạy. Để khởi động lại khi cổng trống, chạy từ thư mục gốc của workspace bằng PowerShell.

```powershell
$env:UX_PREVIEW_LAN = '1'
node specs/002-classroom-ux/preview-server.mjs 4173
```

Trong cửa sổ PowerShell thứ hai, sử dụng các lệnh sau. Máy có nhiều card mạng có thể đặt `UX_PREVIEW_LAN_IP` bằng IPv4 riêng thực tế trước khi mở máy chủ. Khi thiếu địa chỉ chia sẻ, giao diện báo thiếu LAN.

```powershell
node specs/002-classroom-ux/capture.mjs
node specs/002-classroom-ux/verify-preview.mjs
```

## Git và file bàn giao

Nhánh local **002-classroom-ux**, HEAD **063ab9c**. Repo chưa cấu hình remote. Git hiển thị `?? specs/002-classroom-ux/` vì toàn bộ thư mục thiết kế đã ở trạng thái untracked từ trước vòng này. Các thay đổi có sẵn ở ứng dụng, Login, seed, README, SRS và test Feature 001 thuộc các vòng trước. Toàn bộ chỉnh sửa của vòng toàn sản phẩm nằm trong `specs/002-classroom-ux/`.

| Loại | File trong thư mục thiết kế |
|---|---|
| Hồ sơ mới | `product-design.md`, `product-verification.md` |
| Hồ sơ cập nhật | `spec.md`, `design-system.md`, `review.md`, `checklists/requirements.md` |
| Mockup Studio và Chat mới | `prototype/boot.js`, `teacher.js`, `studio-editor.js`, `studio-flows.js`, `product-data.js`, `reports.js`, `class-chat.js`, `invitation.js`, `product.css`, `interaction.css` (cùng trong `prototype/`) |
| Mockup hiện có được nối lại | `prototype/index.html`, `review.html`, `scenarios.mjs`, `icons.js`, `app.js`, `model.js`, `roles.js`, `guest.js`, `utilities.js`, `views.js`, `learning.js` (cùng trong `prototype/`) |
| Duyệt và kiểm thử | `preview-server.mjs`, `capture.mjs`, `verify-preview.mjs`, `verify-studio.mjs`, `captures/p-*.png` |

Điểm dừng là **duyệt thiết kế UI/UX**. Thay đổi React, nghiệp vụ 002–005, migration, công bố repository và triển khai cloud nằm ngoài lượt bàn giao này.

## Kiểm thử giao diện React trên ứng dụng thật

Các kết quả phía trên ghi nhận hành vi trong prototype. Đợt tích hợp dùng Chrome, Nest và PostgreSQL riêng của bộ kiểm thử Feature 001. Ảnh màn hình ứng dụng, kiểm quyền và phép thử restart được ghi trong [biên bản UI Foundation](foundation-verification.md).
