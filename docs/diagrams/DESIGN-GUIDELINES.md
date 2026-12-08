# Quy chuẩn sơ đồ kỹ thuật

Áp dụng cho bộ sơ đồ của **Nền tảng trình chiếu giảng dạy tương tác có AI hỗ trợ**. Mỗi mã D có một bản nguồn draw.io. Mỗi trang có một SVG riêng để chọn đúng hình khi viết báo cáo. Căn cứ nghiệp vụ là [SRS](../01-SRS.md) và căn cứ thiết kế là [Architecture](../02-Technical-Architecture-and-Reuse-Assessment.md).

**Mục lục** · [Danh mục](#danh-muc) · [Rà soát Mermaid](#mermaid) · [Bố cục, chữ và màu](#trinh-bay) · [Quy tắc biểu diễn](#ky-phap) · [Tạo, sửa và xuất](#bao-tri) · [Kiểm tra trước bàn giao](#kiem-tra).

<a id="danh-muc"></a>

## 1. Danh mục dùng trong báo cáo

| Mã | Câu hỏi mà hình trả lời | Nguồn chỉnh sửa | SVG đưa vào báo cáo |
|---|---|---|---|
| D01 | Giao diện, backend, kho dữ liệu, AI và bộ nhập PPTX giao tiếp ở đâu? | [D01.drawio](source/D01-system-architecture.drawio) | [Kiến trúc tổng thể](exports/D01-system-architecture.svg) |
| D02 | Ai tham gia từng use case trong số 10 use case của SRS? | [D02.drawio](source/D02-use-cases.drawio) | [Tác nhân và ca sử dụng](exports/D02-use-cases.svg) |
| D03 | Ba đường soạn bài gặp nhau ở đâu, tệp lỗi và bản nháp AI đi đâu? | [D03.drawio](source/D03-slide-authoring.drawio) | [Soạn bài và chuẩn bị trình chiếu](exports/D03-slide-authoring.svg) |
| D04 | Vì sao khi lớp đến S4, một điện thoại vẫn đọc được S2? | [D04.drawio](source/D04-slide-synchronization.drawio) | [Đồng bộ slide](exports/D04-slide-synchronization.svg) |
| D05 | Trạng thái nào thuộc định nghĩa quiz, trạng thái nào thuộc một lượt trong phiên? | [D05.drawio](source/D05-quiz-states.drawio) | [Hai máy trạng thái](exports/D05-quiz-states.svg) |
| D06 | Controller và gateway phụ thuộc các cổng nghiệp vụ, DTO và adapter nào? | [D06.drawio](source/D06-components.drawio) | [Thành phần backend](exports/D06-components.svg) |
| D07 | Những khóa và quan hệ nào giữ dữ liệu đúng phiên, đúng lượt, đúng câu? | [D07.drawio · 5 trang](source/D07-data-model.drawio) | [A · Tổng quan](exports/D07A-data-overview.svg) · [B · Soạn bài, tài nguyên](exports/D07B-authoring.svg) · [C · Định nghĩa quiz](exports/D07C-quiz-definition.svg) · [D · Phiên và tương tác](exports/D07D-session.svg) · [E · Bài nộp](exports/D07E-submission.svg) |
| D08 | Trình duyệt, màn chiếu, proxy, tiến trình và DB nằm trên thiết bị nào? | [D08.drawio](source/D08-deployment.drawio) | [Triển khai](exports/D08-deployment.svg) |
| D09 | Nếu lệnh nộp và lệnh đóng đến gần nhau, máy chủ trả gì và đếm mấy bài? | [D09.drawio · 2 trang](source/D09-quiz-submission.drawio) | [A · Nộp trước, mất ACK](exports/D09A-submit-before-close.svg) · [B · Đóng trước, gửi lại](exports/D09B-close-before-submit.svg) |

<a id="mermaid"></a>

## 2. Kết quả đối chiếu bảy sơ đồ Mermaid ban đầu

| Sơ đồ và vị trí trong Architecture | Nội dung đã đúng | Điểm được làm rõ trong draw.io |
|---|---|---|
| Deployment · §9.2 | Nginx phục vụ static và chuyển HTTP/socket tới NestJS. PostgreSQL, parser và AI có vai trò riêng. | D01 thể hiện kiến trúc logic. D08 đặt hai cửa sổ trên laptop, màn chiếu ở đầu ra màn hình mở rộng, hai origin trên Nginx và các tiến trình trong host. |
| Use case · §10.1 | Phân biệt giảng viên, sinh viên và AI API. Projector là giao diện. | D02 dùng 10 ellipse riêng, ba tác nhân ngoài biên và 14 liên kết tham gia. UC-09 và UC-10 liên quan cả hai vai trò người dùng. UC-02/04 còn có AI API. |
| Activity · §10.1 | Sửa bài, duyệt nội dung AI và cố định phiên bản nằm đúng thứ tự. | D03 tách đầu vào ý tưởng, văn bản, PPTX. Có đường dùng văn bản trực tiếp, đường tùy chọn AI, điều kiện hợp lệ và điểm kết thúc của nhánh lỗi. |
| Sequence chuyển slide · §10.2 | Commit trước thông báo và Guest Review giữ slide cũ. | D04 thêm lifeline gateway, phân biệt sự kiện đổi con trỏ với yêu cầu đọc SlidePublic qua backend. Thao tác Về bài giảng kết thúc Review. |
| State machine quiz · §10.3 | Các trạng thái và điều kiện công bố phù hợp BR-06/08. | D05 có hai máy trạng thái độc lập. Việc tạo QuizRun từ bản Approved được mô tả bằng quy tắc khởi tạo, tránh đọc nhầm thành chuyển trạng thái của QuizDefinition. |
| Component · §10.4 | Đúng tên các module lõi, adapter và hai đầu vào HTTP/socket. | D06 dùng thành phần UML, hai cổng của dịch vụ và đường phụ thuộc nét đứt. Chiều mũi tên thể hiện bên sử dụng phụ thuộc bên cung cấp. |
| ERD · §10.4 | Nhận diện đúng trục bài giảng → phiên → lượt → bài nộp và quan hệ tới lựa chọn. | D07 bổ sung PK/FK, UQ theo phạm vi, nguồn câu hỏi, tài nguyên, quyền và biên nhận. Các trang B–E làm rõ chi tiết mà trang tổng quan lược bớt. |

D09 bổ sung hai thứ tự chốt giao dịch của BR-07. Khi giảng viên đóng quiz sau khi bài đã commit, phát lại cùng khóa và nội dung trả biên nhận cũ. Khi giao dịch đóng thắng và Guest chưa có bài, kết quả là `QUIZ_CLOSED`. Đây là hai nhánh cần đối chiếu trong AC-12.

<a id="trinh-bay"></a>

## 3. Bố cục, màu và chữ

| Vai trò trực quan | Màu nét hoặc chữ | Màu nền |
|---|---|---|
| Giao diện, tác nhân nghiệp vụ | `#3268A4` | `#EAF2FC` |
| Backend, dịch vụ, trạng thái phiên | `#227085` | `#EAF5F7` |
| AI hoặc định nghĩa nội dung AI | `#76549C` | `#F2EDF8` |
| Dữ liệu, thực thể ERD, trạng thái đã công bố | `#317453` | `#E9F4ED` |
| Hạ tầng, tiến trình phụ, ghi chú | `#657689` | `#F1F4F7` |
| Lỗi hay thông điệp mất | `#A65623` | `#FFF1E6` |
| Tiêu đề và văn bản chính | `#18344F` | `#FFFFFF` |

- Dùng **Arial** để giữ đủ dấu tiếng Việt. Tiêu đề 24 px đậm, nhãn thành phần 14–15 px, mô tả 13–14 px, tên thông điệp và trường khóa từ 12 px. Màu luôn đi kèm tên, ký hiệu hoặc kiểu nét để đọc được khi in xám.
- Khung thiết kế 800 × 566 đơn vị, gần tỉ lệ A4 ngang. Chừa lề khoảng 20 đơn vị. Tiêu đề trên, căn cứ truy vết dưới. Chia trang khi cần thêm dòng khóa hoặc nhánh giao dịch.
- Để hình ở khổ A4 ngang với chiều rộng khoảng 25–26 cm. Nếu báo cáo dọc làm chữ trong ERD nhỏ, dùng một trang ngang cho hình chi tiết. Chèn SVG trực tiếp và khóa tỉ lệ ảnh.
- Canh theo hàng/cột, ưu tiên đường ngắn. Dùng đường gấp khúc theo hành lang trống khi bị chắn. Nhãn thông điệp đặt trên đường. Nhãn điều kiện đặt cạnh nhánh. Các đường có thể xuyên qua biên hệ thống hoặc lifeline khi ký pháp đòi hỏi.

<a id="ky-phap"></a>

## 4. Ký pháp và quy tắc đọc

| Loại | Quy ước của dự án |
|---|---|
| Kiến trúc logic | Box mô tả giao diện, dịch vụ hay tác nhân ngoài. Biên nhóm dùng để đánh dấu origin và backend. Nhãn HTTPS, WSS, SQL, IPC cho biết cách giao tiếp. D01 chọn các luồng điển hình, D08 mô tả đường đi qua proxy. |
| UML use case | Người dùng dùng ký hiệu actor, hệ thống ngoài có thể dùng classifier «actor». Một ellipse cho một mục tiêu UC, nằm trong system boundary. Association là đường liền, không hướng. Chỉ dùng «include» khi hành vi được tái sử dụng bắt buộc hoặc «extend» khi có điểm mở rộng xác định. Mười UC hiện tại không cần thêm hai quan hệ này. |
| UML activity | Hành động là hình bo góc, điểm đầu tô đặc, điểm cuối có hai vòng. Diamond tách nhánh có guard trong ngoặc vuông, diamond nhập nhánh gom các lựa chọn. Giữ đường nhập thủ công và nhập PPTX hợp lệ kể cả khi không gọi AI. |
| UML sequence | Một lifeline cho một participant. Thời gian đọc từ trên xuống. Lời gọi là nét liền, phản hồi/ACK nét đứt, thông báo bất đồng bộ có đầu mở. D09A kết thúc ACK bị mất ở chấm đặc trước lifeline của Guest. Trong khung `alt`, mỗi ngăn có một guard và một kết quả. |
| UML state machine | Mỗi vùng thuộc đúng một loại đối tượng. Action/guard ghi cạnh chuyển tiếp. Việc tạo một DB record khác không phải chuyển trạng thái của record ban đầu. Chỉ Presenter mở/đóng/công bố. Kết thúc phiên cũng đóng lượt đang Open. Closed có thể được giữ đến cuối buổi. |
| UML component | Thành phần ghi «component». Ô vuông trên biên biểu diễn port, dependency là nét đứt có đầu mở. ICommand/IView là tên logic cho nhóm lệnh và truy vấn dùng chung trong tài liệu, không đòi hỏi thêm service. |
| ERD | Dùng Crow’s Foot. Hai vạch song song là đúng một, vòng tròn + chân quạ là 0..n, một vạch + chân quạ là 1..n. Đọc ký hiệu ngay sát mỗi đầu nối. Ghi PK/FK/UQ, giữ thứ tự thành phần khóa ghép theo Architecture §4. Một thực thể lặp trên các trang vẫn là cùng một bảng. |
| UML deployment | Phân biệt «device», node, môi trường hoặc tiến trình, artifact và dịch vụ bên ngoài. Nét liền nối các đầu liên lạc, ghi giao thức. Next.js static build là artifact do Nginx phục vụ. Cửa sổ Projector gọi hệ thống ở origin lớp, máy chiếu vật lý nhận hình từ laptop. |

Đặc tả UML và hướng dẫn Crow’s Foot là tài liệu tham chiếu khi thay đổi ký pháp. [OMG UML 2.5.1](https://www.omg.org/spec/UML/2.5.1) · [Entity relationship tables trong draw.io](https://www.drawio.com/docs/diagram-types/entity-relationship-tables/).

<a id="bao-tri"></a>

## 5. Tạo, sửa, xuất và đồng bộ tài liệu

1. **Đặt mã và tên.** Giữ mã D01–D09 và tên nguồn dạng `Dnn-ten-tieng-anh.drawio` trong `source/`. Bản trình bày đặt trong `exports/`. Với nhiều trang, dùng hậu tố A, B… ngay sau mã D cho mỗi SVG, ví dụ `D07E-submission.svg`. Gắn mã FR/BR/UC/AC hoặc mục Architecture ở chân hình.
2. **Chọn trang và nguồn.** Lấy tên actor, module, trường khóa và guard từ hai tài liệu đã duyệt. Khi thêm một hình, nêu câu hỏi nó trả lời và kiểm tra xem một góc nhìn hiện có đã đủ chưa.
3. **Dựng và sửa trong draw.io.** Dùng shape, nhãn, connector và vùng nhóm thật. Nối hai đầu connector vào đối tượng. Với ERD, mỗi dòng khóa là một đối tượng chữ con của thực thể. Mở đúng tab trong tệp nhiều trang. Khi kéo một thực thể, kiểm lại đầu nối và các điểm gấp.
4. **Xuất từng trang.** Chọn trang đích, dùng **File → Export as → SVG**, nền trắng, giữ lề và tỉ lệ. Chọn xuất nhãn thành văn bản SVG khi có tùy chọn **Convert Labels to SVG**. Khi exporter tạo `foreignObject`, chuyển các dòng nhãn thành SVG `text` theo đúng vị trí, cỡ chữ và kiểu đậm. Đối chiếu bản xuất với preview trước khi thay hình trong báo cáo. [Xuất SVG](https://www.drawio.com/docs/manual/export/export-to-svg/) · [Tương thích nhãn SVG](https://www.drawio.com/docs/manual/export/svg-export-text-problems/).
5. **Khi code thay đổi.** Tìm FR, UC và BR bị ảnh hưởng trong ma trận SRS. Đối chiếu hành vi mới với API/event, constraint và acceptance criteria. Sửa nguồn draw.io, xuất lại đúng các trang bị ảnh hưởng, cập nhật liên kết và kiểm tra cả chiều ngược từ hình về tài liệu. Nếu code khác một quyết định đã duyệt, ghi nhận sai khác để chủ dự án quyết định trước khi thay hợp đồng nghiệp vụ.

<a id="kiem-tra"></a>

## 6. Kiểm tra trước khi đưa vào báo cáo

| Mặt kiểm tra | Cách xác nhận |
|---|---|
| Nghiệp vụ và truy vết | Đọc theo một ví dụ cụ thể. Với D04, Guest A giữ S2 cho tới Về bài giảng. Với D05, đóng quiz giữ thống kê riêng cho tới lệnh công bố. Với D09, thử cả hai thứ tự commit và phát lại biên nhận. |
| Ký pháp và quan hệ | So đúng actor–UC, loại đầu mũi tên, thứ tự thông điệp, đầu khóa/crow’s foot và thực thể cha/con. Với D07E, lần theo cả đường participant và đường run tới submission. |
| Khả năng chỉnh sửa | Mở nguồn trong draw.io, chọn một shape và connector riêng. Sửa nhãn trong bản thử, kiểm tra thay đổi và hoàn tác. Kiểm từng trang của tệp nhiều trang. |
| Bố cục | Mở preview từng trang. Đọc tiêu đề, guard và PK/FK ở cỡ đưa vào báo cáo. Kiểm chữ không tràn, connector không xuyên box ngoài ý muốn, đầu nối không bị cắt và màu vẫn phân biệt được bằng ký hiệu. |
| SVG và tiếng Việt | Mở SVG bằng trình render khác và kiểm các chữ “giảng viên”, “công bố”, “đã duyệt”, các khóa và từ có dấu trên trang tương ứng. Kiểm `viewBox`, nhãn vector và giới hạn hình. Mỗi SVG của nguồn nhiều trang phải chứa mã đúng trang. |

**Cách ghi trạng thái.** PASS khi đã kiểm nội dung, nguồn chỉnh sửa, ký pháp và bản SVG. PARTIAL khi đã tạo nhưng còn một vấn đề xác định. NOT VERIFIED khi thiếu bằng chứng cho bước kiểm. FAILED khi nội dung hoặc hiện vật không đạt điều kiện sử dụng.

### 6.1 Task 02 · Kết quả kiểm tra bộ hình ngày 23/11/2026

Trên **cả 14 trang**, đã mở nguồn trong draw.io, sửa thử một nhãn và một connector độc lập, đọc lại thay đổi rồi nạp lại nguồn đã lưu. Đã đối chiếu đủ **347 nhãn** trong nguồn với văn bản của SVG, kiểm tra hai đầu của **151 connector** và kiểm đủ **22 thực thể** trong Architecture §4. Các SVG dùng chữ vector, giữ dấu tiếng Việt và có thể tìm kiếm văn bản.

Đã xem từng hình trong draw.io và bản xuất bằng bộ dựng SVG độc lập. Kiểm tra hộp chữ không phát hiện nhãn tràn, chồng lên nhãn khác hoặc vượt khung hình. Bản in thử bằng trình duyệt có **14 trang A4 ngang**, mỗi trang đúng mã và trích được chữ tiếng Việt. Kết quả áp dụng cho bộ hình độc lập. Việc thu nhỏ để ghép nhiều hình trong mẫu báo cáo cụ thể có thể thay đổi cỡ chữ thực tế.

| Sơ đồ | Trạng thái | Nội dung đã đối chiếu trực tiếp |
|---|---|---|
| D01 | PASS | Đủ bốn giao diện, một backend, PostgreSQL, Gemini và parser. Phân biệt origin và đường đọc/cập nhật. |
| D02 | PASS | 10 use case và 14 association. Vai trò của Presenter, Guest và AI đúng bảng use case SRS. |
| D03 | PASS | Ba đường đầu vào, nhánh tệp lỗi, dữ liệu AI sai, duyệt hoặc bỏ nháp trước khi niêm phong. |
| D04 | PASS | Sau commit, máy chiếu và Guest B lấy S4. Guest A giữ S2 cho tới thao tác Về bài giảng. |
| D05 | PASS | Hai máy trạng thái, các guard mở/đóng/công bố và việc sửa nguồn làm mất duyệt. |
| D06 | PASS | Kiểm chiều dependency, cổng của backend, DTO theo vai trò và adapter AI/import. |
| D07 | PASS · 5 trang | PK/FK/UQ, bội số của tập công bố, nguồn quiz và bài nộp. Mỗi trang đã kiểm độc lập. |
| D08 | PASS | Hai cửa sổ laptop, màn hình mở rộng, origin, proxy, static build, backend thường trực và parser cô lập. |
| D09 | PASS · 2 trang | So hai thứ tự commit, ACK bị mất, trả biên nhận cũ, xung đột khóa và từ chối bài mới sau khi đóng. |

<a id="kiem-tra-task-04"></a>

### 6.2 Task 04 · Khắc phục sau kiểm toán độc lập ngày 23/11/2026

Theo bản giao việc Task 04, Astra Ultra ghi nhận 8,1/10 ở Task 03, với 0 Critical, 3 Major và 5 Minor. Tại lần kiểm toán đó, thao tác chỉnh sửa trực tiếp trong GUI còn ở trạng thái NOT VERIFIED. Kết quả dưới đây được thu trên các tệp sau khắc phục. Mục 6.1 lưu kết quả của Task 02.

| Phát hiện | Kết quả sau sửa | Bằng chứng đối chiếu |
|---|---|---|
| F-01 | FIXED | Architecture §4 liệt kê khóa đích cho mọi FK ghép. D07E thể hiện UQ của bài nộp, ba UQ của QuizRuns và chỉ mục unique cho lượt Open. D07D ghi hai FK overlay theo sid và CHECK tối đa một đích. Đường DeckRevisions–Quizzes đã có trên D07C, nay nhãn ghi rõ cột rid. |
| F-02 | FIXED | Architecture §3.3–3.4, D04 và AC-17 mô tả hai tab Presenter cùng thấy v9 sau commit. Reaction của Guest tăng presenterRev lên 22, v9 được giữ cho tới lệnh điều khiển kế tiếp. |
| F-03 | FIXED | BR-06/11, AC-06/07, D05 và D07C cho phép Draft rỗng. Duyệt, tạo lượt và mở lượt đều kiểm ≥ 1 câu và mọi câu hợp lệ. Kết quả AI có mảng rỗng bị từ chối trước khi lưu nội dung. |
| F-04 | FIXED | D09B tách bốn guard theo receipt, bài đã nộp và lượt Closed. Bảng quyết định ở Architecture §4 bao gồm khóa đã dùng cho loại lệnh khác, lượt chưa mở và payload sai. |
| F-05 | FIXED | AC-18 đóng Q1 trước khi mở Q2. SRS §7 cung cấp trạng thái đầu độc lập. Architecture §10.5 đặt tích hợp đầy đủ TS-10/16/17 ở mốc 5 khi quiz và reaction đã có. |
| F-06 | FIXED | Chân D03 ghi UC-01/02/03 và tiền điều kiện UC-05. UC-04 dẫn đến D05 và D07C ở SRS §9.1. |
| F-07 | FIXED | Trên D07D, đường từ SessionParticipants tới cạnh trên của StudentQuestions giữ bội số 1 → 0..n. Cả hai dấu nằm trong vùng thực thể, cách đường chân trang. Đã đọc lại trên bản in A4 ngang. |
| F-08 | FIXED | Đã mở lại ba tệp gốc. SRS §1.1 ghi đường dẫn và SHA-256 của bản giao Task 01, PDF ba trang và bản phân tích PT. SRS §3 giải nghĩa XN-A/B/C/D theo đúng đề mục của nguồn. |

**Chỉnh sửa trực tiếp trong GUI · PASS 14/14.** Trình duyệt kiểm thử chạy trình soạn draw.io trên localhost. Với mỗi trang, nạp bản sao riêng, chọn đúng tab và riêng hình chữ nhật chứa mã trang, sửa nhãn bằng F2, rồi chọn một connector và dùng lệnh **Add Waypoint**. Bản lưu qua Ctrl+S chứa đúng một nhãn đổi và thêm đúng một điểm hình học trên connector đã chọn. Undo lần đầu phục hồi đường nối. Undo lần hai phục hồi nhãn. Sau Ctrl+S, nạp lại tệp vừa lưu vào một phiên trình soạn mới và đọc lại trang. So sánh XML của toàn bộ tệp xác nhận ID, nhãn, style, toạ độ, nguồn/đích, nhóm và trật tự các ô cùng cha đều khớp. Trình soạn có thể bỏ thuộc tính tọa độ bằng 0 khi tuần tự hóa.

| Trang đã mở | D01 | D02 | D03 | D04 | D05 | D06 | D07A | D07B | D07C | D07D | D07E | D08 | D09A | D09B |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ID connector đã chỉnh trong bản sao | 21 | 24 | 30 | 29 | 14 | 20 | 35 | 45 | 35 | 46 | 40 | 20 | 20 | 31 |

**Kết quả đối chiếu bản cuối.** Chín tệp draw.io chứa 14 trang. Đã khớp đủ 362 nhãn với chữ vector trong 14 SVG, xác nhận hai đầu của 156 connector và đối chiếu 22 thực thể lưu trữ. Bộ hình in thành 14 trang A4 ngang, mỗi trang đúng mã, có văn bản tiếng Việt trích được. Đã kiểm giới hạn và giao nhau giữa các hộp chữ, đồng thời xem bản raster để đọc guard, chân quạ và nhãn phiên bản ở kích thước báo cáo.

**Phạm vi và mức sẵn sàng.** Dùng `git diff --no-index` giữa bản trước và sau cùng SHA-256 của workspace vì thư mục dự án chưa có kho Git. Thay đổi tập trung ở 3 tài liệu, 5 nguồn draw.io và 7 SVG. Hồ sơ đạt **READY** để bắt đầu triển khai theo các giả định ở SRS §8. Năm vấn đề MỞ-01–MỞ-05 có người quyết định và mốc cần chốt. Kết quả chạy trên ứng dụng, cơ sở dữ liệu và thiết bị thật thuộc lộ trình Architecture §10.5.
