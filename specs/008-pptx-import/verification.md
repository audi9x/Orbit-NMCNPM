# Nghiệm thu tích hợp Feature 004 và 005

## Kiểm thử cách ly trên Windows

| Phạm vi | Kết quả |
| --- | --- |
| Build workspace | TypeScript của thư viện slide và NestJS đạt. Next.js kiểm tra TypeScript và xuất các trang tĩnh thành công. |
| Bộ chuyển đổi | Ba bài kiểm Python đạt. Tệp PowerPoint 4:3 có ba slide tiếng Việt, ảnh nhúng, ellipse, bullet, màu nền, ghi chú và biểu đồ. Ảnh giữ tỷ lệ. Preview chỉ rõ biểu đồ ở slide 3 và những đối tượng phải thay font. Có kiểm bullet kế thừa từ master, đoạn tắt bullet, tệp hỏng, giới hạn tài nguyên và bài thiếu văn bản. |
| Gemini và Working | Hai bài kiểm Node bao phủ phản hồi REST tại ranh giới Google, lỗi cấu hình, quota, model, timeout, đầu ra sai cấu trúc, ảnh preview theo chủ, hủy và hết hạn. Lệnh xác nhận đồng thời trả cùng bài. Bản Working cũ bị từ chối. Khi sửa slide AI, backend yêu cầu duyệt lại trước khi Seal. |
| Hồi quy tích hợp | Sáu bài tự động cho authoring, revision, phân quyền phiên, publication và xếp hạng đều đạt. Chạy thêm ma trận PostgreSQL của Chat và Quiz, gồm restart, phân quyền và Excel. |
| Chrome thực qua Playwright | Một kịch bản xuyên suốt đạt trên Presenter, Projector và ba ngữ cảnh người học. Dashboard và Editor nhận nội dung, giữ Notes chưa lưu khi hủy, bổ sung slide, chỉnh tiêu đề, lưu, tải lại và Preview. Sau khi Seal, người học mở được ảnh trong slide công bố. Đọc slide tương lai bị từ chối. Kịch bản tiếp tục đến bài nộp Quiz, công bố, kết thúc phiên và đọc lại kết quả. |

Trong kiểm thử AI cách ly, Nest dùng adapter REST của ứng dụng. Bộ test chặn đúng URL Google bằng fixture HTTP và trả dữ liệu xác định. Hai đường tạo bài mới và thêm slide thực hiện đầy đủ giao dịch với PostgreSQL cùng bộ dựng slide chính thức. Lần kiểm tra Google trực tiếp sau khi cấp khóa được ghi ở mục [Gemini API thật trên DEV](#gemini-api-thật-trên-dev).

```powershell
npm run build
node scripts/verify.mjs content
```

Có thể chạy riêng `node scripts/verify.mjs content-api` cho hợp đồng và `node scripts/verify.mjs content-browser` cho giao diện. Cài Python theo README trước khi chạy.

## Thành phần đã thay đổi

- `apps/api/src/gemini.ts` và `apps/api/src/pptx.ts` là hai adapter. `intake.ts`, `intake-http.ts`, `authoring.ts` và `main.ts` xử lý quyền, bản nháp, media và giao dịch xác nhận.
- `db/migrations/007_content_intake.sql` bổ sung vùng preview/receipt, media tạm, sổ yêu cầu Gemini và dấu duyệt nội dung AI. Media chính thức tiếp tục sử dụng bảng `presentation_media` hiện có.
- `packages/slides/src/intake.ts`, `canvas.tsx`, `visual.tsx` và `index.tsx` dùng chung dữ liệu Canvas v3 cho Preview, Editor và phiên trình chiếu. Đọc slide V1 và V2 tiếp tục qua adapter cũ.
- `apps/web/app/intake/`, Dashboard và Editor dùng lại các bước, biểu mẫu và class CSS từ `prototype/studio-flows.js`. Cả hai đường vào dùng chung dialog React.
- `scripts/pptx/`, `scripts/verify.mjs`, `tests/content*`, `tests/pptx-conversion.py` và fixture tạo PPTX tái hiện quy trình kiểm thử. Cấu hình runtime nằm trong README và `.env.example`.

## Nghiệm thu trên DEV ngày 27/11/2026

Chrome đăng nhập qua form giảng viên. Các vai Presenter, Projector, hai sinh viên và một khách ẩn danh tham gia cùng phiên qua ứng dụng và PostgreSQL DEV. Màn hình điện thoại của một người học được mô phỏng trong Chrome ở 390 × 844. [Mở Orbit DEV](http://localhost:4100/)

| Hạng mục | Kết quả quan sát được |
| --- | --- |
| Gemini ở lần nghiệm thu PPTX ban đầu | Trước khi DEV được cấp khóa và model, tạo bản nháp và thử lại từ Dashboard và Editor đều hiện đúng thông báo thiếu cấu hình. [Hướng dẫn cấu hình](../../README.md) |
| Nhập từ Dashboard | Sau khi giảng viên xác nhận tệp PPTX 4:3, Orbit tạo một bài Working gồm 3 slide. Preview hiển thị chữ Việt, ảnh và cảnh báo cho biểu đồ ở slide 3. |
| Bổ sung từ Editor | Hủy nhập giữ nguyên ghi chú đang gõ. Xác nhận lần nhập kế tiếp bổ sung 3 slide, giữ ID của 3 slide cũ và lưu cả ghi chú. Sau khi tải lại, PostgreSQL có 2 lần nhập đã xác nhận trên cùng revision, tổng cộng 6 slide riêng biệt, 16 đối tượng và 2 media. |
| Chỉnh sửa và trình chiếu | Giảng viên sửa tiêu đề thành “Quỹ đạo sau chỉnh sửa”, lưu, tải lại, kiểm tra Preview rồi niêm phong bài. Presenter, Guest và Projector hiển thị tiêu đề vừa lưu. Ảnh tải được trên Guest và Projector. Guest bị từ chối đọc slide tương lai. Các kiểm tra riêng tư xác nhận ghi chú chỉ dành cho giảng viên. |
| Phiên và kết quả | Lớp “DEV nghiệm thu Orbit · AI và PowerPoint 27-11-2026” có 3 MSSV. Hai sinh viên và một khách tham dự. Phiên kết thúc sau khi công bố 2 slide. Quiz “Kiểm tra nhanh · Kiến thức số” đã công bố kết quả, có 3 bài nộp, 6 câu trả lời, 3 đáp án đúng. Điểm tự động lần lượt là 4, 1 và 0. Sinh viên thứ hai được cộng riêng 5 điểm. Tệp Excel mở được, có 6 trang tính. |
| Bảo toàn checkpoint | SHA-256 của 373 bản ghi trên 33 bảng đều khớp ngay trước và sau migration `007_content_intake.sql`, gồm 6 bài, 6 revision, 17 phiên, 47 lượt công bố slide, 11 tin nhắn và 3 bài nộp Quiz cũ. Sau khi tạo lớp và phiên mới, toàn bộ 373 bản ghi cũ vẫn khớp. DEV chạy bằng `scripts/local.mjs --no-seed` và endpoint health trả `ok: true`. [Kiểm tra health](http://localhost:4100/api/health) |

Bài nghiệm thu “DEV nghiệm thu Orbit · Nội dung 27-11-2026” đã niêm phong. Revision là `9de80a02-a878-4a02-9627-d9511ab03964`. [Mở bài trong Editor](http://localhost:4100/editor/?deck=d4dbc61b-eadb-432d-92f5-b843c554ee9a) · [Mở kết quả phiên](http://localhost:4100/?section=results&session=6eaa6ce4-567d-4954-be33-935d6ccaad48)

`python-pptx` 1.0.2 đọc trực tiếp shape, paragraph, ảnh và ghi chú của Office Open XML, cho phép chuyển thành đối tượng trong Editor. Ảnh, font thay thế và đối tượng vượt khả năng Canvas được giải thích trong hợp đồng. Orbit giữ một bộ định dạng cho mỗi hộp chữ. Biểu đồ, SmartArt, audio/video và hiệu ứng PowerPoint cần được kiểm tra trong danh sách cảnh báo trước khi giảng viên xác nhận. [Hợp đồng PPTX](contracts/import.md) · [Tài liệu python-pptx](https://python-pptx.readthedocs.io/en/latest/)

## Gemini API thật trên DEV

Ngày 27/11/2026, `models.get` và `models.list` của Google đều trả HTTP 200 với khóa DEV và xác nhận `gemini-3.8-flash` hỗ trợ `generateContent`. Bảng giá Google ghi Free Tier cho đầu vào và đầu ra văn bản. Trong lượt kiểm tra, hai yêu cầu từ Dashboard trả HTTP 503. Khi gửi một yêu cầu JSON tối thiểu trực tiếp, Google trả `503 UNAVAILABLE` và nêu tải cao của model. [Gemini 3.8 Flash](https://aistudio.google.com/docs/models/gemini-3.8-flash) · [Bảng giá chính thức](https://aistudio.google.com/docs/pricing#gemini-3.8-flash)

Với cùng khóa, `gemini-3.5-flash-lite` trả HTTP 200, kết thúc với `STOP` và sinh đủ 2 slide theo schema của Orbit. Model dự phòng được đặt trong tiến trình DEV để nghiệm thu. Bảng giá Google cũng liệt kê Free Tier cho model này. [Gemini 3.5 Flash-Lite](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite)

| Bước trên Chrome thật | Kết quả |
| --- | --- |
| Dashboard → Tạo bằng AI | Nhận 2 slide tiếng Việt sau 1,87 giây. Giảng viên sửa tiêu đề trên Preview, xác nhận HTTP 200 và tạo một bài Working. |
| Editor → Nhập nội dung → Tạo bằng AI | Dùng phần chữ của slide đang chọn để tạo 2 slide mới sau 1,25 giây. Xác nhận HTTP 200. Tải lại giữ đủ 4 ID, tiêu đề đã sửa và ghi chú riêng còn đang nhập trước khi bổ sung. Hai slide mới có liên kết đến slide nguồn. |
| Editor → Import PowerPoint | Bổ sung 3 slide từ tệp 4:3 vào chính bài trên. PostgreSQL ghi 3 lần xác nhận trên cùng revision, 7 slide riêng biệt và 1 ảnh nhúng. Editor yêu cầu duyệt lại slide AI có ghi chú đã sửa trước khi niêm phong. |
| Phiên trình chiếu → Quiz | Presenter, Guest và Projector đồng bộ 5 slide đã công bố, gồm nội dung từ cả hai lần tạo AI và từ PowerPoint. Ảnh PowerPoint tải được ở Guest và Projector. Guest bị từ chối đọc slide tương lai và chỉ nhận phần nội dung công khai. Một người học nộp Quiz được 1/1. Kết quả đã công bố và phiên đã kết thúc. |

PostgreSQL xác nhận cả 4 slide AI có dấu duyệt khớp nội dung đã niêm phong. Phiên PowerPoint của lượt nghiệm thu trước vẫn kết thúc với 3 bài nộp. DEV dùng migration `007_content_intake.sql` và chạy bằng `--no-seed`. [Bài 7 slide trên DEV](http://localhost:4100/editor/?deck=a275f906-8097-4820-a2bc-fb58f6b9eeff) · [Kết quả phiên AI và PowerPoint](http://localhost:4100/?section=results&session=8d7c2e60-d628-46c7-aee5-2660f42908ec)

Khi bàn giao lúc 09:06 giờ Việt Nam, backend đã khởi động lại bằng `GEMINI_MODEL=gemini-3.8-flash` từ file `.env` của người dùng. API health trả HTTP 200. Lần thử cuối qua Dashboard vẫn trả HTTP 503 `AI_UNAVAILABLE`. Nếu cần tạo slide ngay, cấu hình được đề xuất là `GEMINI_MODEL=gemini-3.5-flash-lite`. [Health DEV](http://localhost:4100/api/health)

**Checkpoint Feature 005 sau khi đổi model mặc định.** DEV đã nạp `GEMINI_MODEL=gemini-3.5-flash-lite` từ `.env` khi khởi động với `--no-seed`. Khóa hiện tại được giữ nguyên. Trên Chrome, Dashboard tạo đúng 2 slide bằng Gemini API thật. Yêu cầu tạo và xác nhận đều trả HTTP 200. Tải lại Editor trả HTTP 200 và hiển thị bài Working với đúng hai slide đã duyệt. [Mở bài kiểm tra cấu hình mặc định](http://localhost:4100/editor/?deck=d9407b1b-84e3-40db-b695-ffd5758d1fac)
