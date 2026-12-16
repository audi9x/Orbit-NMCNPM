# Orbit 1.0 · Nền tảng trình chiếu giảng dạy tương tác có AI hỗ trợ

Orbit là nền tảng trình chiếu và tương tác lớp học theo thời gian thực dành cho học phần Nhập môn Công nghệ Phần mềm. Hệ thống kết nối quá trình soạn bài giảng (Editor, Gemini AI, nhập PowerPoint) với buổi dạy trực tiếp trên ba giao diện tách biệt theo vai trò: **Presenter** (laptop giảng viên), **Projector** (màn chiếu lớp học) và **Student / Guest** (trình duyệt trên điện thoại hoặc máy tính của người học).

Tài liệu thiết kế kỹ thuật: [Đặc tả yêu cầu phần mềm (SRS)](docs/01-SRS.md) · [Kiến trúc kỹ thuật và đánh giá tái sử dụng](docs/02-Technical-Architecture-and-Reuse-Assessment.md) · [Danh mục sơ đồ hệ thống](docs/diagrams/DESIGN-GUIDELINES.md) · [Hướng dẫn sử dụng lớp học](docs/USER-GUIDE.md)

## Tính năng chính

- **Soạn thảo và quản lý phiên bản bài giảng:** Editor trực quan trên Canvas 16:9, tách biệt bản đang soạn (`Working`) và bản niêm phong dùng cho phiên dạy (`Sealed`). Hỗ trợ tương thích ngược các định dạng Slide JSON v1, v2 và Canvas v3.
- **Ba góc nhìn đồng bộ thời gian thực:** Presenter điều khiển slide, xem ghi chú riêng và dàn ý đầy đủ; Projector dùng vé riêng chỉ hiển thị nội dung công khai lên màn chiếu; người học theo dõi trực tiếp hoặc chuyển sang chế độ xem lại (`Review`) các slide đã công bố mà không lộ các slide phía sau.
- **Quản lý lớp học và danh sách sinh viên:** Tạo lớp, nhập danh sách sinh viên từ CSV/XLSX kèm bước xem trước đối chiếu thay đổi, chụp danh sách lớp (`roster snapshot`) tại thời điểm mở phiên, hỗ trợ vào phòng theo MSSV hoặc chế độ Guest.
- **Tương tác trực tiếp và Quiz:** Hỏi đáp công khai hoặc hỏi riêng giảng viên, thả biểu cảm (Reactions), điều phối trọn vòng đời câu hỏi trắc nghiệm (soạn/duyệt, mở, đóng, công bố đáp án, bảng xếp hạng điểm thưởng tốc độ) và xuất báo cáo kết quả phiên học ra tệp Excel 6 trang tính.
- **Tạo nháp bằng Gemini và nhập PowerPoint:** Sinh bộ slide hoặc câu hỏi Quiz có cấu trúc qua Gemini REST API (`generateContent` structured output) và chuyển đổi tệp `.pptx` sang đối tượng Canvas thông qua quy trình xem trước rồi giảng viên xác nhận.

## Giao diện sản phẩm

| Tổng quan thư viện bài giảng | Quản lý lớp học & danh sách sinh viên |
|---|---|
| ![Tổng quan thư viện bài giảng](docs/images/01-overview-dashboard.png) | ![Quản lý lớp học và danh sách sinh viên](docs/images/02-class-management.png) |
| Thư viện bài giảng đa chủ đề ở bố cục rộng với hình thu nhỏ trực quan, khởi tạo nhanh từ trang trắng, văn bản giáo trình, Gemini AI hoặc tệp PowerPoint `.pptx`. | Quản lý danh sách lớp học và nhập sinh viên từ Excel/CSV kèm bước xem trước đối chiếu dữ liệu, bảo toàn chữ số `0` đứng đầu `MSSV`. |

| Bàn điều khiển trình chiếu (Presenter Console) | Tương tác trực tiếp (Chat, Hỏi riêng & Pulse) |
|---|---|
| ![Giao diện trình chiếu bài giảng](docs/images/03-live-presentation.png) | ![Giao diện tương tác trong lớp học](docs/images/04-classroom-interaction.png) |
| Đồng bộ thời gian thực với màn chiếu Projector và thiết bị người học, tách biệt dàn ý, ghi chú riêng của giảng viên và danh sách người tham dự. | Thanh chỉ báo cảm xúc lớp học trực tiếp (*Classroom Pulse*), ghim thảo luận trong *Chat phòng* và kênh *Hỏi riêng* bảo mật. |

| Thống kê câu hỏi Quiz & Bảng xếp hạng | Biên tập nội dung (Slide Editor 2.0 & AI) |
|---|---|
| ![Giao diện câu hỏi Quiz và bảng xếp hạng](docs/images/05-live-quiz.png) | ![Giao diện biên tập nội dung Slide Editor](docs/images/06-content-editor.png) |
| Phân tích chi tiết tỷ lệ chọn từng phương án A/B/C/D, giải thích đáp án, bảng xếp hạng theo điểm và tốc độ nộp bài, hỗ trợ xuất báo cáo Excel 6 trang tính. | Trình soạn thảo trực quan tỷ lệ 16:9 với 8 tay nắm kéo giãn, thanh định dạng ngữ cảnh nổi, mẫu thiết kế học thuật, bố cục nhanh và trợ lý AI từng slide. |

## Yêu cầu môi trường

- **Node.js** `>= 24.19.0` (dòng LTS 24) và **npm**
- **Git**
- **Trình duyệt Chromium hoặc Google Chrome** (phục vụ kiểm thử giao diện với Playwright)
- **Python 3.11+** *(tùy chọn, dùng cho tính năng nhập tệp PowerPoint `.pptx`)*

## Cài đặt và chạy môi trường phát triển (Local)

1. Cài đặt các gói phụ thuộc từ thư mục gốc:

```powershell
npm ci
```

2. Tạo tệp `.env.development.local` (được Git bỏ qua) với mật khẩu đăng nhập giảng viên cho môi trường DEV (tối thiểu 6 ký tự):

```powershell
Set-Content -Path .env.development.local -Value "DEMO_PASSWORD=<mat-khau-dev-cua-ban>" -Encoding utf8
```

3. Khởi tạo tệp cấu hình `.env` (tự sinh mật khẩu riêng cho cụm PostgreSQL cục bộ) và khởi chạy ứng dụng:

```powershell
npm run setup:local
npm run dev
```

Trên macOS/Linux, thay bước 2 bằng `printf 'DEMO_PASSWORD=<mat-khau-dev-cua-ban>\n' > .env.development.local`.

Khi chạy `npm run dev`, hệ thống biên dịch cả ba workspace, khởi động PostgreSQL nhúng trong `.local/pgdata`, áp dụng toàn bộ migration SQL trong `db/migrations/`, nạp dữ liệu mẫu vào tài khoản `DEMO_EMAIL` / `DEMO_PASSWORD` và mở máy chủ tại:

- **Presenter / Dashboard / Editor:** `http://localhost:4100`
- **Projector và Student / Guest:** `http://127.0.0.1:4100`

Hai hostname khác nhau (`localhost` và `127.0.0.1`) đảm bảo cookie xác thực của giảng viên là host-only và tách biệt hoàn toàn với phiên của người học trên cùng máy. Để khởi động lại dữ liệu hiện có mà không chạy lại seed, dùng `node scripts/local.mjs --no-seed`. Nhấn `Ctrl+C` để dừng máy chủ và đóng cụm PostgreSQL.

**Thử nghiệm với thiết bị di động trong cùng mạng LAN:** Đặt `CLASS_ORIGIN` thành địa chỉ IP mạng nội bộ của máy chạy server (ví dụ `http://192.168.1.10:4100`) và đặt `BIND_HOST=0.0.0.0` trong `.env`, sau đó khởi động lại `npm run dev`. Mã QR trên màn hình Presenter sẽ tự động mã hóa theo `CLASS_ORIGIN`.

## Cấu hình tùy chọn: Gemini AI và nhập PowerPoint

### 1. Tích hợp Gemini AI

Khai báo `GEMINI_API_KEY` và `GEMINI_MODEL` (model hỗ trợ JSON Schema structured output trên tài khoản Google AI của bạn) trong `.env`, sau đó khởi động lại ứng dụng. Khóa API chỉ được đọc ở phía máy chủ NestJS và gửi qua header tới Gemini REST API. Bản nháp AI có hiệu lực xem trước 30 phút trước khi giảng viên xác nhận lưu vào bài giảng.

### 2. Nhập tệp PowerPoint (`.pptx`)

Tạo môi trường Python riêng tại `.tools/pptx` một lần từ thư mục gốc:

```powershell
python -m venv .tools/pptx
.\.tools\pptx\Scripts\python.exe -m pip install -r scripts/pptx/requirements.txt
```

Trên macOS/Linux dùng `.tools/pptx/bin/python -m pip install -r scripts/pptx/requirements.txt`. Có thể chỉ định trình thông dịch Python ở vị trí khác thông qua biến `PPTX_PYTHON`. Bộ chuyển đổi kiểm tra giới hạn an toàn gói ZIP (tối đa 20 MiB tệp gốc, 100 slide, 2.000 mục ZIP, 100 MiB dữ liệu giải nén) và trích xuất văn bản, hình khối, hình ảnh cùng ghi chú diễn giả vào bản xem trước.

## Lệnh biên dịch và kiểm thử

```powershell
npm test
```

Lệnh `npm test` biên dịch toàn bộ workspace, khởi tạo cụm PostgreSQL tạm hoàn toàn độc lập (không chạm tới `.local/pgdata` của môi trường DEV), kiểm tra tính lũy đẳng của migration và seed, sau đó chạy bộ kiểm thử đơn vị, API, Socket.IO, khôi phục sau khởi động lại và Playwright E2E. Nếu máy chưa có trình duyệt cho Playwright, chạy `npx playwright install chromium` hoặc đặt biến `CHROME_PATH`.

| Lệnh | Mục đích |
|---|---|
| `npm run build` | Biên dịch `@classroom/slides`, `@classroom/api` và xuất tĩnh `@classroom/web` ra `apps/web/out`. |
| `npm run typecheck` | Kiểm tra kiểu TypeScript strict cho cả ba gói mà không ghi tệp đầu ra. |
| `npm test` | Biên dịch và chạy toàn bộ quy trình kiểm thử tích hợp trên cụm PostgreSQL cách ly. |
| `npm run test:built` | Chạy lại bộ kiểm thử trên bản biên dịch hiện có. |
| `npm run migrate` | Áp dụng các migration SQL có kiểm tra SHA-256 vào `DATABASE_URL` đã cấu hình. |
| `npm run seed` | Đồng bộ tài khoản mẫu và bộ bài giảng mẫu trong môi trường `development`. |
| `npm start` | Khởi chạy backend đã biên dịch (`apps/api/dist/main.js`) với `DATABASE_URL` và tài nguyên tĩnh đã chuẩn bị. |

Chạy nhanh nhóm kiểm thử đơn vị (sau khi đã chạy `npm run build`):

```powershell
node --test tests/slides.test.mjs tests/authoring-model.test.mjs tests/identity-guards.test.mjs tests/session-contracts.test.mjs tests/realtime-gateway.test.mjs tests/ai-templates.test.mjs tests/quiz-validation.test.mjs tests/quiz-ranking.test.mjs tests/roster-import.test.mjs tests/excel-export.test.mjs
```

## Biến môi trường

Tệp mẫu `.env.example` cung cấp cấu hình mặc định an toàn trên localhost:

| Biến | Mục đích |
|---|---|
| `NODE_ENV` | Chế độ vận hành (`development`, `test` hoặc `production`). Seed dữ liệu mẫu bị từ chối khi `NODE_ENV=production`. |
| `TEACHER_ORIGIN` | Origin đầy đủ dành cho giảng viên (Dashboard, Editor, Presenter), mặc định `http://localhost:4100`. |
| `CLASS_ORIGIN` | Origin đầy đủ dành cho màn chiếu và người học (Projector, Join, Student/Guest), phải khác hostname với `TEACHER_ORIGIN`, mặc định `http://127.0.0.1:4100`. |
| `BIND_HOST`, `PORT` | Địa chỉ mạng và cổng lắng nghe của máy chủ NestJS (mặc định `127.0.0.1` và `4100`). |
| `DATABASE_URL` | Chuỗi kết nối PostgreSQL bên ngoài. Khi để trống ở chế độ DEV, `npm run dev` dùng PostgreSQL nhúng qua `LOCAL_PG_PORT` và `LOCAL_PG_PASSWORD`. |
| `LOCAL_PG_PORT`, `LOCAL_PG_PASSWORD` | Cổng (mặc định `5448`) và mật khẩu của cụm PostgreSQL cục bộ do `setup:local` khởi tạo. |
| `DEMO_EMAIL`, `DEMO_PASSWORD` | Email và mật khẩu tài khoản giảng viên DEV được `db/seed.mjs` đồng bộ. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Khóa API và tên model Gemini ở phía server cho chức năng sinh slide/quiz (cũng chấp nhận `GOOGLE_API_KEY` và `AI_MODEL`). |
| `PPTX_PYTHON` | Đường dẫn tuyệt đối tùy chọn tới Python đã cài `scripts/pptx/requirements.txt`. |
| `WEB_DIST` | Đường dẫn tùy chọn tới thư mục frontend tĩnh nếu đặt ngoài `apps/web/out`. |

## Cấu trúc mã nguồn

| Đường dẫn | Nội dung |
|---|---|
| `apps/api/` | Backend NestJS (modular monolith): xác thực, phân quyền theo origin/vai trò, bài giảng, lớp học, phiên trực tiếp, Socket.IO gateway, Q&A, Quiz, xuất Excel, tích hợp Gemini và PPTX. |
| `apps/web/` | Giao diện Next.js / React xuất tĩnh cho Dashboard, Slide Editor, Lớp học, Presenter, Projector và phòng học Student/Guest. |
| `packages/slides/` | Thư viện dùng chung `@classroom/slides`: kiểm tra hợp lệ dữ liệu runtime, chiếu dữ liệu theo vai trò (`SlidePublic`) và bộ dựng React cho Slide v1/v2/v3. |
| `shared/` | Khai báo kiểu dữ liệu TypeScript dùng chung giữa API và giao diện quản lý danh sách lớp. |
| `db/` | Bộ chạy migration có kiểm tra checksum (`db/migrate.mjs`), 12 tệp SQL trong `db/migrations/`, script seed DEV và dữ liệu bài giảng mẫu. |
| `scripts/` | Công cụ khởi tạo môi trường local (`setup-local.mjs`, `local.mjs`, `database.mjs`), worker Python chuyển đổi PowerPoint (`scripts/pptx/`) và trình điều phối kiểm thử (`verify.mjs`). |
| `tests/` | Bộ kiểm thử đơn vị, kiểm thử tích hợp API/Socket.IO, kiểm thử phục hồi phiên, kiểm thử Python PPTX và kiểm thử trình duyệt Playwright. |
| `docs/` | Đặc tả yêu cầu phần mềm (`01-SRS.md`), kiến trúc kỹ thuật (`02-Technical-Architecture-and-Reuse-Assessment.md`), hướng dẫn vận hành (`USER-GUIDE.md`), ảnh minh họa giao diện (`docs/images/`) và bộ sơ đồ thiết kế (`docs/diagrams/`). |
| `specs/` | Hồ sơ đặc tả nghiệp vụ, kế hoạch triển khai, hợp đồng kỹ thuật và biên bản kiểm chứng theo từng lát cắt tính năng (`001`–`009`). |
