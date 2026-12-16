# Hướng dẫn sử dụng lớp học Orbit 1.0

Tài liệu mô tả quy trình vận hành một buổi học trên Orbit 1.0: chuẩn bị môi trường, quản lý lớp, mở phiên trình chiếu, điều phối tương tác, Quiz và xuất báo cáo. Đặc tả đầy đủ xem tại [Đặc tả yêu cầu phần mềm (SRS)](01-SRS.md) và [Kiến trúc kỹ thuật](02-Technical-Architecture-and-Reuse-Assessment.md).

## 1. Chuẩn bị môi trường và cấu hình hai Origin

### 1.1. Cài đặt và chạy

Yêu cầu Node.js `>= 24.19.0` và npm. Từ thư mục gốc:

```powershell
npm ci
Set-Content -Path .env.development.local -Value "DEMO_PASSWORD=<mat-khau-dev>" -Encoding utf8
npm run setup:local
npm run dev
```

Trên macOS/Linux, tạo tệp bằng `printf 'DEMO_PASSWORD=<mat-khau-dev>\n' > .env.development.local`.

- `.env.development.local` chỉ được chứa đúng một biến `DEMO_PASSWORD` khác rỗng. Tệp này được Git bỏ qua. Độ dài 6–512 ký tự được kiểm tra khi `npm run dev` nạp dữ liệu mẫu.
- `npm run setup:local` chỉ chạy khi `NODE_ENV` trống hoặc là `development`; tạo `.env` từ [`.env.example`](../.env.example), chép `DEMO_PASSWORD` vào và sinh ngẫu nhiên `LOCAL_PG_PASSWORD`. Nếu `.env` đã tồn tại, lệnh chỉ kiểm tra `NODE_ENV`, `DEMO_EMAIL`, `DEMO_PASSWORD` và `LOCAL_PG_PASSWORD` (chỉ bắt buộc khi `DATABASE_URL` trống). Nếu đã có cụm `.local/pgdata` nhưng mất `.env`, lệnh dừng lại; cần khôi phục `.env` với `LOCAL_PG_PASSWORD` cũ.
- `npm run dev` biên dịch toàn bộ workspace, khởi động PostgreSQL nhúng, chạy migration, nạp dữ liệu mẫu và mở máy chủ ở cổng `4100`. Đăng nhập giảng viên bằng `DEMO_EMAIL` / `DEMO_PASSWORD`.

### 1.2. Hai Origin

| Biến | Giá trị mặc định | Giao diện |
|---|---|---|
| `TEACHER_ORIGIN` | `http://localhost:4100` | Dashboard, Editor, Lớp học, Kết quả, Lịch sử, Presenter |
| `CLASS_ORIGIN` | `http://127.0.0.1:4100` | Projector (`/screen`), tham gia lớp (`/join`), phòng học Student/Guest (`/guest`) |

- Hai Origin phải khác hostname; máy chủ từ chối khởi động nếu trùng.
- API kiểm tra `Host` và `Origin` của từng yêu cầu theo đúng bề mặt: gọi API sai Host trả về `403 WRONG_HOST`, gửi từ Origin khác trả về `403 WRONG_ORIGIN`. Host không thuộc hai Origin trên bị từ chối `403`.
- Trên `CLASS_ORIGIN`, đường dẫn `/` chuyển hướng sang `/join/`; các trang Dashboard, Editor, Presenter trả về `404`. Trên `TEACHER_ORIGIN`, trang `/join`, `/guest`, `/screen` vẫn tải được nhưng các lệnh gọi API của chúng bị từ chối `403 WRONG_HOST`.
- Cho thiết bị trong cùng mạng LAN: đặt `CLASS_ORIGIN=http://<IP-LAN>:4100` và `BIND_HOST=0.0.0.0` trong `.env`, khởi động lại `npm run dev`. Link mời và mã QR được sinh theo `CLASS_ORIGIN`. Khi `CLASS_ORIGIN` vẫn là địa chỉ loopback, Presenter hiển thị cảnh báo `Lưu ý LAN`.

### 1.3. Cấu hình tùy chọn

- **Gemini**: khai báo `GEMINI_API_KEY` và `GEMINI_MODEL` trong `.env` (cũng chấp nhận `GOOGLE_API_KEY`, `AI_MODEL`). Khóa chỉ được dùng phía máy chủ. Thiếu cấu hình, các chức năng AI báo `Gemini chưa được cấu hình trên máy chủ. Cần GEMINI_API_KEY và GEMINI_MODEL.`
- **Nhập PowerPoint (`.pptx`)**: cần Python 3.11+ với các gói trong [`scripts/pptx/requirements.txt`](../scripts/pptx/requirements.txt):

  ```powershell
  python -m venv .tools/pptx
  .\.tools\pptx\Scripts\python.exe -m pip install -r scripts/pptx/requirements.txt
  ```

  Trên macOS/Linux dùng `.tools/pptx/bin/python -m pip install -r scripts/pptx/requirements.txt`. Có thể trỏ tới trình thông dịch khác bằng `PPTX_PYTHON` (đường dẫn tuyệt đối).

## 2. Quản lý lớp học và nhập danh sách sinh viên

### 2.1. Tạo và đổi tên lớp

- Dashboard → mục **Lớp học** → **Tạo lớp** → nhập **Tên lớp** → **Lưu lớp**.
- Mở lớp bằng **Danh sách lớp**, đổi tên bằng **Đổi tên**.
- Tên lớp: 1–120 ký tự, không chứa ký tự điều khiển. Mỗi thẻ lớp hiển thị số sinh viên và số buổi học đã gắn lớp.

### 2.2. Import Excel / CSV (3 bước)

Từ thẻ lớp hoặc trang danh sách lớp, chọn **Import Excel / CSV**.

1. **Chọn tệp**: chọn **Lớp nhận dữ liệu**, kéo thả hoặc bấm **Chọn tệp** (`.xlsx` hoặc `.csv`, tối đa `2 MiB` và `2.000` dòng sinh viên), sau đó bấm **Xem trước danh sách**.
2. **Xem trước và kiểm tra**: hệ thống đối chiếu theo MSSV với danh sách hiện có và gán mỗi dòng một kết quả:

   | Kết quả | Ý nghĩa |
   |---|---|
   | `Thêm mới` | MSSV chưa có trong lớp. |
   | `Cập nhật` | MSSV đã có, ít nhất một trường thay đổi; bảng hiển thị `Trước → Sau`. |
   | `Bỏ qua` | MSSV đã có, dữ liệu trùng khớp. |
   | `Lỗi` | Dòng không hợp lệ; lý do hiển thị ở cột `Thông tin / Trước → Sau`. |

3. **Xác nhận**: bấm **Xác nhận nhập**. Nút chỉ khả dụng khi không có dòng `Lỗi` và không có lỗi cấp tệp; nếu có, sửa tệp rồi **Chọn lại tệp**. Kết quả hiển thị dạng `Đã nhập danh sách · N thêm mới · N cập nhật · N bỏ qua.`

Import không xóa sinh viên khỏi lớp; sinh viên không có trong tệp được giữ nguyên.

### 2.3. Quy tắc cột

- **Bắt buộc**: `MSSV`, `Họ tên`. Thiếu một trong hai cột báo `Thiếu cột bắt buộc MSSV hoặc Họ tên.`
- **Tùy chọn**: `Lớp`, `Email`, `Ghi chú`.
- Tiêu đề không phân biệt hoa thường, dấu tiếng Việt và khoảng trắng. Tên tương đương được chấp nhận: `Mã số sinh viên`, `Mã sinh viên` (cho MSSV); `Họ và tên` (cho Họ tên).
- Cột có tiêu đề khác (ví dụ `STT`) bị bỏ qua. Dữ liệu nằm ở cột không có tiêu đề, ngoài phạm vi dòng tiêu đề, báo lỗi `Dữ liệu nằm ngoài các cột có tiêu đề.` (áp dụng cho cả CSV và XLSX).
- Không có cột tùy chọn trong tệp: giữ nguyên dữ liệu cũ của trường đó. Có cột nhưng ô trống: giá trị cũ bị xóa khi xác nhận.
- Giới hạn giá trị:
  - MSSV: tối đa 32 ký tự, bắt đầu bằng chữ hoặc số, chỉ gồm chữ, số, `.`, `-`, `_`; không có khoảng trắng đầu/cuối; không trùng trong cùng tệp.
  - Họ tên: bắt buộc, tối đa 150 ký tự.
  - Email: đúng định dạng, tối đa 254 ký tự.
  - Lớp: tối đa 120 ký tự; Ghi chú: tối đa 500 ký tự.
- Tệp tối đa 40 cột. Tệp `.xlsx` cần đúng một trang tính có dữ liệu; ô phải là văn bản hoặc số, không dùng công thức, ngày hoặc giá trị lỗi.
- Hai cột tiêu đề cùng ánh xạ một trường báo `Trùng cột thông tin trong tiêu đề.`
- Ô Email dạng hyperlink của Excel được đọc theo văn bản hiển thị. Ô gộp (merged) tràn ra ngoài các cột có tiêu đề không bị báo lỗi.
- CSV: mã hóa UTF-8 (có hoặc không BOM) hoặc UTF-16 có BOM; dấu phân cách `,`, `;` hoặc Tab được nhận diện tự động.

### 2.4. Giữ số `0` đầu của MSSV trong Excel

Excel tự chuyển `0241200` thành số `241200`. Để tránh mất số `0`:

- Định dạng cột MSSV là **Text** (`@`) trước khi nhập dữ liệu, hoặc nhập với dấu `'` đứng trước (`'0241200`).
- Ô số với định dạng `General` được đọc đúng như số đang lưu (đã mất số `0`). Ô số với định dạng tùy chỉnh chỉ gồm chữ số `0` (ví dụ `0000000`) được đệm số `0` theo độ dài định dạng. Các định dạng số khác báo `Định dạng số của MSSV chưa được hỗ trợ. Chuyển mã đang hiển thị sang văn bản.`
- Số lớn hơn 15 chữ số hoặc không phải số nguyên báo `MSSV số không bảo toàn chính xác. Lưu ô dưới dạng văn bản.`
- Khi lưu CSV từ Excel, dùng **CSV UTF-8** để giữ dấu tiếng Việt.

Tệp mẫu: [`apps/web/public/templates/Danh_sach_lop_mau.xlsx`](../apps/web/public/templates/Danh_sach_lop_mau.xlsx), tải trong giao diện bằng **Tải file mẫu (.xlsx)**. Cột MSSV của tệp mẫu đã ở dạng văn bản.

## 3. Tổ chức phiên trình chiếu và tham gia lớp (`/join`)

### 3.1. Mở phiên

1. Dashboard → **Bài giảng** → **Trình chiếu** trên bài giảng cần dạy. Phiên dùng phiên bản đã lưu gần nhất.
2. Trong hộp **Trình chiếu bài giảng**:
   - **Gắn lớp**: chọn một lớp hoặc **Phòng mở** (không gắn danh sách).
   - **Cho phép Guest không có MSSV**: chỉ điều chỉnh được khi đã gắn lớp. Phòng mở luôn cho phép Guest.
3. Bấm **Trình chiếu**.

Khi gắn lớp, hệ thống chụp danh sách sinh viên (MSSV, họ tên) và tên lớp tại thời điểm mở phiên vào roster riêng của phiên (`session_roster`). Import hoặc đổi tên lớp sau đó không ảnh hưởng phiên đang chạy; sinh viên mới cần được thêm trước khi mở phiên.

### 3.2. Mở Projector

- Trên Presenter, bấm **Mở màn chiếu**. Presenter xin một vé màn chiếu và mở tab mới tại `CLASS_ORIGIN/screen/#ticket=...`. Nếu trình duyệt chặn cửa sổ mới, dùng liên kết **Đi tới màn chiếu ↗**.
- Vé dùng một lần, hết hạn sau 2 phút. Sau khi đổi vé, tab Projector nhận quyền xem có hiệu lực 8 giờ tính từ lúc cấp vé, chỉ hiển thị nội dung công khai của slide hiện tại.
- Vé đã dùng hoặc hết hạn báo `Vé màn chiếu đã hết hạn hoặc đã được dùng.` Mở `/screen` trực tiếp báo `Mở màn chiếu từ cửa sổ Presenter.` Cần màn chiếu mới thì bấm lại **Mở màn chiếu**.

### 3.3. Mời người học

Tab **Phiên** của Presenter hiển thị link tham gia (`CLASS_ORIGIN/join/?j=<mã>`), nút **Xem mã QR**, **Chiếu QR lớn** (đưa QR lên Projector, bấm **Trở lại slide** để quay lại) và công tắc **QR ở chân slide**.

### 3.4. Người học tham gia

Mở link mời (mã phiên được điền sẵn, ô **Mã phiên** được ẩn) hoặc mở `CLASS_ORIGIN/join/` rồi nhập **Mã phiên**, sau đó chọn hình thức:

- **Sinh viên** (phiên có gắn lớp): nhập MSSV vào ô **MSSV**. Từ 3 ký tự trở lên, hệ thống tra roster của phiên theo chuỗi con và gợi ý tối đa 6 MSSV; khớp chính xác thì tự chọn và điền **Họ và tên**. Nhập 1–2 ký tự chỉ được tra khi roster có MSSV ngắn hơn 3 ký tự, và chỉ theo khớp chính xác. Không có kết quả, ô báo `Không tìm thấy MSSV.` Nút **Tham gia phòng** chỉ khả dụng sau khi đã chọn được MSSV.
- **Guest**: vào ẩn danh, hiển thị dưới tên `Guest <số thứ tự>`. Nút bị vô hiệu khi giảng viên tắt **Cho phép Guest không có MSSV**.

Ràng buộc danh tính:

| Thông báo | Nguyên nhân |
|---|---|
| `Không tìm thấy MSSV trong danh sách của phiên.` | Yêu cầu vào phòng bị từ chối vì MSSV không còn khớp roster của phiên. |
| `MSSV này đã tham gia. Hãy dùng trình duyệt đã tham gia. Nếu mất quyền truy cập, liên hệ giảng viên.` | Mỗi MSSV chỉ gắn với một trình duyệt trong một phiên. |
| `Trình duyệt này đã tham gia bằng danh tính khác trong phiên.` | Trình duyệt đã vào phiên bằng danh tính khác. |
| `Phiên chỉ nhận sinh viên trong danh sách lớp.` | Phiên không cho phép Guest. |
| `Phiên này không gắn danh sách lớp.` | Chọn Sinh viên trong Phòng mở. |
| `Mã phiên không hợp lệ.` / `Phiên đã kết thúc.` | Sai mã hoặc phiên đã đóng. |

### 3.5. Theo dõi trực tiếp và xem lại

- Mặc định người học ở chế độ **LIVE**, slide tự chuyển theo giảng viên.
- Một slide được công bố cho người học khi giảng viên chuyển tới slide đó. Thanh **Slide đã công bố** cho phép chọn lại các slide này để xem lại; slide chưa công bố không truy cập được.
- Khi đang xem lại, nút hiển thị **Về LIVE `<số slide>`** để trở về slide giảng viên đang giảng. Vị trí xem lại được nhớ trong tab trình duyệt.
- **Kết thúc phiên** → **Xác nhận kết thúc** trên Presenter đóng phiên cho Guest và màn chiếu.

## 4. Điều phối tương tác trực tiếp và Quiz

### 4.1. Chat phòng

Tab **Chat** trên Presenter và bảng Chat của người học có hai thẻ **Chat phòng** và **Hỏi riêng**. Tin nhắn tối đa 400 ký tự.

| Thao tác | Người thực hiện | Hành vi |
|---|---|---|
| **Ghim** / **Bỏ ghim** | Giảng viên | Tin được ghim hiển thị `Đã ghim` và nằm đầu danh sách. Chỉ áp dụng cho Chat phòng. |
| **Tạm khóa Chat phòng** / **Mở lại Chat** | Giảng viên | Khóa thủ công đến khi mở lại. Khi khóa, người học không gửi tin hoặc thả biểu cảm trong Chat phòng; **Hỏi riêng** vẫn hoạt động. |
| **Tắt tiếng** / **Bỏ tắt tiếng** | Giảng viên, trong mục **Người tham gia** của tab **Phiên** | Người bị tắt tiếng không gửi tin, không hỏi riêng, không thả biểu cảm; giao diện hiển thị `Giảng viên đã tạm tắt tương tác của bạn`. |
| Biểu cảm tin nhắn | Mọi người | Nút **Thêm biểu cảm** với 👍 ❤️ 😂 😮 👏; bấm lại để bỏ. |
| **Xóa** | Giảng viên (mọi tin) hoặc tác giả (tin của mình) | Xóa tin và các phản hồi kèm theo. |

### 4.2. Hỏi riêng

- Người học gửi câu hỏi riêng gắn với slide đang xem; chỉ người hỏi và giảng viên thấy.
- Giảng viên dùng **Trả lời riêng** để mở hộp **Trả lời người học** và gửi phản hồi chỉ người hỏi thấy.
- **Chiếu ẩn danh** đưa nội dung câu hỏi lên Projector, không kèm tên người hỏi; **Ngừng chiếu** để gỡ. Chiếu câu hỏi đưa Projector khỏi màn hình Quiz đang chiếu.

### 4.3. Biểu cảm nhanh theo slide

- Người học dùng menu **Biểu cảm trên slide** (👍 ❤️ 😂 😮 👏) cho slide đã công bố, tối đa 1 lần mỗi 2 giây.
- Presenter hiển thị số đếm theo slide hiện tại ở thanh đầu trang (👍 `Sinh viên hiểu bài`, 😮 `Sinh viên chưa rõ`) và trong mục **Phản hồi đã ghi nhận trên slide**.

### 4.4. Vòng đời Quiz

Thao tác trong tab **Quiz** của Presenter.

1. **Soạn và duyệt**: **Quản lý Quiz** → soạn câu hỏi (2–4 phương án, có đáp án đúng, giải thích và slide nguồn), **Thời gian (giây, 0 = không giới hạn)**, **Điểm câu hỏi**. **Lưu nháp** giữ ở trạng thái `Bản nháp`; **Duyệt Quiz** kiểm tra đầy đủ nội dung và chuyển sang `Đã duyệt`. Chỉ Quiz đã duyệt mới mở được.
2. **Mở**: **Chọn Quiz** → **Mở Quiz**. Mỗi Quiz chỉ mở một lần trong một phiên và tại một thời điểm chỉ có một Quiz đang mở. Trạng thái `Đang nhận bài` hiển thị số `đã nộp / đủ điều kiện`. Có thể **Chiếu thông báo Quiz** hoặc **Chiếu câu hỏi** lên Projector.
3. **Đóng**: **Đóng Quiz**, hoặc tự đóng khi hết thời gian. Mỗi người chỉ nộp một lần.
4. **Công bố**: **Công bố đáp án cho người học** cho phép người học xem bài làm và kết quả cá nhân; **Thu quyền xem cá nhân** để thu hồi. Sau khi đóng có thể **Chiếu đáp án**, **Chiếu biểu đồ A/B/C/D**, **Chiếu Top 3**, **Chiếu Top 5**, rồi **Trở lại slide**.

Đủ điều kiện làm Quiz: mọi sinh viên trong roster của phiên, và Guest đã vào phiên trước khi Quiz đóng. Xếp hạng theo: có bài nộp, điểm Quiz giảm dần, (với tổng buổi) số Quiz đã nộp, tổng thời gian làm bài tăng dần, thời điểm nộp sớm hơn. Điểm thưởng không tham gia xếp hạng.

### 4.5. Điểm thưởng

Mở **Xem thống kê riêng** trên Presenter hoặc mục **Kết quả** trên Dashboard, bấm tên người học trong bảng kết quả, nhập **Điểm thưởng** (1–1000) và bấm **Cấp điểm thưởng**. Mỗi lần cấp được lưu riêng với thời điểm và người cấp; cột `Điểm thưởng` là tổng các lần cấp. Chỉ cấp được cho người đã vào phiên; vẫn cấp được sau khi phiên kết thúc.

## 5. Lịch sử phiên học và báo cáo Excel

### 5.1. Lịch sử và kết quả

- Dashboard → **Lịch sử**: bảng các phiên (`Bài giảng`, `Lớp`, `Bắt đầu`, `Kết thúc`, `Người tham gia`, `Quiz`, `Trạng thái`), lọc theo **Lớp học** và **Tìm buổi học**. **Xem chi tiết** chuyển sang mục **Kết quả** của phiên.
- Dashboard → **Kết quả**: chọn **Buổi học**, xem thống kê theo từng Quiz hoặc **Tổng hợp cả buổi**, bảng xếp hạng và bài làm từng người.

### 5.2. Xuất `Orbit-Ket-qua.xlsx`

Bấm **Xuất Excel** trong màn hình kết quả, chọn phạm vi:

- **Tải Quiz đang chọn**: một phiên, một Quiz (không có trang `Tổng buổi`).
- **Tải cả buổi**: toàn bộ Quiz của phiên.
- **Tải cả lớp**: mọi phiên gắn lớp đó (chỉ hiển thị khi phiên có gắn lớp, trong mục **Kết quả** của Dashboard).

Mọi trang tính trừ `Phân bố` bắt đầu bằng hai cột `Lớp`, `Phiên`; `Phân bố` bắt đầu bằng `Phiên`, `Quiz`. Các cột còn lại:

| Trang tính | Nội dung |
|---|---|
| `Buổi học` | Mỗi phiên một dòng: Bài giảng, Trạng thái, Bắt đầu, Kết thúc, Sĩ số, Người đã vào, Số Quiz. |
| `Tổng buổi` | Kết quả cộng dồn mỗi người trong phiên: Hạng, MSSV, Họ tên, Loại (`Sinh viên`/`Guest`), Quiz tham gia, Quiz đã nộp, Câu đúng, Điểm Quiz, Điểm thưởng, Thời gian (giây). |
| `Theo Quiz` | Mỗi người trên mỗi Quiz: Quiz, Hạng, MSSV, Họ tên, Loại, Trạng thái (`Đã nộp`, `Chưa nộp`, `Hết thời gian`), Câu đúng, Câu sai, Điểm Quiz, Thời gian (giây), Nhận bài. |
| `Bài làm` | Mỗi câu hỏi của mỗi người: Quiz, MSSV, Họ tên, Câu hỏi, Lựa chọn (`A · <phương án>`), Kết quả (`Đúng`/`Sai` hoặc trạng thái nếu chưa nộp), Điểm tự động. |
| `Phân bố` | Mỗi phương án của mỗi câu hỏi: Câu hỏi, Số bài nộp, Lựa chọn, Số lượt, Tỷ lệ (%). |
| `Điểm thưởng` | Mỗi lần cấp điểm: MSSV, Họ tên, Điểm thưởng, Thời điểm, Người cấp. |

Cột MSSV được định dạng văn bản. Giá trị văn bản bắt đầu bằng `=`, `+`, `-`, `@`, Tab, CR hoặc LF được thêm tiền tố `'` để Excel không hiểu là công thức. Phiên không gắn lớp được ghi `Phòng mở` ở cột `Lớp` (các trang có cột này).

### 5.3. Xử lý sự cố

| Hiện tượng | Nguyên nhân | Cách xử lý |
|---|---|---|
| `403` (`WRONG_HOST`, `WRONG_ORIGIN`); giao diện báo `Bạn chưa có quyền mở nội dung này.` | Mở `/join`, `/guest`, `/screen` trên `TEACHER_ORIGIN` (trang tải được nhưng API bị từ chối); gọi API từ Origin khác; truy cập bằng host không khai báo. | Projector và người học dùng `CLASS_ORIGIN`. Khi đổi IP LAN, cập nhật `CLASS_ORIGIN` trong `.env` và khởi động lại. |
| `404` | Mở Dashboard, Editor hoặc Presenter trên `CLASS_ORIGIN`. | Giảng viên dùng `TEACHER_ORIGIN`. |
| `CSV cần dùng UTF-8 hoặc UTF-16 có BOM.` | CSV lưu bằng mã hóa ANSI/Windows-1258 hoặc UTF-16 không BOM. | Lưu lại bằng **CSV UTF-8** hoặc dùng tệp `.xlsx`. |
| `Danh sách đã thay đổi ở dòng ... Xem trước lại tệp để xác nhận các giá trị mới.` (`409 ROSTER_CHANGED`) | Danh sách lớp thay đổi giữa bước xem trước và xác nhận (ví dụ một lần import khác đã được xác nhận). | Bản xem trước bị hủy, tệp đã chọn được giữ lại; bấm **Xem trước danh sách** lần nữa, kiểm tra các dòng được liệt kê rồi xác nhận lại. |
| `429`; giao diện báo `Có nhiều yêu cầu liên tiếp. Vui lòng thử lại sau.` hoặc `Bạn gửi quá nhanh. Thử lại sau N giây.` | Vượt giới hạn tốc độ. Phản hồi có header `Retry-After`. | Chờ hết thời gian trong `Retry-After` rồi thử lại. |

Giới hạn tốc độ chính:

| Nhóm | Giới hạn |
|---|---|
| Chat phòng (gửi tin, trả lời riêng) | 20 lần / 60 giây mỗi người |
| Hỏi riêng | 5 câu / 60 giây mỗi người |
| Biểu cảm tin nhắn | 60 lần / 60 giây mỗi người |
| Biểu cảm nhanh theo slide | 1 lần / 2 giây mỗi người |
| Thao tác Quiz | 120 lệnh / phút mỗi người; 1.200 yêu cầu / phút mỗi IP |
| Tải tệp (import danh sách, ảnh, PPTX) | 120 yêu cầu / phút mỗi IP |
| Vào phòng (`/api/join`), xem lời mời, tra MSSV | 120, 120, 90 yêu cầu / phút mỗi IP, mã phiên và trình duyệt; 600 yêu cầu / phút mỗi IP |
| Đăng nhập | 20 lần / phút mỗi IP; sau 10 lần sai trên cùng email trong cửa sổ 60 giây, trả về `429` đến hết cửa sổ |
