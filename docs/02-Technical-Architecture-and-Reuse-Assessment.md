# 02 · Kiến trúc kỹ thuật và đánh giá tái sử dụng mã nguồn mở

**Nền tảng trình chiếu giảng dạy tương tác có AI hỗ trợ**  
Phiên bản 1.0 · 23/11/2026 · Cơ sở nghiệp vụ là [SRS phiên bản 1.0](./01-SRS.md).

**Quyết định chính.** Frontend Next.js/React dùng chung một bộ hiển thị slide. Backend NestJS chạy lâu dài, tổ chức theo modular monolith, quyết định trạng thái phiên và quyền đọc trên PostgreSQL. Socket.IO báo thay đổi sau khi ghi thành công. Nếu một điện thoại đang đọc slide 2 khi lớp chuyển sang slide 4, máy chủ cập nhật trạng thái chung và điện thoại giữ lựa chọn xem lại. Cùng một ranh giới quyền bảo vệ slide tương lai, Speaker Notes và kết quả quiz.

**Mục lục**  
[1. Lựa chọn kiến trúc và công nghệ](#lua-chon) · [2. Slide Engine](#slide-engine) · [3. API và real-time](#dong-bo) · [4. Mô hình dữ liệu](#du-lieu) · [5. AI](#ai) · [6. Nhập PPTX](#pptx) · [7. Kiểm chứng mã nguồn mở](#tai-su-dung) · [8. Build, Buy và Reuse](#build-buy-reuse) · [9. Bảo mật và triển khai](#van-hanh) · [10. Sơ đồ và lộ trình](#lo-trinh) · [11. Đối chiếu và thẩm định](#tham-dinh).

<a id="lua-chon"></a>

## 1. Lựa chọn kiến trúc và công nghệ

### 1.1 So sánh các phương án triển khai

Modular monolith mô tả cách tổ chức nghiệp vụ trong một backend. Next.js full-stack và Next.js + NestJS mô tả cách đặt frontend, HTTP và kết nối thời gian thực. Cả hai cách đặt đều có thể tổ chức nghiệp vụ theo module. Bảng dùng ba cấu hình cụ thể để so sánh cùng phạm vi FR-01–FR-13.

| Tiêu chí | A · Một ứng dụng NestJS phục vụ cả React build và API | B · Next.js full-stack, Node tự lưu trú | C · Next.js frontend + NestJS modular monolith |
|---|---|---|---|
| Độ phức tạp | Một bản triển khai, cần kết nối quy trình build SPA với backend. | Một project. Nếu dùng Socket.IO trên HTTP server chung phải quản lý vòng đời custom server hoặc tách tiến trình socket. | Hai bản build, một API nghiệp vụ và một frontend tĩnh. Host demo có thể là một máy. |
| Bảo trì | Code dùng chung qua package, phải giữ ranh giới giao diện/backend. | Route, render và gateway dễ dùng các đường kiểm tra quyền khác nhau nếu thiếu service dùng chung. | Module nghiệp vụ và policy trong NestJS được gọi từ cả HTTP lẫn gateway. UI nhận hợp đồng đã định kiểu. |
| WebSocket | Dùng gateway trên tiến trình Node lâu dài. | Phải chọn môi trường Node giữ kết nối lâu dài, kết hợp HTTP với socket và vận hành custom server. | Gateway dùng cùng backend đang kiểm quyền và ghi DB. Phần phát hành frontend độc lập với kết nối lớp. |
| Nhất quán | Một DB và một giao dịch cho phiên/quiz. | Cũng đạt với cùng DB và transaction, cần chia sẻ logic giữa đường ghi và socket. | Một backend ghi DB, mọi giao thức dùng cùng giao dịch. Việc tách frontend không sinh giao dịch phân tán. |
| Mở rộng | Replicate cả gói, cần phối hợp kết nối khi tăng instance. | Tải UI và socket chịu chung vòng đời triển khai nếu dùng chung server. | Có thể phân phối tài nguyên tĩnh riêng, chỉ tăng số backend khi đo thấy cần. |
| Triển khai | Một image ứng dụng và PostgreSQL. | Một dịch vụ Node tự host và DB. Các tùy chọn custom server hạn chế một số tối ưu/kiểu đóng gói Next.js. | Reverse proxy phục vụ static và chuyển HTTP/socket tới một backend, một DB. Có thêm bước đồng bộ phiên bản hợp đồng khi release. |
| Khả năng hoàn thành | Phù hợp nếu nhóm quen SPA và muốn gói toàn bộ một lần. | Hợp lý cho sản phẩm thiên CRUD, nhóm cần chứng minh riêng đường sống của gateway. | Phù hợp với trọng tâm buổi demo là ba giao diện độc lập, kiểm quyền và socket có thể kiểm thử riêng. Cần chốt sớm proxy và handshake. |

**Chọn C.** Bài này có bốn bề mặt đọc khác nhau (bản soạn, laptop, máy chiếu, điện thoại) nhưng một quy tắc công bố. Một backend duy nhất giúp kiểm cùng quy tắc cho REST, socket và media. Xuất tĩnh Next.js với các đường dẫn cố định và tham số phiên phù hợp các màn hình tương tác phía client. Nhóm có thể chạy toàn bộ trên một host. Chưa có yêu cầu nào cần microservices, Redis hay backend Next.js thứ hai. [Next.js static export](https://nextjs.org/docs/app/guides/static-exports) · [Next.js custom server](https://nextjs.org/docs/app/guides/custom-server) · [NestJS gateways](https://docs.nestjs.com/websockets/gateways).

### 1.2 Stack theo mức cần thiết

“Cốt lõi” là phụ thuộc của phương án C đã chọn. PDF không chỉ định framework, ORM, cơ sở dữ liệu hoặc nhà cung cấp AI.

| Mức | Công nghệ | Vai trò và giới hạn |
|---|---|---|
| Cốt lõi | Next.js, React, TypeScript | Các route tĩnh cho editor, Presenter, Projector, Guest. React hiển thị mô hình JSON đã lọc. TypeScript dùng chung kiểu DTO, vẫn kiểm dữ liệu ở runtime. |
| Cốt lõi | NestJS, PostgreSQL | Một nơi thực thi policy, giao dịch, khóa và ràng buộc. PostgreSQL lưu dữ liệu đủ để phục hồi trạng thái sau restart. |
| Cốt lõi | Socket.IO | Kết nối trình duyệt, room do server cấp, ack và thông báo thay đổi. Bổ sung snapshot và idempotency ở tầng ứng dụng. |
| Cốt lõi cho hai đầu vào | Gemini API, python-pptx | Một dịch vụ AI có structured output. Bộ đọc PowerPoint cô lập, xuất bản ghi văn bản có cấu trúc sang backend. |
| Nên dùng | Prisma, migration SQL có kiểm soát | ORM cho CRUD và transaction. Dùng SQL migration cho FK ghép, ràng buộc hoãn kiểm, partial unique index và khóa hàng khi cần. Kiểm bằng PostgreSQL thật. [Prisma transactions](https://www.prisma.io/docs/orm/prisma-client/queries/transactions) |
| Nên dùng | Vitest, Playwright | Test chuyển trạng thái, projection, hợp đồng, và nhiều browser context tách cookie. Dùng thêm ngữ cảnh chung cookie để thử hai tab cùng Guest. [Vitest](https://vitest.dev/guide/) · [Playwright browser contexts](https://playwright.dev/docs/browser-contexts) |
| Nên dùng | Tailwind CSS, thư viện tạo QR cục bộ qrcode | CSS cho bố cục nhiều kích thước. QR chỉ mã hóa URL join do server cấp. [Tailwind CSS](https://tailwindcss.com/docs/styling-with-utility-classes) · [node-qrcode](https://github.com/soldair/node-qrcode) |
| Tùy chọn | shadcn/ui, Motion | Có thể lấy các control truy cập bằng bàn phím. Motion chỉ dành cho chuyển động khi không làm trễ đổi slide, tôn trọng giảm chuyển động. [shadcn/ui](https://ui.shadcn.com/docs) · [Motion for React](https://motion.dev/docs/react) |

### 1.3 Ranh giới module

| Module | Sở hữu quyết định | Yêu cầu |
|---|---|---|
| Identity & Access | Tài khoản giảng viên, nhận diện Guest, quyền màn chiếu, kiểm chủ sở hữu và thành viên phiên. | FR-05, FR-12 |
| Authoring | Presentation, bản soạn, phiên bản cố định, schema slide, ghi chú, duyệt. | FR-01, FR-02, FR-03, FR-04, FR-13 |
| Session | Bắt đầu/kết thúc, slide hiện tại, tập công bố, QR, phần đang hiển thị trên Projector, số phiên bản. | FR-05, FR-06, FR-07, FR-08, FR-12 |
| Interaction | Lượt quiz, nộp/chấm, thống kê, hộp câu hỏi và biểu cảm theo slide. | FR-04, FR-09, FR-10, FR-11 |
| AI & Import | Adapter gọi Gemini, tiếp nhận PPTX, kiểm kết quả chuẩn rồi trả bản nháp cho Authoring. | FR-02, FR-04, FR-13 |
| HTTP, gateway và bộ tạo dữ liệu theo vai trò | Nhận lệnh, xác thực và gọi chung service nghiệp vụ. Dựng DTO theo quyền và phát sau commit. | FR-06–FR-12 |

<a id="slide-engine"></a>

## 2. Slide Engine dùng chung

| Hướng | Điểm mạnh | Hạn chế đối với SRS | Quyết định |
|---|---|---|---|
| React components + JSON có schema | Sửa từng trường, gắn ID slide nguồn, kiểm schema, có cùng fixture trên bốn màn hình. | Nhóm phải xác định layout và xử lý tràn chữ. | Nền tảng chính cho editor và renderer. |
| HTML/CSS là định dạng lưu của bài | Linh hoạt trình bày, dễ mở trong browser. | Khó ánh xạ ổn định về trường có thể sửa, nguy cơ đưa HTML tùy ý hoặc cả deck vào thiết bị Guest. | Dùng DOM/CSS làm đích hiển thị cho dữ liệu đã kiểm tra. |
| Thư viện trình chiếu như reveal.js | Đã có markup slide, điều hướng, Speaker View và notes. | Vẫn phải xây editor, quyền theo phiên, Review độc lập và quiz. Deck HTML có notes hoặc đầy đủ section không thích hợp để gửi nguyên cho Guest. | Reference Only cho trình chiếu. Cân nhắc adapter chỉ nhận slide được phép nếu sau này cần hiệu ứng. [Markup](https://revealjs.com/markup/) · [Speaker View](https://revealjs.com/speaker-view/) |
| Kết hợp | Dữ liệu do ứng dụng sở hữu, React dựng layout, CSS co giãn, thư viện chuyên biệt xử lý PPTX/QR. | Cần một bộ test hợp đồng để adapter giữ đúng ý nghĩa. | Chọn kết hợp này để giới hạn phần phải tự viết. |

### 2.1 Mô hình chuẩn

Slide có ID ổn định trong revision, một vị trí trong bài và một layout thuộc `title`, `content`, `quiz`. Tiêu đề là trường có thể sửa. Phần tử trong thân có ID riêng, loại, slot và thứ tự mảng. V1 hỗ trợ đoạn và danh sách các dòng có cấp bullet giới hạn. Có thể mở rộng phần tử ảnh khi đã có luồng quản lý media riêng. Kiểu quiz dành chỗ cho hoạt động của phiên, chỉ hiện đề/lựa chọn sau lệnh mở và theo quyền của giao diện. Ghi chú là cột riêng. Nguồn, trạng thái duyệt và revision thuộc metadata riêng tư.

Ví dụ là **bản ghi biên soạn nội bộ**, dùng ID rút gọn để đọc. Bảng ngay sau ví dụ xác định phần dữ liệu từng vai trò được nhận khi S4 đã công bố.

```json
{
  "schemaVersion": 1,
  "revisionId": "R7",
  "slideId": "S4",
  "position": 4,
  "layout": "content",
  "title": "Khi nào A5 được giữ?",
  "elements": [
    {"id": "E1", "type": "paragraph", "slot": "body", "text": "An và Bình cùng nhìn thấy ghế trống."},
    {"id": "E2", "type": "bullets", "slot": "body", "items": [
      {"level": 0, "text": "Gửi yêu cầu giữ ghế."},
      {"level": 0, "text": "Chờ hệ thống xác nhận."}
    ]}
  ],
  "speakerNotes": "Hỏi lớp xem vì sao chỉ một yêu cầu thành công.",
  "origin": {"kind": "ai", "operationId": "OP9"},
  "review": {"state": "Approved", "approvedBy": "T1", "editVersion": 3}
}
```

| Người đọc | Phần dữ liệu dùng để render |
|---|---|
| Editor/preview | Toàn bản ghi theo quyền sở hữu. Preview gọi cùng renderer với bản slide công khai. Khung ghi chú và phần xem trước được dựng riêng. |
| Presenter | Bản công khai của slide hiện tại/kế tiếp, dàn ý và Notes lấy từ endpoint Presenter. Slide cuối trả `nextSlide: null`. |
| Projector | Bản công khai của duy nhất slide hiện tại. QR hoặc overlay câu hỏi/kết quả là trường riêng của phiên. |
| Guest | DTO slide gồm `schemaVersion, slideId, layout, title, elements`. Với S4 ở trên có đúng hai phần tử E1/E2. Snapshot kèm danh mục ID/tiêu đề **đã công bố**. Không cấp thứ tự toàn bài, Notes, origin, review, quiz key hoặc ID slide chưa công bố. |

**Hiển thị và chỉnh sửa.** Renderer nhận một DTO hợp lệ, xuất văn bản đã escape trong các vùng CSS xác định. Projector ưu tiên khung 16:9, điện thoại cho thân bài xuống dòng và cuộn dọc, giữ thứ tự đọc. Presenter xem trước cùng nội dung, editor thay đổi dữ liệu rồi chạy lại renderer. Cảnh báo tràn chữ trước khi duyệt. ID phần tử ổn định khi chỉnh lại danh sách. AI và bộ nhập PPTX chỉ sinh ứng viên cho cùng schema. [React và khóa phần tử danh sách](https://react.dev/learn/rendering-lists).

**Phiên bản.** `schemaVersion` quản lý hợp đồng định dạng. `editVersion` kiểm soát hai thao tác ghi vào bản soạn. Mở lớp niêm phong một revision, gồm slide và quiz được duyệt dùng cho buổi đó. Lần sửa tiếp theo tạo bản sao làm việc khi cần, giữ ID nội bộ theo cặp revision/đối tượng. Trình đọc hỗ trợ fixture v1. Phiên bản không đọc được bị chặn trong editor/start với lỗi rõ. MVP chỉ cần các revision đã dùng trong phiên và bản đang soạn, chưa cần lịch sử từng lần bấm phím.

<a id="dong-bo"></a>

## 3. Hợp đồng HTTP và real-time

Khi đọc hợp đồng `view.changed`, dùng [D04 · Đồng bộ slide](./diagrams/exports/D04-slide-synchronization.svg) để phân biệt con trỏ trực tiếp do server phát với slide Guest đang xem. Khi đọc ACK, đối chiếu [D09A · Nộp trước khi đóng](./diagrams/exports/D09A-submit-before-close.svg) và [D09B · Đóng trước khi nộp](./diagrams/exports/D09B-close-before-submit.svg).

### 3.1 Nguồn trạng thái và quyền đọc

Máy chủ là nguồn có thẩm quyền. PostgreSQL lưu slide hiện tại, tập công bố từng phiên, nội dung đã cố định, trạng thái quiz, bài đã nộp, Q&A, lượt phản hồi và các phiên bản đồng bộ. RAM của backend chỉ giữ socket/room, bộ đệm thông báo ngắn và bộ đếm kết nối. Presence chỉ mang tính hiển thị. Mất RAM không làm đổi kết quả lớp.

| Trạng thái | Phạm vi và cách khôi phục |
|---|---|
| Session State | `sid, revisionId, status, currentSlideId, publishedSet, controlVersion, presenterRev, projectorRev, guestRev, qrVisible, overlay`. Khôi phục từ DB. Overlay là `none`, `results(runId)` hoặc `question(questionId)`. |
| Participant State | Thành viên bền vững theo phiên, bài và biên nhận của chính người đó. Số tab/socket đang nối là dữ liệu tạm. Các tab chia sẻ danh tính, giới hạn gửi và một lượt nộp. Nếu triển khai ĐX đếm người đang nối của F05, đếm participant phân biệt có ít nhất một kết nối còn hiệu lực. |
| Guest Viewing State | Theo **tab**, lưu `sid, mode, reviewedSlideId` trong sessionStorage. Khởi đầu Follow Live. `currentSlideId` đến từ server. Rời Review hoặc mất quyền đọc slide đã chọn mới đổi phần đang xem. Không ghi con trỏ cá nhân vào Session. |

### 3.2 API tối thiểu

Các đường dẫn dưới đây ở sau prefix `/api`. ID do server cấp, không dùng tính khó đoán của ID để cấp quyền. Vai trò trên socket được suy ra từ credential và membership.

| API hoặc nhóm thao tác | Chủ thể, đầu vào và kết quả | FR |
|---|---|---|
| `POST /auth/login`, `POST /auth/logout` | Tài khoản cấp trước. Trả cookie Presenter hoặc thu hồi phiên đăng nhập. | FR-01, FR-12 |
| `POST /presentations`, `GET/PATCH /presentations/{id}/draft` | Owner tạo/đọc/sửa bản soạn, slide/notes và quiz nháp. PATCH gửi `expectedEditVersion`, xung đột trả 409. | FR-01, FR-03, FR-04 |
| `POST /presentations/{id}/operations`, `GET /operations/{id}` | Owner. Kiểu `ai.text/ai.topic/ai.quiz/import.pptx`, khóa yêu cầu, revision, phiên bản đầu vào. JSON hoặc multipart cho tệp. Trả 202 có mã thao tác, trả tiến độ/kết quả và cảnh báo cho owner. | FR-02, FR-04, FR-13 |
| `POST /presentations/{id}/approvals` | Owner gửi loại slide/quiz, tập ID đích và phiên bản đã đọc. Trả trạng thái duyệt hoặc lỗi nguồn/thay đổi. | FR-03, FR-04 |
| `POST /presentations/{id}/sessions` | Owner gửi phiên bản mong đợi và khóa yêu cầu. Niêm phong bài, mở session và thêm slide đầu vào tập công bố trong một transaction, trả link join. | FR-05 |
| `POST /sessions/{sid}/projector-tickets`, `POST /projector/exchange`, `POST /join` | Owner cấp vé một lần cho màn chiếu. Màn chiếu đổi vé lấy quyền đọc. Guest gửi mã mời của QR, server cấp/tìm participant trong đúng phiên. | FR-05, FR-07, FR-08 |
| `GET /sessions/{sid}/views/{role}` | Snapshot nguyên tử của Presenter, Projector hoặc Guest. Định danh phải thỏa đúng role được yêu cầu. Guest kèm biên nhận của chính mình ở lượt liên quan. | FR-06, FR-07, FR-08, FR-12 |
| `GET /sessions/{sid}/slides/{id}`, `GET /sessions/{sid}/slides/{id}/media/{asset}` | Chỉ trả DTO và media sau phép kiểm theo vai trò, thuộc revision và slide tương ứng. Presenter đọc nội dung biên soạn qua endpoint có quyền riêng. | FR-07, FR-08, FR-12 |
| `POST /sessions/{sid}/commands` | Cùng phong bì và cùng handler với socket `command` ở §3.3. Dùng khi cần gửi lại có chủ đích. | FR-05–FR-12 |
| `GET /quiz/sessions/{sid}/mine` | Guest đọc các lượt của chính mình. Khi Open, Guest nhận đề và các lựa chọn. Sau khi nộp, Guest nhận biên nhận. Chỉ khi lượt ở Published và Host bật công bố cá nhân, Guest đã nộp mới nhận điểm của mình, điểm tối đa, lựa chọn đã nộp, đáp án đúng và giải thích từng câu. | FR-08, FR-09 |

Trả 401 khi thiếu quyền xác thực, 403 cho lệnh sai vai trò, 404 cho tài nguyên đọc ngoài phạm vi, 409 cho xung đột, 410 cho phiên đã kết thúc đối với thành viên/đường join hợp lệ, 422 cho payload sai và 429 kèm thời gian chờ khi vượt mức. API upload có thêm 413 và 415. Không phản chiếu dữ liệu bị từ chối vào thông báo lỗi.

### 3.3 Event contract

Socket.IO trên `/socket.io/` sử dụng WebSocket hoặc nâng cấp từ long-polling. Handshake kiểm Origin và credential. Server gia nhập room theo `sid` và vai trò đã xác thực. Khi xử lý từng message, kiểm lại quyền, trạng thái và schema. ACK thành công chỉ phát sau commit. Socket.IO có thứ tự giao nhận trên kết nối, mặc định mỗi thông điệp có thể đến tối đa một lần. Kết nối lại cần quy trình phục hồi riêng. [Delivery guarantees](https://socket.io/docs/v4/delivery-guarantees/) · [Connection state recovery](https://socket.io/docs/v4/connection-state-recovery/) · [Middleware](https://socket.io/docs/v4/middlewares/).

| Hướng và tên | Trường nghiệp vụ chính | Người nhận hoặc hiệu lực |
|---|---|---|
| Client → server · `subscribe` | sid, vai trò mong muốn, lastViewRev nếu có | Xác thực, vào room đúng quyền, trả snapshot tài khoản hiện thời. Client giữ tạm các sự kiện đến trong lúc nạp. |
| Presenter → `command` | `slide.select(slideId)`, `qr.set(visible)`, `session.end`, kèm `expectedControlVersion` | Cập nhật con trỏ và tập công bố/QR/trạng thái trong giao dịch. Chọn lại chính slide hiện tại là thao tác không làm đổi trạng thái. |
| Presenter → `command` | `quiz.open/close/publish(runId)`, `question.handle/publish(questionId)`, `overlay.hide`, `overlay.show(kind,id)` | Kiểm BR-06/08/09. Chỉ được chiếu lại câu/kết quả đã công bố. Các lệnh điều khiển đều cần phiên bản điều khiển. |
| Guest → `command` | `quiz.submit(runId,answers[])`, `question.ask(slideId,text)`, `reaction.send(slideId,kind)` | Lấy participant từ credential. Gửi riêng ACK/biên nhận hoặc lỗi. Không nhận participantId từ client như bằng chứng danh tính. |
| Server → từng room · `view.changed` | `sid, rev, changes[]` (Presenter thêm `controlVersion`). Các loại gồm `slide.changed`, `qr.changed`, `quiz.opened/closed/resultsPublished`, `overlay.changed`, `session.ended`. | Tạo payload riêng cho từng vai trò. Guest nhận slide hiện tại/đề Open theo quyền, Projector nhận slide hiện tại và overlay được chọn. ID slide chưa chiếu không đi vào thông báo Guest. |
| Server → mọi tab trong room Presenter · `view.changed` | `sid, rev=presenterRev, controlVersion, changes[]`. Bao gồm thay đổi điều khiển và các loại `quiz.tally`, `question.received/handled`, `reaction.summary`. | Phát sau commit, kể cả tới tab vừa gửi lệnh. Khi Guest gửi reaction hoặc bài quiz, chỉ bản riêng của Presenter tăng rev. `controlVersion` giữ giá trị đã commit. |
| Server → từng room · `view.head` | `sid, rev` hiện tại của vai trò | Đối chiếu định kỳ, GT mỗi 5 giây. Phát hiện mất gói cuối hoặc backend chết sau commit nhưng trước khi emit. |
| Server → tab Presenter gửi lệnh · `ack` | `sid, requestId, ok, controlVersion` và kết quả hoặc mã lỗi. | ACK thành công trả phiên bản sau commit, kể cả khi lệnh hợp lệ giữ nguyên trạng thái. Phát lại trả đúng kết quả và phiên bản của lần commit ban đầu. Lệnh mới dùng phiên bản cũ nhận `STALE_CONTROL_VERSION` (HTTP 409) kèm phiên bản hiện hành. |

Ví dụ trong phiên A. Tab Presenter A chọn S4, tab B cùng nhận cập nhật từ room Presenter. Bản `slide.changed` dưới đây dành cho Presenter. Biên nhận riêng của Guest không chứa điểm hay đáp án.

```json
[
  {"event":"command","v":1,"sid":"A","requestId":"C19","kind":"slide.select","expectedControlVersion":8,"data":{"slideId":"S4"}},
  {"event":"ack","v":1,"sid":"A","requestId":"C19","ok":true,"controlVersion":9},
  {"event":"view.changed","v":1,"sid":"A","rev":21,"controlVersion":9,"changes":[{"kind":"slide.changed","currentSlideId":"S4","newlyPublishedIds":["S4"]}]},
  {"event":"command","v":1,"sid":"A","requestId":"G1-42","kind":"quiz.submit","data":{"runId":"R1","answers":[{"questionId":"Q1a","optionId":"O2"},{"questionId":"Q1b","optionId":"O3"}]}},
  {"event":"ack","v":1,"requestId":"G1-42","ok":true,"data":{"runId":"R1","receiptId":"B17","acceptedAt":"2026-11-23T02:10:00Z"}},
  {"event":"ack","v":1,"requestId":"G2-11","ok":false,"error":{"code":"QUIZ_CLOSED"}}
]
```

Ví dụ dưới đây minh họa các payload ở ba thời điểm của lớp, trên ba kênh có dãy revision độc lập. R2 có một câu. Guest ở chế độ Review nhận đề qua panel quiz riêng và tiếp tục đọc slide đã chọn.

```json
[
  {"event":"view.changed","v":1,"sid":"A","rev":15,"changes":[{"kind":"quiz.opened","runId":"R2","questions":[{"id":"Q2a","stem":"Nhìn thấy ghế trống đã đủ để giữ ghế?","options":[{"id":"O1","label":"Có"},{"id":"O2","label":"Chưa đủ"}]}]}]},
  {"event":"view.changed","v":1,"sid":"A","rev":29,"controlVersion":9,"changes":[{"kind":"reaction.summary","slideId":"S2","understood":1,"unclear":2}]},
  {"event":"view.changed","v":1,"sid":"A","rev":18,"changes":[{"kind":"quiz.resultsPublished","runId":"R2","totalSubmissions":2,"questions":[{"id":"Q2a","options":[{"label":"Có","count":1},{"label":"Chưa đủ","count":1}]}]}]}
]
```

Theo thứ tự, người nhận là Guest, Presenter và Projector. Khi công bố câu hỏi Q&A, Projector nhận `overlay.changed {kind: "question", text}` với duy nhất nội dung đã chọn. Nội dung `question.received` của Guest gửi riêng chỉ tới Presenter. Khi lượt chuyển sang Published, Guest thấy trạng thái của lượt. Guest đã nộp đọc kết quả cá nhân qua `/quiz/sessions/{sid}/mine` trong thời gian Host cho phép. Điểm cá nhân và đáp án chi tiết không được phát chung vào room của lớp.

### 3.4 Phiên bản, đồng thời và phục hồi

1. `PresentationSessions.controlVersion` là bộ đếm điều khiển có thẩm quyền. Trong transaction khóa phiên, xác thực và kiểm phạm vi. Lệnh Presenter mới phải có `expectedControlVersion` bằng giá trị đang khóa. Tăng một lần nếu thay đổi trạng thái điều khiển. Lệnh cũ bị từ chối trước khi ghi. Mọi `quiz.submit`, `reaction.send`, `question.ask` của Guest đều giữ nguyên bộ đếm. Receipt của một lệnh phát lại hợp lệ trả ACK cũ trước bước so phiên bản.
2. Mỗi vai trò có một dãy revision liên tục cho **các thay đổi mà vai trò đó được nhận**. Mỗi transaction tăng tối đa một lần trên mỗi dãy bị ảnh hưởng. Gộp nhiều thay đổi cùng transaction vào một `changes[]`. Ví dụ đóng phiên có thể đồng thời đóng quiz. Biên nhận cá nhân lấy qua ACK hoặc `/quiz/sessions/{sid}/mine`, tránh để Guest này thấy lưu lượng dữ liệu riêng của Guest khác.
3. Đăng ký room rồi giữ tạm event đến trong lúc nạp. Đọc tất cả thành phần của snapshot trong một transaction đọc nhất quán (REPEATABLE READ), sau đó áp các revision liên tiếp lớn hơn. Nếu `rev ≤ last` thì bỏ. Nếu nhảy quá một hoặc `view.head` vượt bản đã áp, nạp lại snapshot. Với HTTP đọc slide bất đồng bộ, chỉ áp phản hồi khớp `sid/rev/mode` và ID yêu cầu mới nhất để dữ liệu cũ không kéo UI lùi. Snapshot Presenter mang đồng thời `controlVersion`, `rev=presenterRev` và trạng thái của phiên tại cùng lần đọc. ACK dùng để chốt lệnh cá nhân. Áp phiên bản điều khiển theo giá trị lớn nhất đã xác nhận cho cùng `sid`, chỉ tiến `presenterRev` khi áp trọn snapshot hoặc event liên tiếp. Khi hở dãy, reconnect hoặc nhận `STALE_CONTROL_VERSION`, đồng bộ snapshot trước khi cho gửi lệnh điều khiển mới. Người dùng quyết định gửi lại ý định còn phù hợp với `requestId` mới.
4. Khi Guest đang Review, áp slide hiện tại của phiên vào chỉ báo **Đang giảng**. Giữ slide đang đọc và dữ liệu lựa chọn xem lại. Khi bấm **Về bài giảng**, lấy con trỏ phiên mới nhất. Khi mất kết nối, hiển thị trạng thái đang chờ. Người dùng có thể phát lại cùng yêu cầu chưa nhận ACK sau khi mạng phục hồi, hàng đợi không tự sinh một bài nộp mới.
5. Sau restart, các tab kết nối lại với credential còn hiệu lực, nhận trạng thái đã commit từ DB. Nếu phiên đã kết thúc, trả màn kết thúc và xóa nội dung phiên khỏi UI. Khi mất gói cuối nhưng socket còn sống, `view.head` kéo client về đúng trạng thái. Bản đầu dùng một gateway, không cần triển khai nhật ký event để phát lại toàn bộ lịch sử.

**Ví dụ hai tab (D04, AC-17).** Hai tab Presenter cùng đọc `(controlVersion=8, presenterRev=20)`. Tab A chọn S4 và commit thành (9,21). ACK về A mang 9, còn event (9,21) đến cả A và B. Guest A đang Review gửi reaction trên S2, bản tổng hợp đến các tab Presenter mang (9,22). Một lệnh B đã chuẩn bị từ v8 bị từ chối. B đọc snapshot (9,22), xác nhận lại ý định rồi gửi `qr.set` với khóa mới và v9. Nếu QR thực sự đổi, lần commit này cho (10,23). ACK v9 đến muộn sau đó chỉ xác nhận lệnh cũ. Khi B mất event 21 và nhận 22 hoặc thấy `view.head` vượt rev đang giữ, B nạp snapshot trước khi tiếp tục.

<a id="du-lieu"></a>

## 4. Mô hình dữ liệu logic

ERD có [trang tổng quan](./diagrams/exports/D07A-data-overview.svg) và bốn trang chi tiết cho [bài giảng và tài nguyên](./diagrams/exports/D07B-authoring.svg), [định nghĩa quiz và nguồn](./diagrams/exports/D07C-quiz-definition.svg), [phiên và tương tác](./diagrams/exports/D07D-session.svg), [lượt quiz và bài nộp](./diagrams/exports/D07E-submission.svg). Trên D07E, đi từ QuizSubmissions về cả QuizRuns lẫn SessionParticipants để kiểm hai đầu của ràng buộc cùng phiên.

Ký hiệu `sid` là session, `rid` là revision bài, `qid` là định danh bộ quiz, `questionId` là định danh câu trong bộ. PK là khóa chính, UQ là duy nhất, FK là khóa ngoại. Dùng ID ổn định cho đối tượng và đối chiếu thêm khóa phạm vi. Tất cả bảng nghiệp vụ có thời gian ghi theo máy chủ. Các cột của quan hệ bắt buộc là `NOT NULL`, gồm toàn bộ khóa phạm vi của lượt, bài nộp và đáp án. Hai đích overlay là liên kết tùy chọn và được kiểm riêng bên dưới.

| Bảng / thành phần | Khóa và quan hệ chính | Trạng thái, chỉ mục và toàn vẹn |
|---|---|---|
| Users, AuthSessions | Users PK userId, UQ email chuẩn hóa. AuthSessions PK tokenHash, FK userId. | Chỉ cấp tài khoản giảng viên, lưu password hash, expiry/revokedAt. Index phiên đăng nhập theo userId. |
| Presentations, DeckRevisions | PK presentationId, ownerId → Users. DeckRevisions PK rid, presentationId → Presentations. | Index (ownerId, updatedAt). Revision Working/Sealed, editVersion. Partial UQ một Working mỗi bài. Một Sealed có thể cấp cho nhiều phiên. |
| Slides, SlideElements | Slides PK (rid,slideId), FK rid, UQ (rid,position). SlideElements nằm trong cột elements JSONB theo thứ tự của slide. | Trường title, layout, notes riêng, schemaVersion, origin, reviewState, approvedBy/At, editVersion. reviewState gồm NotRequired cho phần tự soạn/nhập thuần, Draft/Approved cho nội dung AI. Kiểm schema, ID phần tử duy nhất trong slide, position dương. Gộp elements vì toàn slide được lưu/hiển thị như một đơn vị. |
| PrivateAssets, SlideAssets | Asset PK assetId, FK ownerId, storageKey riêng duy nhất. Liên kết PK (rid,slideId,assetId), FK tới Slides và PrivateAssets. | Gắn tệp/ảnh đại diện với slide sau khi kiểm quyền cùng chủ sở hữu. Query tải theo sid + slide đã được phép + quan hệ tới asset. Fixture TS-10 gắn riêng media cho S2 và S5 để kiểm được cả cho phép và từ chối. |
| Quizzes, QuizQuestions | Quizzes PK (rid,qid), FK rid → DeckRevisions(rid). QuizQuestions PK (rid,qid,questionId), FK (rid,qid), UQ (rid,qid,position). | Draft có 0..n câu. Approved có ít nhất 1 câu và mọi câu đạt BR-11, người/giờ duyệt. Câu lưu stem, explanation và correctOptionId riêng. Cả nguồn lẫn quiz phải cùng revision. |
| QuizOptions, QuizQuestionSources | QuizOptions PK (rid,qid,questionId,optionId), FK tới câu. QuizQuestionSources PK (rid,qid,questionId,slideId), FK tới câu và (rid,slideId) của Slides. | UQ (rid,qid,questionId,position). FK từ (rid,qid,questionId,correctOptionId) của câu sang QuizOptions, cho phép trì hoãn kiểm tới commit. Khi duyệt xác minh ít nhất hai lựa chọn và một nguồn/câu. Index (rid,slideId) cho vô hiệu hóa duyệt. |
| PresentationSessions | PK sid, UQ (sid,rid), rid → DeckRevisions, creatorId → Users. UQ (creatorId,startRequestId) với inputHash trả đúng phiên khi mất ACK lúc tạo. currentSlideId, status, controlVersion, ba viewRev, qrVisible, overlay, joinCode. | Active/Ended, UQ joinCode ngẫu nhiên chỉ cấp quyền xin vào lớp, lưu riêng trong DB để dựng lại đúng QR sau restart. FK (sid,currentSlideId) → SessionPublishedSlides hoãn kiểm tới commit. Bắt đầu ghi cả slide đầu và current. Index (rid,status). |
| SessionPublishedSlides | PK (sid,slideId), FK (sid,rid) → PresentationSessions và (rid,slideId) → Slides. | firstPublishedAt và thứ tự công bố đầu tiên. Index (sid,firstPublishedAt). Quay lại slide không xóa hàng lịch sử. |
| SessionParticipants, ProjectorGrants | Participant PK (sid,participantId), FK sid, UQ (sid,guestKeyHash). Grant PK grantId, FK sid. | guestKeyHash dẫn xuất theo phiên từ credential ẩn danh. Grant có ticketHash/tokenHash duy nhất, expiry, redeemedAt, revokedAt. Vé dùng một lần, token chỉ đọc trong một phiên. |
| QuizRuns | PK runId, UQ (sid,runId), UQ (sid,runId,rid,qid), UQ (sid,rid,qid). FK (sid,rid) → PresentationSessions và (rid,qid) → Quizzes. | Chỉ tạo lượt từ định nghĩa Approved còn hợp lệ. Approved/Open/Closed/PublishedResults, các mốc thời gian và người điều khiển. Partial unique index (sid) WHERE status = 'Open'. UQ (sid,rid,qid) giới hạn một lượt mỗi định nghĩa trong phiên. Khi chọn overlay, kiểm đúng sid và trạng thái. |
| QuizSubmissions | PK submissionId, FK (sid,participantId) → SessionParticipants, **FK (sid,runId,rid,qid) → QuizRuns**. UQ (sid,runId,participantId), UQ (submissionId,rid,qid). | requestId, payloadHash, acceptedAt. Chỉ bài đã chốt xuất hiện trong bảng này. Có thể tổng hợp theo tiền tố (sid,runId) của UQ nghiệp vụ. Biên nhận dùng submissionId, chỉ chủ bài nộp/Presenter được tra theo quyền. |
| SubmissionAnswers | PK (submissionId,questionId), FK (submissionId,rid,qid) → QuizSubmissions, FK (rid,qid,questionId,optionId) → QuizOptions. | Mỗi bài có một lựa chọn đúng phạm vi cho mỗi câu. Service kiểm đủ tập câu rồi ghi cả bài và đáp án nguyên tử. Khóa ghép chặn cả lựa chọn thuộc câu khác. |
| StudentQuestions | PK (sid,studentQuestionId), FK (sid,participantId) → SessionParticipants và FK (sid,slideId) → SessionPublishedSlides. | New/Handled/Published. text, publishedAt, requestId. Index (sid,status,createdAt). Trạng thái Published độc lập với việc câu còn đang chiếu hay đã ẩn. |
| Reactions | PK reactionId, FK (sid,participantId) → SessionParticipants và (sid,slideId) → SessionPublishedSlides. | kind thuộc understood/unclear. Index (sid,slideId,kind), (sid,participantId,createdAt). Khóa participant khi xét thời điểm gửi gần nhất để giới hạn qua hai tab. |
| CommandReceipts | PK (sid,actorKey,requestId), FK sid. actorKey lấy từ principal đã xác thực, không lấy từ request body. | kind, hash nội dung chuẩn hóa, mã kết quả và ID biên nhận tối thiểu. Ghi cùng transaction thay đổi, kể cả Q&A, Reactions và Presenter. Phục vụ phát lại trong vòng đời phiên. |
| AuthoringOperations | PK opId, FK ownerId và rid, UQ (ownerId,requestId). | kind, inputHash, expectedEditVersion, trạng thái, lease, resultRef, errorCode. Index (status,leaseUntil) cho công việc nền. Input tạm và tệp thuộc riêng owner. |

**Tính bất biến.** Service khóa revision khi lưu, duyệt hoặc mở lớp. So `editVersion` rồi mới thay nội dung/nguồn. Với revision Sealed, đường ghi phải tạo Working hoặc từ chối sửa trực tiếp. Khi mở phiên từ Working, kiểm toàn bộ slide đủ điều kiện, bỏ qua quiz Draft, kiểm lại mọi quiz mang nhãn Approved và chỉ tạo QuizRuns từ định nghĩa hợp lệ, đặt slide đầu và công bố nó trong cùng transaction. Bất kỳ bộ mang nhãn Approved mà rỗng hoặc có câu sai BR-11 đều làm giao dịch tạo phiên/lượt thất bại nguyên tử. Khi dùng lại Sealed, cũng kiểm trước khi tạo lượt. Ngay trước `quiz.open`, khóa phiên và lượt, đọc lại định nghĩa cố định, kiểm ít nhất một câu, mọi câu hợp lệ với nguồn trong revision và chưa có lượt Open. Việc mở Quiz không thay đổi tập slide đã công bố hoặc slide hiện tại. Lỗi giữ nguyên trạng thái và không phát đề. Nếu dùng lại Sealed ở lớp B, tạo tập công bố, participant và lượt quiz mới cho B. FK theo sid ngăn B thừa hưởng S4 hay bài nộp của lớp A. Hành vi transaction và FK ghép dựa trên cơ chế PostgreSQL. [Constraints](https://www.postgresql.org/docs/current/ddl-constraints.html) · [Explicit locking](https://www.postgresql.org/docs/current/explicit-locking.html).

**Thứ tự chốt bài (BR-07, D09A/B).** Xác thực Guest, kiểm phiên Active và lượt thuộc đúng phiên trước khi tra receipt. Khóa theo thứ tự **session → quiz run → participant**. K là `(sid,actorKey,requestId)`, trong đó actorKey do server suy ra. So hash của loại lệnh, tài nguyên đích và nội dung chuẩn hóa (với bài quiz, sắp cặp câu/lựa chọn theo ID câu). Một khóa từng dùng cho Q&A hoặc lượt khác cùng phiên cũng được tìm thấy. So lại biên nhận trước khi xét bài của chính Guest trong lượt. Nếu va UQ do ghi đồng thời, rollback, đọc lại trong giao dịch mới và áp lại cùng thứ tự. Lệnh đóng khóa cùng phiên/lượt.

| Điều kiện đầu tiên thỏa khi xử lý `quiz.submit` | Kết quả gửi lại | Ghi mới |
|---|---|---|
| Credential, vai trò hoặc phạm vi sai, hay phiên đã Ended | Từ chối theo §3.2. Với thành viên cũ của phiên Ended trả 410. | Không đọc/trả receipt của phiên khác. |
| Có receipt K, hash khớp, kể cả sau khi đóng | Biên nhận đã commit của chính Guest. | Không |
| Có receipt K, hash khác, kể cả khi đã có bài hoặc lượt đã đóng | `IDEMPOTENCY_CONFLICT` | Không |
| Chưa có receipt K, Guest đã có bài trong lượt | `ALREADY_SUBMITTED` | Không |
| Chưa có receipt K và chưa có bài, lượt Approved | `QUIZ_NOT_OPEN` | Không |
| Cùng hai điều kiện trên, lượt Closed hoặc PublishedResults | `QUIZ_CLOSED` | Không |
| Chưa có receipt K và chưa có bài, lượt Open, đáp án thiếu/thừa/trùng câu hoặc sai lựa chọn | Lỗi dữ liệu 422. | Không |
| Chưa có receipt K và chưa có bài, lượt Open, mỗi câu có đúng một lựa chọn hợp lệ | Sau commit, ACK biên nhận và gửi thống kê riêng cho Presenter. | Ghi nguyên tử submission, answers, receipt và presenterRev. |

**Thống kê.** Tổng bài theo UQ của lượt. Với mỗi câu, đếm lựa chọn từ SubmissionAnswers, lấy cả lựa chọn có 0 lượt bằng phép nối từ tập Options. Tổng số chọn của mỗi câu bằng số bài hoàn chỉnh. Tỷ lệ = số chọn / số bài, mẫu số 0 hiển thị 0. Presenter xem phân bố ngay. Payload công bố chỉ có nhãn lựa chọn, số lượt và tổng bài của đúng lượt đã công bố. Các số liệu có thể tính lại từ DB sau restart.

**Toàn vẹn phần chiếu.** Hai cột nullable `overlayRunId` và `overlayQuestionId` của PresentationSessions biểu diễn none/results/question. CHECK hàng `num_nonnulls(overlayRunId, overlayQuestionId) <= 1` cho phép cả hai NULL. FK (sid,overlayRunId) → QuizRuns(sid,runId), FK (sid,overlayQuestionId) → StudentQuestions(sid,studentQuestionId) dùng MATCH SIMPLE. Service kiểm PublishedResults/Published khi chọn overlay dưới khóa phiên. Chuyển slide xóa cả hai cột trong cùng giao dịch. QR độc lập và dựng lại được cùng join URL sau restart.

**Khóa đích của các FK ghép.** Mỗi khóa đích dưới đây là PK hoặc UQ toàn bảng, không trì hoãn. Chỉ các FK vòng currentSlideId và correctOptionId mới cần cho phép trì hoãn tới commit. Chỉ mục unique có điều kiện trên QuizRuns(sid) giới hạn một lượt Open mỗi phiên. Tương tự, chỉ mục trên DeckRevisions(presentationId) với trạng thái Working giới hạn một bản đang soạn. Hai chỉ mục này chỉ áp dụng cho các hàng thỏa điều kiện. [PostgreSQL về khóa ngoại](https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-FK) · [PostgreSQL về partial unique index](https://www.postgresql.org/docs/current/indexes-partial.html).

| Khóa đích toàn bảng | Tham chiếu sử dụng |
|---|---|
| Slides PK (rid,slideId), Quizzes PK (rid,qid) | SlideAssets, QuizQuestionSources, SessionPublishedSlides → Slides. QuizQuestions, QuizRuns → Quizzes. |
| QuizQuestions PK (rid,qid,questionId), QuizOptions PK (rid,qid,questionId,optionId) | QuizOptions và QuizQuestionSources → câu. QuizQuestions.correctOptionId và SubmissionAnswers.optionId → lựa chọn của chính câu. |
| PresentationSessions UQ (sid,rid), SessionPublishedSlides PK (sid,slideId) | SessionPublishedSlides và QuizRuns → phiên/revision. PresentationSessions.currentSlideId, StudentQuestions và Reactions → slide đã công bố. |
| SessionParticipants PK (sid,participantId), StudentQuestions PK (sid,studentQuestionId) | QuizSubmissions, StudentQuestions, Reactions → người trong phiên. Overlay câu hỏi → StudentQuestions. |
| QuizRuns UQ (sid,runId), UQ (sid,runId,rid,qid) | Overlay kết quả dùng cặp đầu. QuizSubmissions dùng bộ bốn để ràng buộc cả phiên và định nghĩa. |
| QuizSubmissions UQ (submissionId,rid,qid) | SubmissionAnswers dùng cả ba cột, giữ câu trả lời cùng định nghĩa với bài nộp. |

<a id="ai"></a>

## 5. AI cho soạn bài và quiz

**Chọn Gemini API qua backend** vì có thể yêu cầu đầu ra theo JSON Schema cho cả hai loại nội dung. Model cụ thể được cấu hình qua `AI_MODEL`, chọn model hỗ trợ schema tại lúc triển khai. Dùng một adapter có hai kiểu kết quả. Runtime của Codex/Claude Code chỉ phục vụ nhóm lập trình. Gemini cung cấp hình dạng dữ liệu, còn tính đúng của kiến thức và quy trình duyệt thuộc ứng dụng/giảng viên. [Gemini structured outputs](https://ai.google.dev/gemini-api/docs/structured-output) · [Bảo vệ API key](https://ai.google.dev/gemini-api/docs/api-key).

| Tác vụ | Đầu vào được phép gửi | Đầu ra đích và tiêu chí |
|---|---|---|
| `ai.text` | Đoạn giảng viên dán/chọn, thao tác rút gọn/chia ý/gợi ý notes và ngôn ngữ. | Danh sách ứng viên slide hoặc đề xuất trên các trường đích. Notes đi vào trường riêng trên bản nháp, chỉ áp khi giảng viên chọn. |
| `ai.topic` | Chủ đề, người học, số slide và ngôn ngữ. | Mảng slide đúng số yêu cầu, layout hợp lệ, tiêu đề và phần tử văn bản trong giới hạn. Server cấp ID, version và trạng thái Draft. |
| `ai.quiz` | Tập cặp slideId và nội dung công khai lấy từ revision thuộc chủ bài. | Schema yêu cầu `questions` là mảng có `minItems: 1`. Máy chủ từ chối `[]` trước khi ghi bất kỳ câu/quiz nào. Mỗi câu trả stem, options, correctOption, explanation, sourceSlideIds. Validate nguồn là tập con khác rỗng của tập đã chọn, đáp án thuộc đúng lựa chọn. |

**Luồng xử lý.** Presenter gửi yêu cầu có idempotency key. Backend kiểm phạm vi bài và giới hạn độ dài/số trang, ghi operation trước khi gọi API. Bộ xử lý nền nhẹ trong cùng ứng dụng lấy operation có lease. Prompt cố định theo tác vụ và phiên bản, phần tài liệu đặt trong trường dữ liệu riêng. Không cấp công cụ, quyền ghi, token hay thông tin lớp cho model. Chỉ gửi nội dung cần cho tác vụ. Kiểm tra schema ở backend, tiếp đó kiểm logic, độ dài, số lựa chọn, ngôn ngữ mong đợi qua người duyệt và nguồn theo revision. So lại phiên bản đầu vào trước khi ghi atomically vào vùng nháp riêng. Bản nháp do giảng viên soạn có thể chưa có câu. Khi duyệt, khóa bản soạn, kiểm số câu ≥ 1 và mọi câu theo BR-11 rồi mới ghi Approved. Presenter thấy nguồn cạnh câu hỏi, có thể sửa/loại, phê duyệt đúng phiên bản. Thao tác công bố là lệnh phiên hoàn toàn riêng.

**Lỗi và thử lại.** Operation có trạng thái Pending, Running, Succeeded, Failed hoặc Unknown. Kết quả sai schema/nguồn, bị chặn bởi nhà cung cấp hoặc thay đổi revision không được lưu vào bài. Server chỉ lưu mã lỗi và metadata cần tra cứu. Gửi lại cùng khóa và nội dung trả cùng operation. Nếu đã gọi ra ngoài rồi mất kết nối trước khi rõ kết quả, đánh dấu Unknown khi lease hết, hiển thị trạng thái chi phí chưa rõ và cho chủ bài chủ động tạo yêu cầu mới. Với job chưa gọi được upstream, có thể thử lại có giới hạn. Chốt kết quả theo lease còn hiệu lực để kết quả cũ không ghi lần hai. Đề xuất giới hạn 20 slide/lần và thời gian chờ nhà cung cấp 60 giây, hiệu chỉnh sau TS-03/06. Dùng API thật cho demo thành công và adapter giả lập cho lỗi xác định.

<a id="pptx"></a>

## 6. Nhập PPTX thành nội dung chỉnh sửa được

| Hướng | Chỉnh tiêu đề/nội dung và dùng cho AI | Chi phí và suy giảm | Quyết định |
|---|---|---|---|
| Đọc slide, shape, text frame bằng python-pptx | Lấy thứ tự slide và paragraph/run để ánh xạ vào Slide v1, giữ tiếng Việt. | Có runtime Python nhỏ. Phải quy định thứ tự đọc, mẫu bố cục và cảnh báo. | **Chọn** vì phù hợp trực tiếp AC-04. [python-pptx](https://python-pptx.readthedocs.io/en/latest/) · [Slides API](https://python-pptx.readthedocs.io/en/latest/api/slides.html) · [Working with text](https://python-pptx.readthedocs.io/en/latest/user/text.html) |
| Đọc trực tiếp XML/ZIP trong Node | Có thể giải mã các trường cần và dùng cùng backend TypeScript. | Nhóm phải tự xử lý quan hệ OOXML, thứ tự, placeholder và lỗi tương thích. | Dự phòng cho tập PPTX rất hẹp nếu host cấm Python. Chi phí duy trì bộ đọc cao hơn. |
| Chuyển PPTX thành HTML | Có thể giữ phần bố cục quan sát được trong một số bộ chuyển đổi. | HTML cần lọc và phân tích ngược thành các trường chuẩn. Bố trí chữ theo tọa độ có thể làm hỏng thứ tự đọc. | Dùng để đối chiếu trực quan nếu cần. Không chọn làm dữ liệu biên soạn. |
| Render mỗi trang ra ảnh | Giữ được hình dáng khi font và bộ render phù hợp. | Chữ thành pixel, cần OCR và phục hồi cấu trúc để sửa. Gửi ảnh sang AI làm tăng chi phí và mất căn cứ văn bản. | Thích hợp cho thumbnail hỗ trợ người soát. Không đạt FR-13 khi dùng làm kết quả duy nhất. |

**Hợp đồng ánh xạ.** Duyệt slide theo thứ tự presentation, ưu tiên title placeholder cho tiêu đề. Nối các run theo thứ tự trong paragraph, giữ dấu và ngắt đoạn. Lấy các text shape còn lại theo thứ tự ổn định đã công bố cho importer (từ trên xuống, trái sang phải, chỉ số shape để phân xử). Lấy đoạn đầu có chữ làm tiêu đề khi thiếu title, giữ các đoạn còn lại làm thân. Giữ cấp bullet trong giới hạn schema, chuẩn hóa font sang font của ứng dụng. Bản nhập luôn cho sửa title/body. Gặp một slide chỉ có hình trong bộ có phần chữ hợp lệ, giữ vị trí bằng placeholder riêng tư có cảnh báo để giảng viên sửa/bỏ trước buổi dạy. Toàn bộ không có chữ dùng được thì từ chối. Mẫu phức tạp hai cột, bảng, chart, SmartArt, ảnh, hiệu ứng hoặc font khác đều có thể suy giảm. Liệt kê `slideNumber, objectKind, reason` ở preview. V1 ưu tiên text, bảng/ảnh/notes PowerPoint có thể bỏ với cảnh báo. Speaker Notes do editor nhập vẫn được giữ riêng.

**Tiếp nhận và cô lập.** Bắt buộc owner, kiểm hạn mức trước khi đọc thân tệp lớn, phần mở rộng, kiểu nội dung, chữ ký và cấu trúc gói PPTX/PresentationML. GT tối đa 20 MiB nén, 100 MiB giải nén cộng dồn, 2.000 entry, 100 slide và 30 giây phân tích. Đọc có giới hạn thực tế, kiểm cả kích thước khai báo và số byte đã đọc. Dùng thư mục riêng tên ngẫu nhiên, cấm tên phần thoát thư mục, không giải nén theo tên do khách chọn. Từ chối gói mã hóa, macro, đối tượng thực thi/OLE, XML có DTD hoặc tham chiếu ngoài nguy hiểm. Với hyperlink ngoài, chỉ giữ chữ hiển thị và ghi cảnh báo, không truy xuất đích. Chạy parser bằng tiến trình con quyền tối thiểu trong môi trường hạn chế CPU/RAM, không có mạng hoặc secret của backend. Kiểm schema DTO trước khi gắn nguyên tử vào bản soạn. Xóa tệp tạm sau thành công/lỗi và quét phần quá hạn sau restart. [Hướng dẫn upload của OWASP](https://github.com/OWASP/CheatSheetSeries/blob/master/cheatsheets/File_Upload_Cheat_Sheet.md).

**Cửa nghiệm thu importer.** Fixture ba slide có tiếng Việt, bullet lồng, thiếu tiêu đề và đối tượng phức tạp. So thứ tự, văn bản sau lưu/mở lại, vị trí cảnh báo và khả năng dùng chính văn bản đã sửa để AI sinh quiz. Dùng thêm tệp hỏng, quá hạn mức, bị cấm và chỉ gồm ảnh. Tiêu chí chính là dữ liệu sửa được và suy giảm có thể nhận biết. Chưa có mẫu PPTX thực của lớp để định lượng độ bao phủ.

<a id="tai-su-dung"></a>

## 7. Kiểm chứng trực tiếp hai repository Huashu

**Phương pháp và mốc bằng chứng.** Ngày 23/11/2026, đối chiếu README, LICENSE, cây Git đệ quy, ngôn ngữ, manifest khi có, lịch sử commit và mã nguồn của đường chuyển đổi. Dùng commit trên nhánh master tại mốc 00:00 UTC cùng ngày để các đường dẫn có thể tái kiểm. Các nhận xét “có mã” dưới đây là kết quả đọc tĩnh. Khả năng chạy trong môi trường của nhóm, độ trung thực của tệp xuất và hiệu năng đều **chưa xác minh bằng thực thi**.

### 7.1 huashu-slide-doubao · Reject cho runtime của đồ án

| Hạng mục | Bằng chứng và ý nghĩa |
|---|---|
| Danh tính, cấu trúc và bảo trì | Commit `aa2a9f2`, 13/10/2026, cây tại commit có 20 tệp. Root có SKILL, README, LICENSE, test-prompts, assets, references và scripts. GitHub ghi nhận JavaScript/Python. Kho chưa archived lúc khảo sát. test-prompts thể hiện các tình huống prompt, không chứng minh bộ exporter đã vượt test tích hợp ở máy nhóm. [Cây đã khóa](https://github.com/alchaincyf/huashu-slide-doubao/tree/aa2a9f20ffc4354df98b1097852352ea066b9692) · [Commit](https://github.com/alchaincyf/huashu-slide-doubao/commit/aa2a9f20ffc4354df98b1097852352ea066b9692) |
| License | LICENSE tại commit là MIT, có yêu cầu giữ copyright và thông báo cấp phép khi phân phối bản sao/phần đáng kể. Tài sản thương hiệu và điều kiện dịch vụ tạo ảnh cần xem riêng nếu sử dụng. [LICENSE](https://github.com/alchaincyf/huashu-slide-doubao/blob/aa2a9f20ffc4354df98b1097852352ea066b9692/LICENSE) |
| Cơ chế tạo slide và dịch vụ ngoài | README và SKILL mô tả agent trong Doubao gọi image_gen tích hợp để tạo hình từng trang, sau đó ghép ra tệp trình chiếu. Script upload ảnh riêng dùng ImgBB và cần khóa khi chọn dùng. Repo không cung cấp một endpoint soạn slide cấu trúc cho ứng dụng của nhóm. [README](https://github.com/alchaincyf/huashu-slide-doubao/blob/aa2a9f20ffc4354df98b1097852352ea066b9692/README.en.md) · [SKILL](https://github.com/alchaincyf/huashu-slide-doubao/blob/aa2a9f20ffc4354df98b1097852352ea066b9692/SKILL.md) · [upload_image.py](https://github.com/alchaincyf/huashu-slide-doubao/blob/aa2a9f20ffc4354df98b1097852352ea066b9692/scripts/upload_image.py) |
| HTML và PPTX thực sự có gì | create_slides.py dùng Pillow và python-pptx, tạo slide rồi gọi add_picture. image_deck_html.py tạo section/img cho từng ảnh và ghi HTML. Nhánh HTML có thể chỉnh sửa dùng html2pptx.js với Chromium/Playwright, thêm text/shape/image lên đối tượng presentation. Do đó kho vừa là AI skill vừa có công cụ chuyển đổi thực. [Ghép PPTX](https://github.com/alchaincyf/huashu-slide-doubao/blob/aa2a9f20ffc4354df98b1097852352ea066b9692/scripts/create_slides.py#L98) · [Ghép HTML](https://github.com/alchaincyf/huashu-slide-doubao/blob/aa2a9f20ffc4354df98b1097852352ea066b9692/scripts/image_deck_html.py) · [Hàm HTML → PPTX](https://github.com/alchaincyf/huashu-slide-doubao/blob/aa2a9f20ffc4354df98b1097852352ea066b9692/scripts/html2pptx.js#L916) |
| Node.js, React và khả năng tách | html2pptx.js export hàm CommonJS nhận HTML cục bộ và đối tượng presentation tương thích. Có thể nghiên cứu dùng riêng ở Node khi có browser, thư viện và tệp đầu vào phù hợp. Root không có package.json/lock cho một trình biên tập React. Đường sinh ảnh chính cần runtime Doubao. [Scripts tại commit](https://github.com/alchaincyf/huashu-slide-doubao/tree/aa2a9f20ffc4354df98b1097852352ea066b9692/scripts) |
| Mức phù hợp | Ảnh phủ trang không đáp ứng sửa title/body hoặc trích nguồn theo phần tử. Export chạy ngược chiều FR-13. Không tìm thấy nghiệp vụ phiên, điều phối quiz hay kiểm quyền Guest trong cây này. **Reject** làm dependency sản phẩm. Tham khảo được cách phân biệt deck ảnh và deck có text khi viết báo cáo. |

### 7.2 huashu-design · Reference Only

| Hạng mục | Bằng chứng và ý nghĩa |
|---|---|
| Danh tính, cấu trúc và bảo trì | Commit `9371131`, 22/11/2026. Cây có 496 tệp với assets, demos, references, scripts, SKILL, SECURITY, package.json và lockfile. GitHub ghi nhận HTML, Python, JavaScript, Shell và CSS. Root manifest là 3.5.0. Kho chưa archived và có cập nhật gần ngày khảo sát, điều này chưa xác lập cam kết bảo trì API. [Cây đã khóa](https://github.com/alchaincyf/huashu-design/tree/937113133ae446a69ea19d4ceed6cbd2ed3c7735) · [Commit](https://github.com/alchaincyf/huashu-design/commit/937113133ae446a69ea19d4ceed6cbd2ed3c7735) · [Manifest](https://github.com/alchaincyf/huashu-design/blob/937113133ae446a69ea19d4ceed6cbd2ed3c7735/package.json) |
| License và bản chất | Root LICENSE là MIT, giữ thông báo khi phân phối bản sao/phần đáng kể. README/SKILL tổ chức hoạt động của agent để làm thiết kế HTML-native. Demos là các ví dụ đầu ra, không thấy ứng dụng lớp học có backend, model participant và phân quyền phiên trong cây khảo sát. [LICENSE](https://github.com/alchaincyf/huashu-design/blob/937113133ae446a69ea19d4ceed6cbd2ed3c7735/LICENSE) · [README](https://github.com/alchaincyf/huashu-design/blob/937113133ae446a69ea19d4ceed6cbd2ed3c7735/README.en.md) · [SKILL](https://github.com/alchaincyf/huashu-design/blob/937113133ae446a69ea19d4ceed6cbd2ed3c7735/SKILL.md) |
| Tạo HTML và xuất PPTX/PDF | Agent soạn HTML theo quy ước. CLI export_deck_pptx.mjs dùng pptxgenjs, nạp html2pptx.js, lặp các trang HTML rồi gọi writeFile. Helper dùng Playwright đo DOM và tạo text/shape/image. Export PDF dùng Chromium và pdf-lib. Cây còn có nhánh Python pptx_from_rendered.py. Những đường này nhận HTML/rendered deck để **xuất**, khác chiều đọc PPTX của AC-04. [CLI PPTX](https://github.com/alchaincyf/huashu-design/blob/937113133ae446a69ea19d4ceed6cbd2ed3c7735/scripts/export_deck_pptx.mjs#L67) · [Helper](https://github.com/alchaincyf/huashu-design/blob/937113133ae446a69ea19d4ceed6cbd2ed3c7735/scripts/html2pptx.js#L916) · [CLI PDF](https://github.com/alchaincyf/huashu-design/blob/937113133ae446a69ea19d4ceed6cbd2ed3c7735/scripts/export_deck_pdf.mjs) |
| Dependencies và dịch vụ ngoài | Manifest khai báo pdf-lib, playwright và pptxgenjs. Đường xuất cần browser, font và asset phù hợp. Các script tạo ảnh/cloud có đường gọi CLI/dịch vụ ngoài tùy chọn. Đường xuất với asset cục bộ có thể đánh giá riêng với việc tạo ảnh. Không đưa script lấy asset qua mạng hoặc quyền của coding agent vào server lớp học. [Manifest](https://github.com/alchaincyf/huashu-design/blob/937113133ae446a69ea19d4ceed6cbd2ed3c7735/package.json#L35) · [Mã tạo ảnh](https://github.com/alchaincyf/huashu-design/blob/937113133ae446a69ea19d4ceed6cbd2ed3c7735/scripts/gen_image.py) · [Mô tả luồng dữ liệu của tác giả](https://github.com/alchaincyf/huashu-design/blob/937113133ae446a69ea19d4ceed6cbd2ed3c7735/SECURITY.md) |
| Node.js, React và khả năng tách | CLI Node và helper có thể tách để khảo sát export offline nếu có nhu cầu về sau. package.json đóng gói skill/scripts và không công bố entry point cho React Slide Editor. Việc nhúng HTML agent sinh vào Guest phát sinh rủi ro dữ liệu và kiểm quyền. Playwright cùng Chromium làm nặng đường phục vụ. [Package](https://github.com/alchaincyf/huashu-design/blob/937113133ae446a69ea19d4ceed6cbd2ed3c7735/package.json) · [Scripts](https://github.com/alchaincyf/huashu-design/tree/937113133ae446a69ea19d4ceed6cbd2ed3c7735/scripts) |
| Mức phù hợp | **Reference Only** cho bố cục, mẫu kiểm tra tràn chữ và cách xuất HTML có kiểm soát. MVP cần slide JSON, editor có quyền, import và tương tác theo phiên. Nếu sau này có yêu cầu xuất PPTX, đánh giá lại riêng helper trên bộ fixture có chữ Việt, font, gradient và bố cục thuộc phạm vi. |

**Lựa chọn tái sử dụng trực tiếp.** Dùng python-pptx cho việc đọc tệp, React/HTML cho renderer các layout giới hạn và Socket.IO cho vận chuyển. Reveal.js là phương án đã xem xét ở §2. PptxGenJS trong hai đường xuất không thay vị trí bộ đọc PowerPoint. Trước khi chọn version triển khai, khóa dependency, chạy fixture và lưu phiên bản thành công cùng kết quả TS-04/05. [python-pptx và license](https://github.com/scanny/python-pptx/blob/master/LICENSE) · [Socket.IO](https://socket.io/docs/v4/delivery-guarantees/) · [reveal.js](https://revealjs.com/).

<a id="build-buy-reuse"></a>

## 8. Build, Buy và Reuse

“Buy” áp dụng cho dịch vụ mô hình AI và có thể cho hosting/DB quản lý. Một dịch vụ trình chiếu trọn gói sẽ chuyển quyền điều khiển phiên và dữ liệu lớp sang bên ngoài, gây khó khăn cho việc chứng minh hai quyết định kiến trúc trong P3. Bảng ghi phần nhóm cần sở hữu và phần dùng lại.

| Component | Build | Reuse | Adapt | Recommendation | Reason |
|---|---|---|---|---|---|
| Slide Engine | Schema và ba layout | React, DOM/CSS | Template nhận DTO | Build + Reuse | Schema thống nhất cho AI, import, ba màn và slide nguồn. |
| Slide Editor | Form sửa title/body, Notes, duyệt | React form controls | Component truy cập bàn phím | Build phần biên soạn văn bản tối thiểu | Editor toàn canvas vượt nhu cầu sửa chữ. |
| Presentation Viewer | View model theo vai trò | Cùng renderer và CSS responsive | Khung 16:9/khung dọc | Reuse nội bộ một renderer | Một lỗi hiển thị có thể phát hiện bằng cùng fixture. |
| PPTX Import | Kiểm tệp, ánh xạ, cảnh báo | python-pptx | Adapter chuẩn hóa shape/text | Reuse thư viện, build mapper | Đọc được văn bản để sửa, kiểm soát suy giảm. |
| AI Integration | Prompt, validation, review | Gemini structured output | Adapter một nhà cung cấp | Buy API, build luồng duyệt | Chứng minh tích hợp sản phẩm thật, giữ quyền của giảng viên. |
| Presenter View | Notes, Next, outline, điều khiển | Renderer, UI controls | Bố cục laptop | Build | Điều khiển riêng phụ thuộc chính xác nghiệp vụ phiên. |
| Projector View | QR, overlay được phép | Renderer, qrcode | Hiển thị toàn màn hình | Build + Reuse | Phải chứng minh đúng thời điểm công bố. |
| Guest View | Follow Live/Review, Về bài giảng | Renderer, biểu mẫu | Thao tác điện thoại | Build + Reuse | Con trỏ cá nhân và giới hạn lịch sử là đặc thù lớp học. |
| Quiz | Vòng đời, policy, chấm, biên nhận | Giao dịch và ràng buộc PostgreSQL | Form chọn đáp án | Build nghiệp vụ | Cần chốt đúng khi đóng/nộp đồng thời. |
| Q&A | Hộp riêng và lệnh chọn chiếu | Transport, controls | Danh sách theo quyền | Build nghiệp vụ | Tư cách hiển thị công khai do Presenter quyết định. |
| Reactions | Kiểm hạn mức, gắn slide, đếm | DB, transport | Hai nút phản hồi | Build nghiệp vụ | Đếm theo slide đang đọc và theo participant. |
| Real-time Synchronization | Policy, snapshot và revision | Socket.IO | Room/DTO riêng theo vai trò | Reuse transport, build đồng bộ | Kết nối có thể mất bản tin dù giao thức giữ thứ tự. |

<a id="van-hanh"></a>

## 9. Bảo mật và triển khai

### 9.1 Điểm thực thi quyền

| Bề mặt | Kiểm tra bắt buộc trong thiết kế | Minh chứng |
|---|---|---|
| Đăng nhập và trình duyệt | Password hash Argon2id, session opaque ngẫu nhiên lưu hash, expiry, thu hồi logout. Cookie Presenter host-only trên origin giảng viên, Secure, HttpOnly, SameSite. Kiểm CSRF cho HTTP thay đổi dùng cookie và kiểm Origin khi mở socket. Giới hạn login/join theo nguồn và principal. | TS-10, TS-17 |
| QR và Guest | Link `/join?j=<mã-mời>` là quyền xin tham gia phiên Active. Tra mã để lấy sid, tạo/tìm participant bằng khóa ẩn danh theo phiên. Credential browser có thể dùng lại sau đứt mạng. Mã QR không mang slideId, host token hoặc vé màn chiếu. | TS-08, TS-13 |
| Projector trên laptop | Presenter mở cửa sổ với noopener ở origin lớp, đường `/screen#ticket=…`. Đổi vé một lần qua HTTPS lấy token chỉ đọc theo sid, xóa fragment. Quyền giữ theo tab. Cookie giảng viên chỉ gửi tới origin giảng viên. Origin lớp chỉ phục vụ API/room cho Guest và Projector, không có đường đọc hoặc điều khiển của Presenter. Hết hạn, thu hồi hoặc Ended dừng cấp nội dung. | TS-08, TS-10, TS-17 |
| HTTP/query/asset | Guard xác thực, service kiểm owner/participant/grant, sid, revision và tập công bố trước khi query hoặc stream tài nguyên. Media phải thuộc **slide được phép**. Projector chỉ lấy current, Guest lấy published, Presenter owner lấy revision. Snapshot/asset nhạy cảm dùng `Cache-Control: private, no-store`, không qua CDN hay cache ảnh chung. | TS-09, TS-10, TS-13 |
| Socket | Kiểm Origin, credential, hoạt tính và vai trò tại handshake/subscribe. Server chọn room và kiểm lại quyền từng command. Mỗi lần phát chọn audience và DTO riêng. Đặt thời điểm ngắt tại expiry của credential, kể cả socket chỉ nghe. Thu hồi/logout loại kết nối khỏi room, Ended chỉ cho phép thông báo kết thúc tối thiểu. | TS-10, TS-16, TS-17 |
| Input, hiển thị và quota | JSON schema giới hạn trường, kích thước và enum. Text của sinh viên/AI hiển thị dưới dạng văn bản. GT câu hỏi tối đa 500 ký tự, 5 câu/phút/participant. Reactions áp BR-10. Quota AI theo tài khoản, giới hạn upload theo §6. Kiểm khi nhận yêu cầu và trước commit cho điều kiện có thể đã thay đổi. | TS-05, TS-07, TS-14, TS-15 |
| Bài nộp và dữ liệu công bố | Khóa scope, FK ghép, UQ, idempotency (§4). Đường tạo DTO quiz công khai chọn rõ stem/option label khi Open và dữ liệu đếm khi Presenter công bố. Notes/next/answer key/giải thích/từng bài ở query riêng. | TS-10, TS-11, TS-12, TS-18 |

### 9.2 Sơ đồ triển khai và phục hồi

[D08 · Deployment Diagram](./diagrams/exports/D08-deployment.svg) thể hiện hai cửa sổ trên laptop và hai origin tại reverse proxy. Cửa sổ Projector đọc dữ liệu bằng grant riêng. Máy chiếu vật lý nhận tín hiệu màn hình mở rộng từ laptop.

```mermaid
flowchart LR
    P[Laptop Presenter] -->|HTTPS hoặc WSS| N[Reverse proxy TLS]
    J[Màn hình Projector] -->|HTTPS hoặc WSS| N
    G[Điện thoại Guest] -->|HTTPS hoặc WSS| N
    N --> F[Next.js static build]
    N --> A[NestJS HTTP và Socket.IO]
    A --> D[(PostgreSQL)]
    A --> V[(Volume riêng cho tệp tạm và media)]
    A -->|Hàng công việc cục bộ| I[Tiến trình nhập PPTX cô lập]
    I -->|Kết quả JSON giới hạn| A
    A -->|HTTPS phía server| M[Gemini API]
```

- **Host.** Một VM/container host Linux, một Nginx, hai virtual host HTTPS dùng chung static build. Origin giảng viên phục vụ editor/Presenter. Origin lớp phục vụ join/Guest/Projector. Mỗi frontend gọi `/api/` và `/socket.io/` cùng origin với trang, cả hai chuyển tới một NestJS chạy liên tục. Kiểm allowlist route, Origin và credential tại server. Không cấp CORS có credential từ origin lớp sang origin giảng viên. Proxy chuyển Upgrade/Connection, giữ long-polling và đặt idle timeout dài hơn heartbeat/timeout. URL UI cố định dùng query/fragment để static build không cần biết sid khi build. Kiểm chứng proxy và chứng chỉ trên điện thoại thật. [Next.js self-hosting](https://nextjs.org/docs/app/guides/self-hosting) · [Nginx WebSocket proxying](https://nginx.org/en/docs/http/websocket.html).
- **DB và storage.** PostgreSQL trên mạng riêng, có thể cùng VM cho demo hoặc dùng dịch vụ quản lý. Volume riêng cho upload tạm và media đã gắn quyền, có thể thay bằng object storage private sau này. Parser là tiến trình cục bộ được giám sát, nhận job/tệp ở khu vực riêng, trả JSON qua IPC hoặc thư mục trao đổi. Đặt giới hạn CPU/RAM/thời gian và tách mạng/credential bằng sandbox hệ điều hành. Backend không cung cấp cổng công khai cho parser.
- **Cấu hình.** `DATABASE_URL`, `PRESENTER_ORIGIN`, `CLASS_ORIGIN`, `COOKIE_SECRET`, `GUEST_HMAC_KEY`, `AI_API_KEY`, `AI_MODEL`, `PRIVATE_STORAGE_ROOT` đặt ở backend/secret store. Frontend chỉ nhận địa chỉ công khai cần điều hướng. Thời hạn và ngưỡng tải cấu hình được. Giữ cùng khóa định danh sau restart để hai tab vẫn ánh xạ về cùng participant.
- **Quan sát.** Log có requestId, sid nội bộ, loại lệnh, kết quả, độ trễ, lỗi provider/import, chênh revision, reconnect và duplicate. Loại bỏ prompt thô, nội dung câu hỏi, đáp án cá nhân, khóa API, token và query chứa mã mời. Theo dõi p95 và tỷ lệ lỗi khi diễn tập TS-19/22.
- **Sao lưu.** Bản backup chứa DB và media tham chiếu của một bản cài đặt. Khi kiểm thử phục hồi, dùng bản backup cùng mốc trong môi trường cách ly và kiểm FK, tổng bài, slide đã công bố và quyền tải media bằng TS-21. Tệp tạm tự hết hạn. Mặc định đề xuất xóa dữ liệu phiên sau 30 ngày, thời hạn bản sao và quyền truy cập cần chốt ở MỞ-05.
- **Khi cần tăng quy mô.** Đo contention của khóa phiên và áp lực số socket trước. Nếu thêm backend replica, cần adapter phát giữa instance và cấu hình điều phối kết nối phù hợp với transport. Vẫn giữ DB làm nơi chốt nghiệp vụ. Chỉ chọn nền tảng serverless làm host gateway khi chính nền tảng đã xác nhận hỗ trợ kết nối dài và quy trình test qua proxy đạt mục tiêu.

#### Ranh giới dữ liệu của mỗi bản cài đặt

Mỗi bản cài đặt có một cụm PostgreSQL độc lập và giữ dữ liệu nghiệp vụ của chính nó, gồm tài khoản, bài giảng, lớp, phiên và kết quả Quiz. Các bản cài đặt dùng chung source, phiên bản ứng dụng, schema và lịch sử migration. Dữ liệu khác nhau là trạng thái hợp lệ.

<a id="lo-trinh"></a>

## 10. Sơ đồ thiết kế và lộ trình phát triển

### Bộ hình cho báo cáo

Các hình draw.io bên dưới là bản trình bày cho báo cáo. Bảy khối Mermaid trong §9–10 giữ các góc nhìn của Task 01. Hai khối sequence và state machine đã được đồng bộ theo các hợp đồng hiện tại. Phần [rà soát từng sơ đồ Mermaid](./diagrams/DESIGN-GUIDELINES.md#mermaid) ghi những điểm được giữ hoặc làm rõ khi dựng lại.

| Góc nhìn | Hình trình bày | Nguồn chỉnh sửa | Điểm đối chiếu |
|---|---|---|---|
| D01 · Kiến trúc logic | [SVG](./diagrams/exports/D01-system-architecture.svg) | [draw.io](./diagrams/source/D01-system-architecture.drawio) | §1, §2, §9 · giao diện, ranh giới, dịch vụ ngoài |
| D02 · Use case | [SVG](./diagrams/exports/D02-use-cases.svg) | [draw.io](./diagrams/source/D02-use-cases.drawio) | SRS §2/§5 · 10 UC và đúng tác nhân |
| D03 · Activity | [SVG](./diagrams/exports/D03-slide-authoring.svg) | [draw.io](./diagrams/source/D03-slide-authoring.drawio) | §2, §5, §6 · ba đầu vào, nhánh lỗi và duyệt AI |
| D04 · Sequence đồng bộ | [SVG](./diagrams/exports/D04-slide-synchronization.svg) | [draw.io](./diagrams/source/D04-slide-synchronization.drawio) | §3 · hai tab Presenter, phiên bản sau commit, Guest Review và Follow Live |
| D05 · State machine quiz | [SVG](./diagrams/exports/D05-quiz-states.svg) | [draw.io](./diagrams/source/D05-quiz-states.drawio) | §4 · vòng đời định nghĩa và vòng đời lượt |
| D06 · Component | [SVG](./diagrams/exports/D06-components.svg) | [draw.io](./diagrams/source/D06-components.drawio) | §1.3, §3, §9.1 · module, port, dependency và DTO |
| D07 · ERD | [Tổng quan](./diagrams/exports/D07A-data-overview.svg), [soạn bài](./diagrams/exports/D07B-authoring.svg), [định nghĩa quiz](./diagrams/exports/D07C-quiz-definition.svg), [phiên](./diagrams/exports/D07D-session.svg), [bài nộp](./diagrams/exports/D07E-submission.svg) | [draw.io · 5 trang](./diagrams/source/D07-data-model.drawio) | §4 · PK, FK ghép, UQ và bội số |
| D08 · Deployment | [SVG](./diagrams/exports/D08-deployment.svg) | [draw.io](./diagrams/source/D08-deployment.drawio) | §9.2 · thiết bị, origin, artifact và tiến trình |
| D09 · Sequence nộp quiz | [Nộp trước](./diagrams/exports/D09A-submit-before-close.svg), [đóng trước](./diagrams/exports/D09B-close-before-submit.svg) | [draw.io · 2 trang](./diagrams/source/D09-quiz-submission.drawio) | §3, §4 · giao dịch, biên nhận, khóa trùng và hai thứ tự chốt |

### 10.1 Góc nhìn tác nhân và hoạt động

Sơ đồ use case dưới đây dùng flowchart để biểu diễn tác nhân, biên hệ thống và mục tiêu. Số UC theo [danh mục use case](./01-SRS.md#use-case). Projector là đầu ra của UC-05/07/09. AI API tham gia các ca soạn nội dung, không tham gia điều khiển buổi dạy.

```mermaid
flowchart LR
    T[Giảng viên]
    G[Sinh viên]
    AI[AI API]
    subgraph Web[Ứng dụng lớp học]
        U1([UC-01/03 · Soạn bài và nhập PPTX])
        U2([UC-02/04 · Sinh nháp và duyệt])
        U3([UC-05/07 · Chiếu bài và điều hành quiz])
        U4([UC-06/08 · Theo dõi và nộp bài])
        U5([UC-09 · Đặt câu hỏi và phản hồi])
        U6([UC-10 · Khôi phục hoặc kết thúc])
    end
    T --- U1
    T --- U2
    U2 --- AI
    T --- U3
    G --- U4
    T --- U5
    G --- U5
    T --- U6
    G --- U6
```

Activity Diagram mô tả hai điểm chặn trước khi nội dung AI được trình chiếu.

```mermaid
flowchart LR
    I[Chủ đề hoặc đoạn văn] --> A[Gemini tạo ứng viên]
    P[PPTX] --> X[Chuẩn hóa văn bản]
    X --> E[Giảng viên sửa]
    X -->|Yêu cầu AI| A
    A --> V{Schema và nguồn hợp lệ?}
    V -->|Sai| F[Báo lỗi và giữ bài cũ]
    V -->|Đúng| E
    E --> D{Nội dung AI đã duyệt?}
    D -->|Chưa| E
    D -->|Rồi hoặc dữ liệu tự soạn| R[Phiên dùng revision cố định]
    R --> S[Presenter chọn slide để công bố]
```

### 10.2 Sequence Diagram · Chuyển slide khi một người xem lại

```mermaid
sequenceDiagram
    participant P as Presenter tab A
    participant P2 as Presenter tab B
    participant A as Backend
    participant D as PostgreSQL
    participant J as Projector
    participant G1 as Guest Review S2
    participant G2 as Guest Follow Live
    P->>A: Chọn S4 với expectedControlVersion 8
    A->>D: Khóa phiên, đặt current và thêm S4 vào tập công bố
    D-->>A: Commit controlVersion 9 và presenterRev 21
    A-->>P: ACK v9
    A-->>P2: view.changed tới mọi tab Presenter (v9, rev21)
    A-->>J: Slide hiện tại S4
    A-->>G1: Con trỏ trực tiếp S4
    A-->>G2: Con trỏ trực tiếp S4
    Note over G1: Giữ nội dung S2 trên màn hình
    G1->>A: Reaction trên S2 đang xem lại
    A-->>P2: Tổng hợp sau commit (v9, rev22)
    P2->>A: Lệnh đã chuẩn bị ở v8
    A-->>P2: STALE_CONTROL_VERSION, nạp snapshot (v9, rev22)
    G2->>A: Đọc S4 theo quyền Guest
    A-->>G2: SlidePublic S4
    G1->>A: Chọn Về bài giảng và đọc slide hiện tại
    A-->>G1: SlidePublic S4 nếu vẫn là hiện tại
```

Đường nộp quiz cùng lúc đóng được mô tả theo thứ tự khóa ở §4. TS-12 phải kiểm cả hai thứ tự commit, gồm trường hợp ACK mất sau khi ghi.

### 10.3 State Machine Diagram · Quiz

```mermaid
stateDiagram-v2
    state "Draft của bản soạn" as Draft
    state "Approved của bản soạn" as Definition
    state "Approved của lượt trong phiên" as Ready
    state "Published Results" as Published
    [*] --> Draft
    Draft --> Definition: Presenter duyệt ít nhất một câu, mọi câu hợp lệ
    Definition --> Draft: Sửa nội dung hoặc nguồn ở bản soạn
    Definition --> Ready: Kiểm lại định nghĩa hợp lệ rồi tạo lượt
    Ready --> Open: Kiểm lại định nghĩa, phiên Active, nguồn đã chiếu, chưa có lượt Open
    Open --> Closed: Presenter đóng hoặc kết thúc phiên
    Closed --> Published: Presenter công bố trong phiên Active
    Published --> [*]
```

Mũi tên từ Definition sang Ready tạo bản ghi lượt mới. Cùng bộ quiz Approved có thể tạo lượt khác trong phiên khác. Closed được phép là điểm dừng đến cuối buổi. Bật/tắt overlay của lượt Published chỉ điều khiển cách chiếu. SRS BR-06/08 quy định đầy đủ người thực hiện và dữ liệu được xem.

### 10.4 Component Diagram và ERD

```mermaid
flowchart LR
    UI[Editor và ba giao diện] --> R[Renderer React dùng chung]
    UI --> H[HTTP controller]
    UI --> W[Socket.IO gateway]
    H --> Z[Identity và policy]
    W --> Z
    Z --> B[Authoring]
    Z --> S[Session]
    Z --> Q[Interaction]
    B --> Ad[AI và PPTX adapters]
    B --> DB[(PostgreSQL)]
    S --> DB
    Q --> DB
    DB --> V[Snapshot và DTO theo vai trò]
    V --> H
    V --> W
```

```mermaid
erDiagram
    USERS ||--o{ PRESENTATIONS : owns
    PRESENTATIONS ||--o{ DECK_REVISIONS : versions
    DECK_REVISIONS ||--o{ SLIDES : contains
    DECK_REVISIONS ||--o{ QUIZZES : defines
    QUIZZES ||--o{ QUIZ_QUESTIONS : contains
    QUIZ_QUESTIONS ||--o{ QUIZ_OPTIONS : offers
    QUIZ_QUESTIONS ||--o{ QUIZ_QUESTION_SOURCES : cites
    SLIDES ||--o{ QUIZ_QUESTION_SOURCES : supports
    DECK_REVISIONS ||--o{ PRESENTATION_SESSIONS : anchors
    PRESENTATION_SESSIONS ||--|{ SESSION_PUBLISHED_SLIDES : publishes
    SLIDES ||--o{ SESSION_PUBLISHED_SLIDES : appears
    PRESENTATION_SESSIONS ||--o{ SESSION_PARTICIPANTS : admits
    PRESENTATION_SESSIONS ||--o{ QUIZ_RUNS : starts
    QUIZZES ||--o{ QUIZ_RUNS : instantiates
    QUIZ_RUNS ||--o{ QUIZ_SUBMISSIONS : receives
    SESSION_PARTICIPANTS ||--o{ QUIZ_SUBMISSIONS : submits
    QUIZ_SUBMISSIONS ||--|{ SUBMISSION_ANSWERS : records
    QUIZ_OPTIONS ||--o{ SUBMISSION_ANSWERS : selected
    SESSION_PARTICIPANTS ||--o{ STUDENT_QUESTIONS : asks
    SESSION_PARTICIPANTS ||--o{ REACTIONS : sends
```

ERD Mermaid hiển thị các quan hệ nghiệp vụ chính. D07 và §4 đi sâu vào FK ghép, dữ liệu riêng tư, thao tác và grant. Deployment Diagram ở §9.2. Các bảng chuyển trạng thái, ERD và ranh giới module đã trả lời các câu hỏi thiết kế của MVP nên chưa cần thêm Class Diagram.

### 10.5 Lộ trình và điều kiện nghiệm thu từng giai đoạn

| Giai đoạn | Mục tiêu và deliverables | Phụ thuộc | Tiêu chí hoàn thành | Rủi ro cần kiểm sớm |
|---|---|---|---|---|
| 1 · Đặc tả | Hai tài liệu này, nguồn truy vết, quyết định và câu hỏi mở. | Hai đầu vào và XN. | Mọi FR có BR, UC, AC, TS. Phản biện đối chiếu ở §11. | Nhầm đề xuất với yêu cầu trường. |
| 2 · Dữ liệu và Slide Engine | Schema v1, migration, DTO theo vai trò, fixture có Notes và slide tương lai. | 1. | Kiểm phần lưu/đọc và renderer của TS-01, allowlist DTO của TS-10 bằng fixture tĩnh S2/S5 có media và Notes. | Lộ cả deck hoặc nguồn quiz mất liên kết. |
| 3 · Ba giao diện và vào lớp | Presenter/Projector/Guest, login/join, QR và màn hình mở rộng. Chạy thử HTTPS/proxy thật sớm. | 2. | Kiểm login/join, QR, lần đọc đầu và hai origin bằng thiết bị thật. Phần đổi slide của TS-08 hoàn tất ở mốc 4. | Cấu hình mạng trường hoặc cửa sổ máy chiếu. |
| 4 · Đồng bộ theo phiên | Giao dịch công bố, dãy revision, Follow Live/Review, snapshot/heartbeat. | 2–3. | Hoàn tất TS-08/09. Chạy phần slide, reconnect/restart và lệnh cũ của TS-16/17 qua HTTP/socket/DB thật. Phần quiz chờ mốc 5. | Ép Review đổi trang, lệnh từ tab cũ ghi đè. |
| 5 · Quiz, Q&A, Reactions | Lượt quiz, biên nhận, điều phối câu hỏi và tổng hợp riêng theo slide. | 2, 4. | Hoàn tất TS-10–TS-18 liên quan lớp học trên API, socket, dữ liệu và quyền thật. TS-10 thử điều khiển quiz sai vai trò. TS-16 đóng quiz khi mất kết nối. TS-17 xen reaction giữa hai tab và kết thúc khi Q2 Open. Dùng hai điện thoại và kiểm cạnh tranh ở PostgreSQL. | Đếm hai lần hoặc công bố trước lệnh. |
| 6 · AI thật | Adapter Gemini, structured output, review và liên kết nguồn. Kiểm quota/chính sách từ giai đoạn 1. | 2–5, danh tính owner, MỞ-03. | TS-02/03/06/07, ít nhất một lần tạo slide và quiz thật thành công. | Hallucination, quota, timeout và phí khi thử lại. |
| 7 · PPTX | Importer cô lập, ánh xạ văn bản, báo suy giảm, edit → AI. Thu fixture của lớp từ giai đoạn 1. | 2 và luồng AI của 6 cho TS-04. | TS-04/05, chốt độ bao phủ fixture MỞ-04. | Trật tự text box và font tiếng Việt. |
| 8 · Hoàn thiện UI | Điều hướng, trạng thái mất mạng, bàn phím, tương phản, khung dọc và máy chiếu. | 3–7. | TS-20 trên ma trận thiết bị, xử lý lỗi rõ ràng. | Hiệu ứng làm chậm hoặc che nội dung. |
| 9 · Kiểm thử tổng thể | Test hợp đồng, DB, E2E, tải và khôi phục. Kiểm thử chức năng chạy tại từng giai đoạn trước. | 2–8 và host demo. | TS-01–TS-22 có kết quả, dấu vết đo và lỗi còn lại được phân loại. | Kết quả môi trường giả lập khác Wi-Fi thật. |
| 10 · Báo cáo và demo cuối | Kịch bản TicketBox, ảnh chụp bốn ngữ cảnh, số đo thực, sơ đồ cập nhật và kết luận. | 9 và dữ liệu được phép dùng. | Một laptop, một màn chiếu, ít nhất hai điện thoại chứng minh bốn điểm trên trang 3 PDF. | Thời gian demo, mạng và quota tại lớp. |

<a id="tham-dinh"></a>

## 11. Đối chiếu và thẩm định kỹ thuật

### 11.1 Đối chiếu SRS ↔ kiến trúc ↔ dữ liệu ↔ hợp đồng ↔ nghiệm thu

| Câu hỏi rà soát | Căn cứ cụ thể sau khi chỉnh | Cách chứng minh ở bước thực hiện |
|---|---|---|
| 1. Có bỏ sót đề gốc? | P1 có hai đầu vào AI, import sửa được, quiz có nguồn và duyệt. P2 có laptop/máy chiếu/điện thoại, QR theo phiên và TicketBox. P3 có bốn minh chứng demo. Mỗi dòng đều có FR và test trong ma trận SRS §9. | TS-02/03/04/06, TS-08–TS-18, trình bày hai quyết định đồng bộ và kiểm quyền. |
| 2. Có nâng đề xuất thành yêu cầu? | SRS §1/§8 tách ĐX/GT/MỞ. Màn hình kính, Motion, danh sách nhiều bài và hiệu ứng ở mức tùy chọn. Số Guest, thời gian và chính sách định danh là mặc định cần đo/chốt. | Đối chiếu từng tiêu chí P0 và danh sách MỞ-01–MỞ-05. |
| 3. Có quy tắc mâu thuẫn? | BR-02/06 tách duyệt nội dung khỏi mở một lượt. BR-07 ưu tiên phục hồi biên nhận đã có trước kiểm Open trong phiên Active. BR-08 tách Closed khỏi công bố và khỏi trạng thái overlay. | TS-06, TS-11, TS-12, TS-17. |
| 4. Mỗi chức năng có thiết kế hỗ trợ? | §1.3 gán FR vào module, §3.2/3.3 bao phủ bản soạn, chia sẻ, các lệnh tương tác và đọc theo quyền. | Kiểm ma trận FR-01–FR-13 với đầu mối HTTP/socket tương ứng. |
| 5. Dữ liệu đủ và đúng phạm vi? | §4 có FK từ submission tới participant và đúng run/session, FK option thuộc đúng câu, nguồn quiz cùng revision, current thuộc tập công bố. | TS-01, TS-06, TS-12, TS-13. |
| 6. Slide tương lai có thể lộ? | Đọc cả nội dung lẫn media qua tập đã công bố của đúng sid. Bỏ qua S3 giữ nó ngoài tập kể cả khi current là S4. Snapshot, HTML và cache không nhúng cả deck. | TS-09, TS-10, gồm đọc S2 hợp lệ và S5 bị từ chối. |
| 7. Ghi chú có tới Guest/Projector? | Notes nằm cột riêng và query riêng. Public DTO là allowlist. Origin giảng viên và lớp tách cookie ngay trên cùng laptop. | TS-08, TS-10 với chuỗi đánh dấu riêng trong Notes và thân S5. |
| 8. Quiz có thể tính trùng? | UQ (sid,runId,participantId), receipt và transaction khóa cùng thứ tự. Hash của payload gồm cả loại lệnh. Một danh tính mới trên thiết bị khác nằm ngoài bảo đảm này. | TS-12, TS-13, TS-19. |
| 9. Mất kết nối, gói cuối hoặc đổi slide lúc Review? | View revision riêng, snapshot nhất quán, heartbeat và con trỏ xem lại theo tab. Khi G1 Review S2 và Presenter chọn S4, G1 giữ S2, G2/Projector thấy S4. | TS-09, TS-16, TS-17 kể cả crash sau commit/trước emit. |
| 10. Các màn hình cùng mô hình? | Cùng schemaVersion, thứ tự phần tử, ba layout và renderer. View tạo DTO tối thiểu, Notes/overlay ngoài nội dung slide. | TS-01, TS-08, TS-22 trên cùng fixture. |
| 11. AI được kiểm trước lưu? | §5 tách metadata operation khỏi nội dung ứng viên. Validate schema, nguồn, phiên bản và ngữ nghĩa cấu trúc trước khi ghi nháp. Giảng viên chịu trách nhiệm xác nhận kiến thức. | TS-03, TS-06, TS-07. |
| 12. Import tương thích engine? | §6 ánh xạ title/paragraph/bullet vào v1. Báo suy giảm theo trang, sửa sau nhập rồi dùng AI trên chữ vừa sửa. | TS-04, TS-05, TS-06. |
| 13. Stack có quá phức tạp? | Một backend, một DB, một host demo và frontend tĩnh. Hai origin phục vụ tách quyền. Parser cô lập cục bộ, không có message broker hay điều phối microservice. | Mốc 3 đo kết nối qua proxy, mốc 7 đo parser. Chỉ nâng hạ tầng sau đo tải. |
| 14. Có thành phần nên dùng lại? | python-pptx giải quyết đọc text shape, Socket.IO đảm nhận transport, React phục vụ renderer. Hai kho Huashu có bằng chứng xuất HTML/PPTX nhưng chưa đáp ứng FR-13 hoặc nghiệp vụ phiên. | §7 có permalink và giới hạn kiểm chứng. TS-04/05 kiểm thư viện ở môi trường nhóm. |
| 15. Chứng minh được demo? | SRS §7 xếp kịch bản 1 laptop, 1 Projector, 2 điện thoại, hai đường AI thật, import, thu phản hồi riêng/công bố. Có mô tả vòng dừng giảng và hỏi lại. | Mốc 9/10 phải thu kết quả trên ứng dụng, AI thật và thiết bị thật. |

### 11.2 Nhận xét của reviewer và xử lý

Đánh giá theo vai trò reviewer trên tài liệu và hợp đồng. “Đã sửa” chỉ xác nhận nội dung thiết kế đã điều chỉnh, có nơi thực thi và tiêu chí để kiểm chứng về sau.

| Mức | Vấn đề và tác động | Xử lý và bằng chứng |
|---|---|---|
| Critical · đã sửa | Cách gọi “đáp án” trong mô tả endpoint lấy biên nhận có thể khiến người lập trình đưa đáp án đúng vào DTO Guest lúc quiz Open. | Ví dụ `quiz.opened` ở §3.3 chỉ có stem và lựa chọn. §3.2 quy định điều kiện trả đáp án và giải thích cho Guest đã nộp qua endpoint cá nhân. TS-10/11 kiểm payload. |
| Major · đã sửa | Hai cửa sổ cùng laptop có thể chia sẻ credential giảng viên nếu chỉ tách giao diện bằng URL. | §9 dùng hai origin, cookie giảng viên host-only và grant riêng cho cửa sổ chiếu. AC-10 đã bổ sung kiểm trong cùng browser đăng nhập. |
| Major · đã sửa | Gửi lại lệnh tạo phiên khi mất ACK chưa có khóa trước lúc sid tồn tại. Chỉ giữ hash mã mời cũng khiến việc dựng lại QR sau restart thiếu dữ liệu. | §4 thêm UQ (creatorId,startRequestId), hash đầu vào và joinCode riêng của phiên để tái tạo URL hợp lệ. AC-08/16 kiểm gửi lặp và phục hồi. |
| Major · đã sửa | Kiểm quyền media chỉ bằng assetId hoặc chỉ bằng đường dẫn không chứng minh tệp thuộc slide đã công bố. | §4 thêm quan hệ SlideAssets. §9.1 kiểm cả phiên, slide và asset. AC-10 có một media đã công bố và một media tương lai để kiểm hai nhánh. |
| Minor · đã sửa | P1 từng có thể được đọc vừa là ưu tiên vừa là trang PDF, gây nhầm chức năng danh sách/sắp xếp với cam kết. | SRS §3 dùng P0/ĐX cho ưu tiên và P1–P3 cho xuất xứ trang. |
| Minor · còn mở | Chưa có mẫu PPTX thật và cấu hình mạng lớp. Độ đúng thứ tự text box và p95 còn cần bằng chứng thực tế. | MỞ-02/04, thu mẫu tại mốc 1, đo TS-04/19/20. |
| Suggestion · còn mở | Khả năng dùng lại exporter khi phát sinh yêu cầu xuất PPTX chưa được đo. Chưa ảnh hưởng MVP. | Chỉ làm thử trên fixture và kiểm điều kiện phân phối khi có yêu cầu export. |

### 11.3 Điểm của từng tài liệu

Thang 10. Điểm tổng bằng tổng từng điểm nhân với trọng số. Với SRS, tiêu chí kiến trúc/tận dụng mã nguồn mở chấm mức độ đặt đúng ranh giới và tạo căn cứ lựa chọn. Với tài liệu 02, hai tiêu chí này chấm quyết định, bằng chứng mã nguồn và hệ quả triển khai.

| Tiêu chí | Trọng số | 01 · SRS | 02 · Kiến trúc | Lý do cho điểm |
|---|---:|---:|---:|---|
| Độ đầy đủ yêu cầu | 20% | 9,0 | 8,5 | Đủ ba trang nguồn, 13 FR và bốn bằng chứng demo. Tập tệp thực, số người dùng và môi trường thực hành còn mở. |
| Tính chính xác nghiệp vụ | 20% | 8,5 | 9,0 | Vòng đời, xem lại và ngoại lệ có kết quả xác định. Danh tính ẩn danh và chính sách sửa/nộp cần người phụ trách chốt. |
| Tính hợp lý kiến trúc | 20% | 8,5 | 9,0 | Có truy vết từ nghiệp vụ tới DTO, giao dịch và phân quyền. Hai origin và parser cô lập cần được kiểm khi triển khai. |
| Khả năng triển khai thực tế | 15% | 8,0 | 8,0 | Có đường triển khai, thứ tự phụ thuộc và hạn mức. Chưa có số đo hạ tầng lớp, quota AI hoặc fixture của giảng viên. |
| Khả năng kiểm thử | 10% | 9,0 | 8,5 | Có kết quả mong đợi cụ thể khi mất ACK, dùng hai tab, nhảy slide, kiểm quyền và đếm bài. Các mục tiêu p95 và khả năng tương thích chưa có số đo. |
| Tận dụng mã nguồn mở | 10% | 8,0 | 9,0 | SRS cho phép nhiều cách thỏa cùng hợp đồng. Kiến trúc đã đọc hai kho tại commit cố định và chọn thư viện phù hợp, đánh giá Huashu mới ở mức tĩnh. |
| Nhất quán tài liệu | 5% | 9,0 | 9,0 | Đã đọc chéo BR, FK, hợp đồng sự kiện và AC. Cần duy trì các liên kết khi đóng năm câu hỏi mở. |
| **Tổng có trọng số** | **100%** | **8,55/10** | **8,70/10** | Điểm tài liệu tại ngày đánh giá. |

**Kiểm tra hiện vật Markdown.** Đã đối chiếu đủ 13 FR, 13 BR, 10 use case, 13 NFR, 18 tiêu chí AC và 22 kịch bản TS. Kiểm tra cấu trúc bảng, đích liên kết nội bộ, cú pháp của ba ví dụ JSON và phép tính điểm có trọng số. Bảy khối Mermaid minh họa bảy góc nhìn ở §9–10.

**Kết luận · CONDITIONALLY READY.** Có đủ cơ sở cho thiết kế chi tiết và lập kế hoạch implementation. Trước khi cố định phạm vi kiểm thử và môi trường demo, nhóm cần chốt định danh/chính sách quiz, quy mô lớp, điều kiện sử dụng AI, tệp PPTX điển hình và thời hạn lưu dữ liệu theo [SRS §8](./01-SRS.md#mvp). Chứng cứ hiện có là đặc tả, thiết kế và kiểm tra tĩnh mã nguồn tham khảo. Bằng chứng ứng dụng chạy đạt tiêu chí sẽ được thu ở các mốc 3–10.

## Đối chiếu triển khai sau Cycles 1–7

Stack thực tế vẫn là Nest/Express + Next export, PostgreSQL SQL trực tiếp, Socket.IO và renderer chia sẻ. Dữ liệu cũ 001–010 giữ nguyên checksum; 011 thêm 17 index B-tree trong transaction và có thể giữ lock trên bảng lúc build; 012 thêm bảng cảnh báo có FK ghép DEFERRABLE INITIALLY DEFERRED. Khi đổi thứ tự/ghi lại slide cùng ID, cảnh báo còn hiệu lực. Khi xóa, service dọn cảnh báo trước commit. Nguồn schema là các tệp migration SQL trong `db/migrations/`. 42 bảng tính cả ledger, 234 cột theo thiết kế dữ liệu.

API gom head theo lô nhưng vẫn giữ version theo vai trò, kiểm quyền trên socket và ghi receipt trước thông báo. Không đưa cleanup định kỳ mới vào release khi write path chưa suy ra quyền từ lease. Join ưu tiên mã chính xác và từ chối khớp gập chữ nhập nhằng. Nguồn AI lấy qua projection/kiểm phiên bản, kết quả preview rồi duyệt. Canvas mới vẫn dùng schema v3 với tính năng mới, và Quiz mở số lựa chọn. Compat nâng cấp từ dữ liệu cũ và khả năng quay lại binary cũ là hai phép kiểm riêng. Khi đã ghi dữ liệu theo định dạng mới, dùng bản tương thích hoặc kế hoạch phục hồi dữ liệu được duyệt.
