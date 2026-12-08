# 01 · Đặc tả yêu cầu phần mềm

**Nền tảng trình chiếu giảng dạy tương tác có AI hỗ trợ**  
Phiên bản 1.0 · 23/11/2026 · Đặc tả để lập kế hoạch SDD và nghiệm thu đồ án cuối kỳ.

**Mục tiêu nghiệm thu.** Khi giảng viên dừng ở slide 4 để giải thích một câu nhiều người trả lời sai, máy chiếu phải giữ đúng nội dung giảng viên chọn. Một sinh viên có thể tiếp tục đọc slide 2, một sinh viên khác theo slide trực tiếp. Cả hai đều có thể tương tác. Chỉ giảng viên được xem ghi chú, đáp án nội bộ và quyết định lúc chiếu kết quả.

**Mục lục**  
[1. Căn cứ và phạm vi](#pham-vi) · [2. Tác nhân và quyền](#tac-nhan) · [3. Yêu cầu chức năng](#chuc-nang) · [4. Quy tắc nghiệp vụ](#quy-tac) · [5. Use cases](#use-case) · [6. Yêu cầu chất lượng](#chat-luong) · [7. Nghiệm thu và kiểm thử](#nghiem-thu) · [8. MVP và câu hỏi mở](#mvp) · [9. Ma trận truy vết](#truy-vet). Tài liệu đi kèm là [kiến trúc và đánh giá tái sử dụng](./02-Technical-Architecture-and-Reuse-Assessment.md).

<a id="pham-vi"></a>

## 1. Căn cứ và phạm vi

### 1.1 Nguồn và giá trị của từng quyết định

| Ký hiệu | Căn cứ | Cách dùng |
|---|---|---|
| XN | Yêu cầu người dùng xác nhận trong văn bản giao việc, đặc biệt §1.3, §2 và §3.4 | Ưu tiên cao nhất. Bao gồm QR theo phiên, chế độ xem lại độc lập, quiz có nguồn và phê duyệt, Q&A riêng tư, ba màn hình đồng bộ. |
| P1 | PDF *Đồ án cuối kỳ — Nền tảng trình chiếu giảng dạy tương tác có AI hỗ trợ*, trang 1 | Mục tiêu sư phạm, ba đường soạn slide, AI trong sản phẩm, tạo và duyệt quiz. |
| P2 | Cùng PDF, trang 2 | Bộ điều khiển laptop, màn chiếu, điện thoại, vào muộn và ví dụ TicketBox. Số slide, ghế A5 và số người trong ví dụ là dữ liệu minh họa. |
| P3 | Cùng PDF, trang 3 | Ba bổ sung về quiz, nguồn AI và Q&A đã được XN xác nhận. Có bốn tiêu chí demo, gợi ý ba mẫu và hai quyết định cần giải thích trong báo cáo. |
| PT | Bản phân tích ban đầu *Pasted text(5).txt*, phần 1, nhóm F01–F12, và phần 2–5 | Định danh chức năng và đề xuất triển khai. Danh sách bài giảng, sắp xếp slide, Liquid Glass, công cụ SDD và công nghệ là đề xuất tại nguồn. |
| GT / ĐX / MỞ | Giả định kỹ thuật / đề xuất cải tiến / vấn đề cần xác nhận | GT cho phép thiết kế và viết test với mặc định cụ thể. ĐX có thể hoãn. MỞ có chủ thể quyết định và thời điểm cần chốt ở §8. |

Các hành vi xuất phát từ P1–P3 hoặc XN được ghi rõ ở từng FR. Khi nguồn dùng ngôn ngữ gợi ý, chỉ phần được XN xác nhận trở thành yêu cầu bắt buộc. Quyết định thiết kế có thể thay thế nếu vẫn thỏa tiêu chí nghiệm thu gốc.

**Đối chiếu tệp gốc ngày 23/11/2026.** Ba tệp dưới đây nằm ngoài thư mục dự án. SHA-256 nhận diện đúng bản đã đọc.

| Ký hiệu | Tệp đã mở và SHA-256 | Vị trí đối chiếu nội dung |
|---|---|---|
| XN | Văn bản xác nhận yêu cầu đề bài · `B41BB7C5296C0BE425EB72FB7A56E78D99AAF75931F126F2B5364575DFAFAEDE` | Văn bản giao Task 01. §1.3 A là soạn bài, nhập PPTX và quiz có nguồn. B là Presenter và QR theo phiên. C là Projector và công bố kết quả. D là Guest, xem lại và trở về trực tiếp. §3.4 chi tiết hóa quy tắc vận hành. |
| P1–P3 | `Do_an_cuoi_ky_Trinh_chieu_tuong_tac_AI.pdf` · `C9DA1C3D35B0BA25B6367FA1FCED9C1086207F43DA84094EC74070741831A9D8` | Ba trang lần lượt mô tả soạn bài, ba giao diện trong buổi học và các bổ sung/tiêu chí demo. |
| PT | Bản phân tích đề mục F01–F12 · `7641F5AD6DA2268F748FBE4F1787EFD93214D6A527C51B71E3A668B179F5A362` | §1.2 có 12 đề mục F01–F12. F01 ghi rõ danh sách bài và sắp xếp slide là đề xuất. Phần 2–5 ghi định hướng, quy trình và cấu trúc báo cáo. |

### 1.2 Bài toán, người dùng và ranh giới

Giảng viên cần biết lớp đang vướng ở đâu ngay trong buổi học. Hệ thống nối việc soạn bài trước giờ học với việc chuyển slide, thu câu trả lời, câu hỏi và biểu cảm. Giảng viên có thể giữ nguyên slide, giải thích rồi hỏi một câu đã chuẩn bị khác. Sinh viên sử dụng trình duyệt điện thoại và đường dẫn phiên. Máy chiếu hiển thị nội dung dành cho cả lớp trên màn hình thứ hai.

| Phạm vi cuối kỳ | Giới hạn |
|---|---|
| Soạn bằng nội dung có sẵn, ý tưởng hoặc PPTX. Sửa văn bản và ghi chú, xem trước, duyệt phần AI sinh. | Mẫu tiêu đề, nội dung và quiz đủ cho demo. Mẫu quiz là khung hiển thị hoạt động theo trạng thái mở của phiên. |
| Một giảng viên điều khiển một phiên, nhiều Guest, màn chiếu dùng trình duyệt độc lập với PowerPoint. | GT một chủ sở hữu bài, một lượt quiz mở tại một thời điểm trong một phiên. Không cần cộng tác soạn bài đồng thời. |
| Đồng bộ slide, chia sẻ QR/link, quiz, Q&A và Reactions. Phản hồi giúp giảng viên quyết định giảng tiếp hay giảng lại. | Danh tính Guest ở mức trình duyệt. Kiểm tra danh tính thật, điểm học vụ, LMS và thi có giám sát ngoài phạm vi. |
| Một AI API thật nhận yêu cầu từ nút soạn bài của giảng viên. | Codex/Claude Code hỗ trợ nhóm phát triển ở ngoài sản phẩm. Tích hợp nhiều AI API, phát lại buổi học, xuất PPTX và tái hiện đầy đủ hiệu ứng PowerPoint ngoài phạm vi. |

**Giả định môi trường.** Laptop có thể mở hai cửa sổ trên màn hình mở rộng. Hai điện thoại có mạng tới cùng máy chủ qua HTTPS. Mất mạng tạm thời là tình huống được hỗ trợ. Giá trị tải, ngưỡng thời gian, ngân sách AI và thời hạn lưu dữ liệu cần kiểm chứng theo §6 và §8.

### 1.3 Thuật ngữ

| Thuật ngữ | Nghĩa trong đặc tả |
|---|---|
| Presentation / revision | Bài giảng và phiên bản nội dung. Một phiên dùng một phiên bản cố định để slide, quiz và nguồn câu hỏi cùng khớp. |
| Presentation Session | Một lần giảng trực tiếp có trạng thái, người tham gia, QR và lịch sử công bố riêng. Cùng một bài có thể dùng cho hai lớp. |
| Published slide | Slide có bằng chứng đã được đưa lên làm slide hiện tại trong chính phiên này. |
| Session State / Guest Viewing State | Trạng thái chung do máy chủ quyết định / trạng thái duyệt slide riêng của từng tab sinh viên. |
| Follow Live / Review | Tự theo slide hiện tại / giữ slide đã chọn để xem lại. Nút **Về bài giảng** bật lại Follow Live. |
| Quiz / lượt quiz | Bộ câu hỏi trên một phiên bản bài giảng / lần sử dụng bộ đó trong một phiên. Mỗi câu trắc nghiệm có một đáp án đúng theo GT của MVP. |
| Approval / publication | Giảng viên chấp thuận nội dung để có thể dùng / giảng viên đưa nội dung đến đối tượng được xem trong một phiên. Hai hành động có hiệu lực riêng. |
| Receipt / snapshot | Biên nhận cho lần gửi đã được máy chủ ghi / ảnh chụp nhất quán của trạng thái được phép xem ở phiên bản hiện hành. |

<a id="tac-nhan"></a>

## 2. Tác nhân, nhận diện và quyền

| Tác nhân hoặc giao diện | Nhận diện đề xuất (GT) | Quyền và dữ liệu |
|---|---|---|
| Giảng viên, vai trò **Presenter** | Tài khoản giảng viên cấp trước, đăng nhập trên laptop. Máy chủ kiểm tra chủ sở hữu của bài và phiên. | Soạn, gọi AI, nhập PPTX, duyệt, điều khiển phiên, xem ghi chú/slide kế/câu hỏi/thống kê riêng, công bố ra màn chiếu. |
| Sinh viên, vai trò **Guest** | QR/link cho phép vào một phiên đang mở. Máy chủ cấp định danh ẩn danh theo trình duyệt và ghi tư cách tham gia theo từng phiên. | Xem hiện tại và slide đã công bố, gửi bài cho chính mình, câu hỏi và biểu cảm. Nhận biên nhận của mình. |
| AI API, hệ thống ngoài | Backend dùng khóa dịch vụ. | Nhận phần nội dung giảng viên chọn cho tác vụ, trả bản nháp có cấu trúc. Không có quyền phê duyệt, mở quiz hoặc phát nội dung. |
| **Projector View**, giao diện do Presenter mở | Quyền đọc màn chiếu có phạm vi một phiên, cấp riêng từ Presenter. | Slide hiện tại, QR khi bật, câu hỏi hoặc kết quả tổng hợp khi được công bố. Không có thao tác điều khiển. |

Slide Editor và Presenter View dùng cùng tác nhân giảng viên. Một Guest dùng nhiều tab với cùng danh tính vẫn chỉ có một lượt nộp cho mỗi quiz trong phiên. Xóa dữ liệu trình duyệt hoặc dùng thiết bị khác có thể tạo danh tính mới. Phạm vi bảo đảm chống trùng và phương án khi cần định danh mạnh hơn nằm ở MỞ-01.

<a id="chuc-nang"></a>

## 3. Yêu cầu chức năng

Giữ số F01–F12 của PT để dễ đối chiếu báo cáo. FR-13 tách nhánh nhập PPTX khỏi F02 vì việc đọc tệp, báo suy giảm và sửa văn bản phải nghiệm thu được ngay cả lúc AI gián đoạn. **P0** là hành vi cần cho demo cuối kỳ. **ĐX** là cải tiến có thể hoãn. Các thao tác đánh dấu GT là phương án để kiểm thử hành vi đã chọn. Các mã XN-A, XN-B, XN-C và XN-D trỏ tới đúng tiểu mục A–D tại §1.3 của văn bản giao Task 01. XN-B/D dẫn đồng thời tới B và D. Ký hiệu XN đứng riêng còn bao gồm quy tắc chi tiết ở §3.4.

| ID · Tên | Tác nhân và tiền điều kiện | Nghiệp vụ, luồng chính và kết quả | Ngoại lệ | Ưu tiên · Nguồn · Nghiệm thu |
|---|---|---|---|---|
| FR-01 · Quản lý bài giảng | Presenter đã đăng nhập | Tạo bài thuộc sở hữu của mình, lưu và mở lại để chuẩn bị buổi dạy. ĐX danh sách bài và đổi thứ tự slide bằng ID ổn định. | Sai chủ bị từ chối. Khi hai bản sửa xung đột, giữ bản đã lưu và yêu cầu tải lại. | P0 lưu/mở bài, ĐX danh sách/sắp xếp · P1, XN-A, PT F01 · AC-01 |
| FR-02 · Soạn slide bằng AI | Presenter có bản soạn và văn bản, hoặc chủ đề + đối tượng học + số slide mong muốn | Với văn bản, chọn rút gọn, chia ý hoặc gợi ý ghi chú. Với chủ đề, gửi đủ ba tham số. AI trả bộ slide nháp để sửa, duyệt hoặc bỏ. | Thiếu đầu vào hoặc vượt giới hạn được báo trước. Kết quả sai cấu trúc, số trang không khớp yêu cầu hoặc dịch vụ lỗi được báo, giữ nguyên bài đã duyệt. | P0 · P1, XN-A, PT F02 · AC-02, AC-03, AC-07 |
| FR-03 · Chỉnh sửa, xem trước và duyệt slide | Presenter sở hữu bản soạn | Sửa tiêu đề, thân bài, Speaker Notes. Xem trước với bố cục sẽ chiếu. Giảng viên kiểm tra nội dung và bấm Lưu một lần để bài hợp lệ sẵn sàng trình chiếu. Trình chiếu là thao tác độc lập. | Bản đang dùng trong phiên được cố định. Lưu xác nhận phần nội dung AI vừa được giảng viên kiểm tra lại. Xung đột phiên bản báo rõ. | P0 · P1–P3, XN-A, PT F03 · AC-01, AC-02, AC-03 |
| FR-04 · Tạo và duyệt quiz từ slide | Presenter chọn ít nhất một slide trong cùng bản soạn | AI tạo câu hỏi, lựa chọn, đáp án, giải thích và slide căn cứ cho từng câu. Giảng viên đối chiếu slide, sửa, duyệt đúng phiên bản. | Danh sách câu hỏi AI rỗng, nguồn ngoài tập chọn, lựa chọn sai, thiếu giải thích hoặc bản nguồn đã đổi làm kết quả không đủ điều kiện sử dụng. | P0 · P1, P3, XN-A, PT F04 · AC-06, AC-07 |
| FR-05 · Bắt đầu, chia sẻ và kết thúc phiên | Presenter có bài hợp lệ | Mở phiên ở slide đầu, cấp QR/link cho phiên. Khách vào muộn nhận trạng thái hiện hành. Kết thúc phiên dừng nhận tương tác. PT còn đề xuất đếm Guest đang kết nối. | Chặn mở khi còn slide AI chưa duyệt hoặc bài rỗng. Link hết hiệu lực trả trạng thái kết thúc. Phiên khác giữ lịch sử riêng. | P0 vòng đời và link, ĐX đếm Guest · P2, XN-B/D, PT F05 · AC-08, AC-13, AC-17 |
| FR-06 · Điều khiển trên laptop | Presenter có quyền trên phiên đang hoạt động | Xem slide hiện tại/kế tiếp, ghi chú, dàn ý. Chọn slide, bật QR, điều hành quiz, theo dõi số bài, Q&A và biểu cảm để quyết định dừng hoặc tiếp tục. | Slide cuối hiển thị trạng thái kết thúc dàn ý. Lệnh từ tab cũ bị từ chối khi điều khiển đã đổi. | P0 · P2–P3, XN-B, PT F06 · AC-08, AC-09, AC-17, AC-18 |
| FR-07 · Hiển thị trên máy chiếu | Presenter cấp quyền hiển thị một phiên | Máy chiếu theo slide hiện tại, QR theo lệnh. Chỉ hiện câu hỏi được chọn hoặc biểu đồ kết quả khi Presenter công bố. | Mất kết nối hiện chỉ báo. Quyền hết hạn đưa về màn chờ. Ghi chú, dàn ý riêng và đáp án nội bộ bị loại ngay tại máy chủ. | P0 · P2–P3, XN-C, PT F07 · AC-08, AC-10, AC-11, AC-14, AC-16 |
| FR-08 · Theo giảng và xem lại trên điện thoại | Guest đã vào phiên | Bắt đầu ở Follow Live, chọn slide đã công bố để Review, quay lại slide mới nhất bằng **Về bài giảng**. Có thể làm quiz, gửi câu hỏi, biểu cảm trong cả hai chế độ. | Từ chối slide tương lai hoặc thuộc phiên khác qua mọi đường đọc. Khi mạng phục hồi, giữ lựa chọn xem lại hợp lệ. | P0 · P2–P3, XN-D, PT F08 · AC-08, AC-09, AC-10, AC-16 |
| FR-09 · Tổ chức quiz và ghi bài | Presenter và Guest có quyền trong cùng phiên | Presenter mở quiz đã duyệt. Guest nộp một lần, nhận biên nhận. Presenter thấy thống kê nội bộ, đóng nhận bài rồi chủ động công bố tổng hợp. | Khóa lượt trùng, từ chối nộp mới sau khi đóng, kiểm tra toàn bộ đáp án trong đúng lượt. Vào muộn làm được nếu còn mở. | P0 · P1–P3, XN, PT F09 · AC-11, AC-12, AC-13, AC-18 |
| FR-10 · Hỏi đáp có điều phối | Guest/Presenter đang tham gia phiên | Guest gửi câu hỏi kèm ngữ cảnh slide. Presenter thấy trong hộp riêng, chọn xử lý hoặc công bố một câu cho cả lớp trên máy chiếu. | Từ chối câu rỗng hoặc sai phạm vi. Gửi lại cùng yêu cầu chỉ tạo một câu. Các Guest khác không nhận hộp thư riêng. | P0 · P2–P3, XN, PT F10 · AC-10, AC-14 |
| FR-11 · Phản ứng nhanh | Guest/Presenter đang tham gia phiên | Người học chọn emoji trong bộ năm phản ứng theo BR-10. Presenter thấy số lượt từng loại theo slide, gồm phản hồi đến từ người đang xem lại. | Loại ngoài danh mục bị từ chối. Vượt tần suất trả thời gian chờ, giữ nguyên số lượt. | P0 · P2–P3, XN, PT F11 · AC-15, AC-18 |
| FR-12 · Đồng bộ, khôi phục và phân quyền | Trình duyệt kết nối với quyền tương ứng | Máy chủ xác thực quyền khi đọc và ghi, gửi trạng thái riêng theo vai trò. Máy chiếu và Guest Follow Live tự cập nhật. Khi mất gói hoặc kết nối lại, đọc snapshot. | Từ chối lệnh sai vai trò, phiên, quyền hết hạn. Bỏ bản tin cũ, phục hồi sau mất bản tin và sau khởi động lại máy chủ. | P0 · P2–P3, XN, PT F12 · AC-09, AC-10, AC-12, AC-16, AC-17 |
| FR-13 · Nhập PowerPoint có thể sửa | Presenter tải một tệp .pptx | Đọc thứ tự slide, tiêu đề và đoạn/bullet hỗ trợ, báo phần suy giảm. Giảng viên xem trước, sửa văn bản, lưu và có thể dùng FR-02/04 với phần đã nhập. | Tệp sai/hỏng, vượt giới hạn hoặc có nội dung bị cấm bị từ chối trước khi gắn kết quả vào bài. Các đối tượng không hỗ trợ có cảnh báo theo slide. | P0 · P1, P3, XN-A, PT F02 nhánh PPTX · AC-04, AC-05, AC-06 |

Trong cột nguồn, P1/P2/P3 chỉ trang PDF. XN-A đến XN-D tương ứng bốn nhóm trong §1.3 của yêu cầu người dùng.

<a id="quy-tac"></a>

## 4. Quy tắc nghiệp vụ

### 4.1 Bài giảng, phiên và xem lại

| ID | Quy tắc và trường hợp biên |
|---|---|
| BR-01 · Phạm vi quyền | Chỉ chủ bài/phiên điều khiển. Link tham gia cấp quyền Guest của đúng phiên. Màn chiếu dùng quyền đọc riêng. Mọi yêu cầu đọc slide, tệp, thống kê, snapshot và lệnh trên socket đều xét danh tính, vai trò, đối tượng, phiên và trạng thái ở máy chủ. |
| BR-02 · Nội dung sẵn sàng | AI luôn tạo Draft. Presenter xem trước, sửa nếu cần và duyệt đích danh phiên bản. Sửa nội dung AI đã duyệt đưa về Draft. Thay nội dung slide nguồn làm mất duyệt của quiz liên quan ở bản soạn. GT khi bắt đầu, liệt kê mọi slide AI còn Draft để giảng viên duyệt hoặc bỏ khỏi bài trước khi mở. Quiz Draft được để ngoài phiên. Phiên dùng revision cố định, các lần sửa sau dành cho buổi khác. |
| BR-03 · Đã công bố | Tập công bố thuộc riêng từng phiên. Trong cùng lần ghi, mở phiên đánh dấu slide đầu và đặt nó làm hiện tại. Chọn một slide hợp lệ thêm đúng ID đó vào tập và đổi con trỏ. Nhảy từ 2 tới 4 giữ 3 ngoài tập. Quay lại 2 vẫn cho phép xem lại 4. Đọc slide dựa trên thành viên của tập. |
| BR-04 · Hai trạng thái | **Session State** gồm phiên bản bài, slide hiện tại, tập đã công bố, quiz, QR và phần đang chiếu. **Guest Viewing State** gồm chế độ và ID slide đang đọc theo tab. Sự kiện chuyển slide cập nhật con trỏ trực tiếp ở cả hai chế độ. Chỉ Follow Live cập nhật slide trên màn hình. Mở quiz hoặc nhận thông báo không đổi Review. **Về bài giảng** chọn slide hiện tại mới nhất. |
| BR-05 · Mất mạng | Hiện chỉ báo mất kết nối, giữ nội dung đang đọc, chỉ báo nộp thành công sau biên nhận. Khi nối lại phải xác thực, lấy snapshot và biên nhận của mình. Follow Live lấy hiện tại. Review giữ slide nếu còn được phép, trường hợp khác quay về hiện tại với thông báo. Phiên đã kết thúc chuyển sang màn kết thúc. |
| BR-13 · Vòng đời phiên | GT phiên đi từ Active sang Ended một chiều. Kết thúc đồng thời đóng quiz đang Open, ẩn nội dung chung và dừng nhận yêu cầu mới. QR/link tới phiên, có thể bật/tắt hiển thị mà giữ nguyên đích. Nhiều tab Presenter dùng phiên bản điều khiển để tránh ghi đè lệnh mới hơn. |

### 4.2 Quiz, Q&A, Reactions và AI

| ID | Quy tắc và trường hợp biên |
|---|---|
| BR-06 · Vòng đời quiz | Trước giờ học, **Draft → Approved** sau duyệt chủ động. Draft có thể có 0 câu. Muốn Approved phải có ít nhất một câu và mọi câu đều đạt BR-11. Kiểm lại điều kiện này khi tạo lượt và ngay trước khi mở. Định nghĩa sai bị từ chối tại cả hai bước. Không tạo lượt hoặc đổi trạng thái khi kiểm tra thất bại. Chuyển **Approved → Draft** khi sửa nội dung, đáp án hoặc slide nguồn. Từ bộ Approved, mỗi phiên có một lượt riêng bắt đầu ở **Approved → Open → Closed → Published Results**. Chỉ Presenter mở, đóng, công bố. Mỗi phiên Active chỉ có một lượt Open. Presenter được mở tại bất kỳ slide nào; quyền đọc slide nguồn vẫn theo lịch sử công bố. Lượt Closed không mở lại. Câu kiểm tra lại dùng một quiz đã duyệt khác. Đóng quiz, chuyển slide hoặc kết thúc phiên không tự công bố. |
| BR-07 · Nộp một lần | GT một bài hoàn chỉnh gồm một lựa chọn cho mỗi câu. Guest được sửa lựa chọn trước lần nộp đầu thành công. Máy chủ chốt theo thứ tự giao dịch nộp/đóng. Trong phiên Active, sau khi xác thực đúng Guest và lượt, tra biên nhận theo (phiên, chủ thể, requestId) trước khi xét bài đã nộp và trạng thái lượt. Cùng khóa và cùng loại lệnh, đích, nội dung chuẩn hóa trả biên nhận cũ cả khi quiz vừa đóng trong phiên Active. Cùng khóa mà khác nội dung bị báo xung đột. Khóa mới của người đã nộp bị báo đã nộp. Người chưa nộp chỉ được ghi khi Open. Guest đến muộn áp dụng cùng quy tắc. |
| BR-08 · Dữ liệu nội bộ và công bố | Khi Open, Guest chỉ nhận đề và các lựa chọn. Presenter nhận số người đã nộp và phân bố từng lựa chọn. Closed giữ thống kê riêng. Sau lệnh công bố, máy chiếu được nhận tổng số bài và số chọn theo phương án, kể cả số 0. Đáp án khóa, giải thích nội bộ, ghi chú, bài từng người và danh tính ở lại phía giảng viên. GT điện thoại chỉ nhận trạng thái đóng và biên nhận của mình. Màn chiếu hiển thị tối đa một câu hỏi hoặc biểu đồ một lượt tại một thời điểm. |
| BR-09 · Q&A | Nội dung câu hỏi mặc định chỉ hiện trong hộp của Presenter, người gửi nhận biên nhận. Guest khác và Projector chỉ có thể thấy thông tin theo quyền. Chọn công bố chiếu riêng nội dung của câu được chọn, bỏ định danh người gửi. GT giảng viên có thể đánh dấu xử lý riêng, ẩn phần đang chiếu hoặc thay bằng câu khác. |
| BR-10 · Reactions | Theo thiết kế Task 05.1 và Feature 003 đợt 1, người học chọn một trong năm phản ứng nhanh 👍 ❤️ 😂 😮 👏 cho slide đang xem. Server xác thực slide thuộc tập công bố. Presenter thấy tổng số lượt từng loại theo slide trong phiên. Mỗi participant gửi tối đa một lượt mới mỗi 2 giây cho cả phiên, các tab chia sẻ hạn mức. Phát lại cùng yêu cầu giữ nguyên số đếm. |
| BR-11 · Đầu ra AI | Hai đường tạo slide và đường tạo quiz đều trả dữ liệu có cấu trúc. AI tạo quiz phải trả ít nhất một câu. Máy chủ từ chối mảng rỗng trước khi lưu nội dung. Mỗi câu phải có nội dung, ít nhất hai lựa chọn phân biệt, đúng một đáp án trong tập lựa chọn, giải thích và ít nhất một slide nguồn nằm trong tập chọn. Máy chủ kiểm tra trước khi lưu nháp. Giảng viên đối chiếu căn cứ, sửa, duyệt. Lỗi mạng, kết quả bị từ chối hoặc sai schema không ghi nội dung vào bài, không tự đưa vào phiên. |
| BR-12 · Nhập PPTX | Chấp nhận tệp PPTX cơ bản có thứ tự, tiêu đề hoặc văn bản đọc được. Giữ nội dung có thể sửa, nêu rõ đối tượng bị bỏ hoặc chuẩn hóa. Tệp hỏng hoặc toàn bộ không có nội dung văn bản sử dụng được trả lỗi kèm lý do. Chỉ gắn kết quả sau khi kiểm tra trọn bộ. Nội dung viết lại bằng AI quay về Draft. |

Đối với BR-08/09, GT chuyển sang slide khác sẽ ẩn phần chiếu câu hỏi/kết quả trước đó. Trạng thái đã công bố của câu hỏi/quiz được giữ để Presenter có thể chọn chiếu lại. QR hiển thị độc lập với phần này.

<a id="use-case"></a>

## 5. Use cases

Các bước đánh số trong mỗi luồng là thứ tự quan sát được. Cột thay thế là đường đi hợp lệ. Cột ngoại lệ ghi cách kết thúc hoặc phục hồi khi không thể hoàn thành.

| ID · Tên · Tác nhân | Kích hoạt và tiền điều kiện | Luồng chính | Luồng thay thế | Ngoại lệ | Hậu điều kiện · Quy tắc |
|---|---|---|---|---|---|
| UC-01 · Chuẩn bị bài · Presenter | Chọn soạn hoặc mở bài, có tài khoản giảng viên | 1. Đăng nhập nếu chưa có phiên xác thực. 2. Đặt tên, thêm/sửa tiêu đề, đoạn, ghi chú. 3. Xem trước. 4. Lưu, mở lại. | Đổi thứ tự slide nếu đã triển khai ĐX sắp xếp. Mở bài từng dùng để chuẩn bị phiên bản sau. | Sai thông tin đăng nhập bị từ chối. Bản lưu cũ gặp xung đột, người dùng có thể tải bản mới và áp lại phần mình sửa. | Bản soạn có chủ, thứ tự xác định. Phiên đang chạy giữ bản cũ. BR-01, BR-02 |
| UC-02 · Soạn slide với AI · Presenter, AI API | Chọn hỗ trợ AI trong bản soạn thuộc quyền | 1. Nhập chủ đề, đối tượng, số slide. 2. Xem bản nháp hợp lệ. 3. Đọc, sửa. 4. Duyệt hoặc bỏ. | Dán đoạn có sẵn, yêu cầu rút gọn/chia slide/gợi ý ghi chú. Áp dụng tương tự cho văn bản vừa nhập PPTX. | Sai schema, timeout, nhà cung cấp từ chối hoặc nguồn đã đổi. Hiện lý do và giữ bản cũ để sửa hoặc yêu cầu lại. | Chỉ bản được giảng viên chấp thuận mới đủ điều kiện trình chiếu. BR-02, BR-11 |
| UC-03 · Nhập PPTX · Presenter | Chọn tệp cho bài thuộc quyền | 1. Kiểm tra tệp. 2. Trích văn bản theo trật tự slide. 3. Xem cảnh báo theo trang. 4. Xem trước, sửa và lưu. | Chart hoặc hình phức tạp đi kèm văn bản được đánh dấu suy giảm. Giảng viên có thể chuyển văn bản sang UC-02/04. | Tệp giả dạng, vượt hạn mức, hỏng hoặc không có văn bản dùng được trả lỗi. Bài hiện hữu giữ nguyên. | Có slide chuẩn để chỉnh sửa và đưa vào phiên. BR-01, BR-02, BR-12 |
| UC-04 · Chuẩn bị quiz · Presenter, AI API | Chọn một hoặc nhiều slide đã lưu trong cùng bản soạn | 1. Chọn slide. 2. Nhận bộ câu hỏi nháp. 3. Đối chiếu nguồn từng câu, sửa đáp án và giải thích. 4. Duyệt. | Bỏ bản nháp hoặc yêu cầu lại. Sửa câu đã duyệt đưa nó về quy trình duyệt trước khi mở phiên mới. | Bộ rỗng, câu thiếu căn cứ, nguồn ngoài tập hoặc đầu vào vừa thay đổi được báo để xử lý. | Quiz Approved gắn đúng phiên bản nội dung. BR-02, BR-06, BR-11 |
| UC-05 · Chiếu bài · Presenter | Chọn bắt đầu với bài có ít nhất một slide đủ điều kiện | 1. Mở phiên. 2. Mở cửa sổ Projector, bật QR theo nhu cầu. 3. Dùng dàn ý hoặc lệnh tiến/lùi. 4. Quan sát máy chiếu và phản hồi. | Nhảy qua một slide hoặc quay lại slide đã giảng. Có thể tắt QR và vẫn chia sẻ cùng link. | Thiếu duyệt, sai chủ hoặc lệnh điều khiển có phiên bản cũ bị từ chối. | Slide hiện tại và bằng chứng công bố được ghi cùng nhau. BR-01, BR-02, BR-03, BR-08, BR-13 |
| UC-06 · Vào lớp và xem lại · Guest | Quét QR hoặc mở link phiên Active | 1. Nhận danh tính và snapshot. 2. Theo slide hiện tại. 3. Chọn slide đã công bố để Review. 4. Bấm Về bài giảng. | Vào muộn nhận ngay slide hiện tại và quiz đang Open. Có thể ở lại Review để gửi tương tác. | Link hết hiệu lực chuyển màn kết thúc. Slide chưa công bố hoặc ngoài phiên bị từ chối. | Follow Live bám con trỏ phiên, Review giữ lựa chọn riêng cho đến khi Guest đổi chế độ. BR-01, BR-03, BR-04, BR-05 |
| UC-07 · Điều hành quiz · Presenter | Phiên Active có lượt Approved hợp lệ thuộc bản bài giảng của phiên | 1. Mở quiz tại bất kỳ slide nào. 2. Theo dõi lượng nộp riêng. 3. Đóng. 4. Chọn công bố khi cần. | Đóng và giữ kết quả riêng. Có thể giảng lại ngay tại slide hiện tại rồi dùng một quiz đã duyệt khác. | Định nghĩa rỗng/sai BR-11, mở lượt thứ hai, công bố lúc Open hoặc mở lại Closed bị từ chối. | Lượt ở Closed hoặc Published Results. Guest đã nộp được xem kết quả của mình khi Presenter bật công bố cá nhân. BR-06, BR-07, BR-08 |
| UC-08 · Trả lời quiz · Guest | Có tư cách tham gia, mở biểu mẫu của lượt Open | 1. Chọn đủ đáp án. 2. Nộp. 3. Máy chủ chốt giao dịch và trả biên nhận. | Chưa nhận phản hồi thì gửi lại cùng khóa và nội dung. Có thể tra biên nhận khi kết nối lại. | Lượt vừa đóng, thiếu câu, phương án sai câu/phiên hoặc đã nộp yêu cầu khác đều có phản hồi xác định. | Nhiều nhất một bài hoàn chỉnh trên mỗi Guest và lượt. BR-01, BR-05, BR-06, BR-07, BR-08 |
| UC-09 · Đặt câu hỏi và phản hồi · Guest, Presenter | Guest đang xem một slide đã công bố | 1. Gửi câu hỏi hoặc biểu cảm. 2. Nhận xác nhận. 3. Presenter đọc hộp câu hỏi hoặc số lượt theo slide. | Presenter đánh dấu đã xử lý riêng, chọn chiếu một câu, ẩn hoặc thay câu đang chiếu. | Câu rỗng, biểu cảm sai loại, slide sai phạm vi hoặc gửi quá nhanh bị từ chối. | Hộp câu hỏi và số lượt phản ánh đúng thao tác được chấp nhận. BR-01, BR-04, BR-09, BR-10 |
| UC-10 · Khôi phục và kết thúc · Presenter, Guest | Mạng bị ngắt khi phiên Active, hoặc Presenter chọn kết thúc | 1. Trình duyệt báo mất kết nối. 2. Xác thực lại. 3. Nạp snapshot theo quyền và áp chế độ xem. | Nếu Presenter kết thúc, đóng lượt đang mở và hiển thị trạng thái kết thúc cho các màn hình. | Mất cả gói cuối cùng được phát hiện nhờ đối chiếu phiên bản định kỳ. Phiên đã hết không được nhận thao tác mới. | Các thiết bị hội tụ về trạng thái máy chủ, dữ liệu đã ghi còn nguyên. BR-01, BR-04, BR-05, BR-07, BR-13 |

<a id="chat-luong"></a>

## 6. Yêu cầu phi chức năng

Các ràng buộc quyền, tính đúng của phép đếm và trạng thái xem đến từ XN/P2/P3. **Tất cả con số hiệu năng, tải, thời hạn, kích thước và ngưỡng trải nghiệm dưới đây là mục tiêu đề xuất**, chưa có số đo của trường. Hồ sơ đo đề xuất gồm một backend, cùng mạng Wi-Fi, 1 Presenter, 1 Projector và 50 Guest trong 30 phút. Lưu cấu hình máy, độ trễ mạng và phiên bản trình duyệt cùng kết quả.

| ID · Thuộc tính | Chỉ tiêu và cách đo | Kịch bản |
|---|---|---|
| NFR-01 · Performance | API đọc snapshot p95 ≤ 500 ms với 100 lần đọc sau làm nóng ở tải trên. Đo từ gửi tới nhận đủ phản hồi, tách tác vụ AI/import. | TS-19 |
| NFR-02 · Real-time latency | Với 100 lần chuyển, p95 từ lệnh Presenter đến DOM của Projector và Guest Follow Live cập nhật ≤ 750 ms. Dùng cùng đồng hồ của bộ điều khiển test, ghi riêng hai loại màn hình. | TS-09, TS-19 |
| NFR-03 · Security | Tất cả mẫu phản hồi công khai, frame và URL tài nguyên trong bộ kiểm tra chứa 0 ghi chú, đáp án khóa, giải thích riêng hoặc ID/nội dung slide tương lai. Log kiểm tra có 0 token hoặc khóa API. | TS-10, TS-22 |
| NFR-04 · Authorization | 100% trường hợp sai chủ, sai vai trò, sai phiên và quyền hết hạn trong ma trận quyền bị từ chối tại máy chủ, kể cả đọc media và ghi bằng socket. | TS-10, TS-13, TS-17 |
| NFR-05 · Reliability | Cắt mạng, làm mất ACK và phát lặp sự kiện 20 lần. Mọi bài đã xác nhận còn nguyên, số đếm sai bằng 0, Review giữ đúng slide. | TS-12, TS-16 |
| NFR-06 · Scalability | Với 50 Guest cùng tham gia và nộp trong 10 giây, số bài hợp lệ đúng bằng số Guest gửi hợp lệ, 0 lỗi máy chủ ngoài lỗi cố ý. Báo p95 ở tải này. | TS-19 |
| NFR-07 · Usability | Ít nhất 4/5 người dùng thử lần đầu vào đúng phiên, xem lại và quay về bài giảng trong 60 giây mỗi người từ lúc nhận link, không cần trợ giúp. | TS-20 |
| NFR-08 · Accessibility | Luồng Presenter và làm quiz sử dụng được bằng bàn phím, focus nhìn thấy, trạng thái có nhãn chữ và đọc được bằng công nghệ hỗ trợ. Mục tiêu tương phản 4,5:1 cho chữ thường. | TS-20 |
| NFR-09 · Maintainability | Cùng một bộ fixture của ba mẫu slide qua editor/preview, Presenter, Projector và Guest. Thay schema phải có test tương thích hoặc di chuyển rõ ràng. Mọi FR có test truy vết. | TS-01, TS-22 |
| NFR-10 · Data integrity | Trong 100 cặp nộp trùng/đóng đồng thời, 0 bài trùng, 0 bài chéo phiên, tổng từng câu bằng số bài đã chốt. | TS-12, TS-13, TS-18, TS-19 |
| NFR-11 · Compatibility | Demo trên laptop Chrome hoặc Edge, điện thoại Android Chrome và iOS Safari. Ghi phiên bản thực dùng. Mục tiêu đọc được ở khung rộng 360 CSS px và máy chiếu 1280×720, không cuộn ngang phần trả lời. | TS-20 |
| NFR-12 · Recoverability | Sau khi kết nối lại thành công, khôi phục trạng thái trong ≤ 3 giây ở tải demo. Mất âm thầm bản tin cuối được phát hiện và phục hồi trong ≤ 8 giây. Kiểm thử đọc lại dữ liệu và media khi khôi phục bản sao trong môi trường cách ly. | TS-16, TS-21 |
| NFR-13 · Observability | Mọi thao tác chốt bài, đóng/công bố, lỗi import/AI trong mẫu đều truy được bằng mã yêu cầu và trạng thái. Có số đo reconnect, xung đột, nộp trùng, lỗi nhà cung cấp. Đối chiếu 10 yêu cầu mẫu. | TS-22 |

<a id="nghiem-thu"></a>

## 7. Tiêu chí nghiệm thu và kịch bản kiểm thử

**Bộ dữ liệu chung.** Bài TicketBox có sáu slide mang ID S1–S6, S4 nói về giữ ghế A5. Ghi chú Presenter và thân S5 chứa hai chuỗi đánh dấu riêng để phát hiện phát nhầm. Quiz Q1 có hai câu, nguồn S2/S4, mỗi câu hai lựa chọn. Có thêm Q2 đã duyệt từ S4. Dùng hai phiên A/B của cùng bài để phát hiện nhầm phạm vi. Mỗi test tự khởi tạo trạng thái đầu trong bảng. Các lần thử thứ tự đóng/nộp khác nhau dùng các phiên độc lập. Chỉ nơi ghi rõ mới dùng dữ liệu giả lập nhà cung cấp. Dựng riêng một bản soạn hoặc một phiên mới cho từng AC và từng nhánh cần trạng thái trái ngược. Với AC trên lớp, cấp lại quyền cho Presenter, Projector, G1/G2 và công bố các slide tiền điều kiện. Khi cần lượt Open/Closed, khởi tạo Q1 hợp lệ rồi thực hiện mở/đóng tương ứng. Các lần thử ở A và B có mã phiên, quyền và dữ liệu nộp riêng.

| AC | Điều kiện và thao tác | Kết quả quan sát bắt buộc | Test scenario và tầng kiểm tra dự kiến |
|---|---|---|---|
| AC-01 | Lưu rồi mở lại tiêu đề, bullet, ghi chú. Nếu bật sắp xếp, chuyển S4 trước S3. Sau khi mở A, sửa cho buổi sau. | Văn bản và ID giữ nguyên. Preview và màn chiếu cùng bố cục/nội dung công khai. A giữ thứ tự/nội dung lúc bắt đầu. Ghi đồng thời từ bản cũ bị báo xung đột. | TS-01 · Kiểm thử editor, vòng lưu/đọc, version và so khớp renderer. |
| AC-02 | Dán một đoạn dài, lần lượt chọn rút gọn, chia ý, gợi ý ghi chú. Thử bắt đầu với nháp AI rồi sửa và duyệt. | Nhận đúng loại nháp cho từng thao tác. Phần ghi chú chỉ hiện cho chủ bài. Nháp chưa duyệt chặn buổi chiếu, bản duyệt hiển thị đúng nội dung giảng viên chọn. | TS-02 · E2E đường văn bản và ranh giới riêng tư. |
| AC-03 | Nhập chủ đề TicketBox, đối tượng sinh viên nhập môn, yêu cầu 6 slide qua AI API thật. | Có 6 slide nháp sửa được hoặc thông báo rõ yêu cầu chưa hoàn thành. Để đạt demo, phải có lần gọi thật thành công, sửa S4, duyệt và mở được phiên. | TS-03 · Smoke với nhà cung cấp thật, ghi mã thao tác và bằng chứng duyệt. |
| AC-04 | Nhập PPTX chuẩn có 3 slide, tiêu đề tiếng Việt, bullet theo thứ tự, một đối tượng phức tạp. Sửa tiêu đề và một bullet, lưu lại rồi yêu cầu AI trên phần đã nhập. | Đọc đúng thứ tự và chữ có dấu, trường văn bản sửa được. Có cảnh báo chỉ đúng trang bị suy giảm. AI nhận chữ đã sửa và trả nháp, nguồn trỏ về slide chuẩn. | TS-04 · Fixture nhập hợp lệ → editor → luồng AI. |
| AC-05 | Lần lượt nạp tệp sai định dạng, vượt hạn mức, gói hỏng, có thành phần bị cấm và tệp không có chữ hỗ trợ. | Có mã lỗi tương ứng, bài và danh sách slide trước đó giữ nguyên, không tạo tài nguyên công khai. | TS-05 · Integration importer, kiểm giao dịch và lưu trữ tạm. |
| AC-06 | Lưu Draft 0 câu rồi thử duyệt. Gọi AI thật cho một slide và cho S2+S4. Thử duyệt bộ có câu sai nguồn. Với bộ hợp lệ, sửa đáp án, duyệt, đổi slide nguồn rồi duyệt lại. Dựng riêng hai fixture lỗi. Lần tạo lượt dùng bản mang nhãn Approved nhưng rỗng. Lần mở lượt dùng bản mang nhãn Approved nhưng có câu sai. Với bộ hợp lệ, công bố S2, thử mở trước rồi sau khi chiếu S4. | Draft rỗng lưu được. Duyệt rỗng/sai bị từ chối. Mỗi câu giữ đáp án, giải thích và căn cứ trong tập đã chọn. Sửa slide nguồn đưa quiz về Draft. Fixture thứ nhất không sinh QuizRun, fixture thứ hai giữ nguyên Approved và không phát đề. Chỉ bộ có ít nhất một câu, mọi câu đúng BR-11 mới mở được, kể cả khi chưa chiếu slide nguồn. Có một lần tạo quiz thật thành công. | TS-06 · AI thật, kiểm duyệt trong bản soạn, giao dịch tạo/mở lượt và vô hiệu hóa duyệt. |
| AC-07 | Mô phỏng timeout, kết quả AI có `questions: []`, phản hồi sai schema/đáp án ngoài lựa chọn, nguồn ngoài tập và phản hồi đến sau khi bản soạn đổi. Gửi lại yêu cầu sau mất ACK. | Bài đã lưu không bị ghi đè. Không có nháp dở dang. Người dùng biết trạng thái, tra được kết quả đã hoàn thành mà không áp dụng hai lần. | TS-07 · Integration với nhà cung cấp giả lập và lỗi cạnh tranh. |
| AC-08 | 1 laptop mở Presenter và Projector trên màn hình mở rộng, Guest G1 quét QR ở S1. Tắt QR, chuyển S2, G2 mở link cũ. Phát lại yêu cầu mở phiên sau khi mất ACK. | G2 vào đúng phiên A ở S2, QR vẫn trỏ A. Presenter thấy Notes, Next Slide, Outlines và điều khiển. Projector chỉ nhận S2, trạng thái QR phù hợp. Yêu cầu mở trùng trả cùng phiên và link. | TS-08 · E2E bốn ngữ cảnh và quan sát trên hai điện thoại thật. |
| AC-09 | Chiếu S1→S2, G1 chọn xem lại S1, G2 theo trực tiếp. Presenter nhảy S2→S4, sau đó quay S2. G1 chọn Về bài giảng. | Lúc nhảy, máy chiếu/G2 ở S4 và G1 ở S1, tập đã chiếu = {S1,S2,S4}. Sau khi lùi, S4 vẫn xem lại được, S3/S5 vẫn bị chặn. G1 về đúng S2, tự theo lần chuyển kế. | TS-09 · Playwright nhiều ngữ cảnh, kiểm cả con trỏ phiên và slide trên từng màn hình. |
| AC-10 | Dựng A có S2 đã chiếu, S5 chưa chiếu, mỗi slide có một media riêng, Q1 Approved và B có quyền riêng. Kiểm HTTP, snapshot, frame socket, HTML ban đầu và media ở vai Guest/Projector. Dùng chính trình duyệt đã đăng nhập của laptop cho cửa sổ chiếu. Thử đọc S5/ghi chú, đọc tài nguyên gắn S2 và S5, điều khiển slide/quiz hoặc truy cập B. | Nội dung cấm vắng trong payload/cache chung. Guest đọc được tài nguyên S2 đã chiếu và bị chặn ở S5. Cửa sổ chiếu không dùng được quyền Presenter. Lệnh trái quyền không đổi trạng thái. | TS-10 · Ma trận quyền API/socket/tài nguyên và đối chiếu hai chuỗi đánh dấu. |
| AC-11 | Với Q1 Approved và nguồn đã chiếu, G1 đang Review S2 khi lớp ở S4. Mở rồi yêu cầu công bố sớm. Cho hai người nộp, đóng, sau đó công bố. Thử mở lại. | G1 làm quiz trong panel và vẫn đọc S2 sau khi đóng panel. Khi Open chỉ laptop thấy tổng hợp. Công bố sớm bị từ chối. Closed chưa có biểu đồ ở Projector. Sau công bố Projector hiển thị đúng phân bố, không có bài cá nhân. Mở lại bị từ chối. | TS-11 · Bảng chuyển trạng thái + kiểm payload trước/sau công bố. |
| AC-12 | Mở Q1 sau khi chiếu nguồn. G1 dùng hai tab nộp cùng Q1. Làm mất ACK sau khi đã ghi, đóng quiz, phát lại cùng khóa/nội dung. Thử đổi nội dung cùng khóa và dùng khóa mới. Trong phiên riêng, G2 chưa có bài dùng lại khóa của một Q&A đã chốt để nộp sau khi đóng. Dùng hai phiên mới để đảo thứ tự commit nộp/đóng của G2. | G1 có một bài, biên nhận cũ trả lại nguyên vẹn. Khóa cũ khác nội dung hoặc khác loại lệnh trả `IDEMPOTENCY_CONFLICT`, khóa mới của G1 trả `ALREADY_SUBMITTED`. G2 chỉ được tính nếu lần nộp được chốt trước đóng. Đồng hồ điện thoại không quyết định. | TS-12 · Integration DB đồng thời, mất ACK và Playwright chung danh tính. |
| AC-13 | Tạo hai ca độc lập với Q1 Open hoặc Closed. Vào muộn bằng hai danh tính chưa nộp. Thử dùng participant/lượt từ B hoặc lựa chọn của câu khác. | Chỉ danh tính vào khi Open có thể nộp hợp lệ. Sau Closed nhận thông báo đã đóng. Nộp chéo phiên hoặc sai câu không ghi bài/đáp án. | TS-13 · Integration API và khóa ngoại, E2E vào muộn. |
| AC-14 | G1 và G2 gửi hai câu riêng. G1 gửi lặp. Presenter xử lý riêng một câu, chọn chiếu câu kia rồi ẩn. | Hộp riêng có hai câu. Trước công bố, Projector/G2 không nhận nội dung câu của G1. Chỉ câu được chọn xuất hiện trên máy chiếu, không kèm người gửi. Ẩn làm mất phần chiếu. | TS-14 · E2E Q&A và kiểm nội dung bản tin. |
| AC-15 | G1 Review S2, G2 Live S4 cùng gửi biểu cảm. G1 gửi lặp cùng khóa rồi gửi mới trong 2 giây qua tab khác. | Presenter thấy đúng một lượt trên mỗi slide. Phát lại giữ nguyên đếm. Lượt mới quá nhanh nhận giới hạn và thời gian chờ. Đủ thời gian được gửi lại. | TS-15 · Kiểm đồng hồ điều khiển được và giao diện riêng Presenter. |
| AC-16 | Tại S4, sau khi chiếu S2 và mở Q1, ngắt kết nối G1 Review S2 và G2 Live, chuyển từ S4 sang S6, đóng quiz. Nối lại. Lặp với sự kiện trùng, đảo thứ tự, mất bản tin cuối và backend khởi động lại. Bật lại QR. | G1 ở S2 với con trỏ Live=S6, G2/Projector ở S6, quiz Closed, QR vẫn mã hóa cùng link. Pha nối lại không phát slide tương lai/ghi chú, sự kiện cũ không kéo UI lùi. Nếu phiên đã kết thúc, cả hai về màn kết thúc. | TS-16 · Mô phỏng mạng, tái kết nối, heartbeat và khởi động lại. |
| AC-17 | Dựng A tại S2, Q2 đã duyệt, hai tab Presenter ở v8. Tab A chọn S4. G1 gửi reaction. Tab B gửi lệnh đã chuẩn bị ở v8, sau snapshot gửi `qr.set` làm đổi QR với khóa mới và v9. Lặp khi mất event hoặc ACK đến muộn. Ở phiên độc lập, cho hai tab gửi đồng thời hai lệnh khác nhau từ cùng một phiên bản. Sau khi S4 đã chiếu, mở Q2 rồi kết thúc phiên và thử join/ghi lại. | ACK tab A và event cho mọi tab Presenter mang v9. Reaction tăng presenterRev, giữ v9. Lệnh cũ nhận `STALE_CONTROL_VERSION`, không ghi. Snapshot phục hồi hai phiên bản, ACK cũ không kéo phiên bản lùi. Lệnh đổi QR hợp lệ từ v9 được chốt ở v10. Trong ca đồng thời chỉ một lệnh thay đổi phiên, lệnh kia nhận lỗi phiên bản cũ. Kết thúc đóng Q2, thu hồi quyền hiển thị và không công bố kết quả. | TS-17 · Hai tab, giao dịch cạnh tranh, mất sự kiện, kết thúc phiên có lượt Open. |
| AC-18 | Dựng A tại S4, đã chiếu S2/S4, Q1 và Q2 đều Approved. Mở Q1. G1/G2 mỗi người nộp một bài, một câu hỏi và một biểu cảm. Presenter xem phân bố, giữ S4 để giải thích, đóng Q1, xác nhận Closed rồi mới mở Q2. Dùng các phiên mới cho hai fixture 12/20 sai và 0 bài. | Đếm đúng hai bài và phân bố từng câu. Q1 Closed khi Q2 Open, S4 tiếp tục hiển thị. Fixture 12/20 có tỷ lệ sai 60%. Lượt trống hiển thị 0. | TS-18 · Demo vòng phản hồi, thứ tự hai lượt và tổng hợp theo câu. |

**Các test phục vụ NFR.** TS-19 là bài tải và đo độ trễ bằng đồng hồ chung. TS-20 là kiểm tra thao tác thật, bàn phím, đọc màn hình và ma trận trình duyệt. TS-21 là diễn tập sao lưu/khôi phục DB và media vào môi trường trống. TS-22 là kiểm hợp đồng schema/fixture, kiểm log đã lọc và truy vết thao tác. Các mã TS là thiết kế kiểm thử, chưa phải kết quả chạy phần mềm.

**Thứ tự demo trên lớp.** Chuẩn bị slide bằng cả ba đường, dùng AI thật tạo, sửa và duyệt quiz. Mở Presenter, mở rộng ra Projector và mời hai điện thoại. Khi lớp ở S4, cho G1 xem lại S2, G2 theo trực tiếp, thử mở S5. Mở Q1, hai Guest nộp, làm mất ACK của G1, đóng Q1 rồi phát lại chính lần nộp đó. Chiếu phân bố sau lệnh công bố, nhận Q&A/Reactions, dừng giải thích ở S4 và dùng Q2 để hỏi lại. Khi báo cáo, chỉ vào con trỏ Live và slide đang đọc của G1, sau đó đối chiếu payload trên điện thoại với phần riêng trên laptop để giải thích hai quyết định kiến trúc P3 yêu cầu.

<a id="mvp"></a>

## 8. MVP, đề xuất sau MVP và câu hỏi mở

| Mốc | Phạm vi và điều kiện ra khỏi mốc |
|---|---|
| Lát cắt đầu tiên | Một bài chuẩn bị sẵn, Presenter, Projector và hai Guest. Chuyển, bỏ qua, xem lại, quay về, chặn đọc tương lai và phục hồi phiên. Dùng để phát hiện rủi ro đồng bộ sớm. |
| MVP bắt buộc để nghiệm thu cuối kỳ | Lát cắt trên cùng ba đường soạn bài, editor văn bản/ghi chú, AI thật và duyệt, PPTX cơ bản có thể sửa, quiz đủ vòng đời, chống trùng, Q&A, Reactions, quyền server và demo thiết bị thật. Hoàn thành hành vi P0 của FR-01–FR-13. |
| Hoàn thiện sau MVP | Danh sách/tổ chức nhiều bài, sắp xếp thuận tiện, đếm người đang kết nối (một participant nhiều tab tính một), thêm mẫu, cải thiện giữ ảnh/font PPTX, giao diện tối và chuyển động tùy chọn. Có thể làm sớm nếu vẫn đạt P0. |
| Ngoài phạm vi cuối kỳ | Đồng biên tập, mô phỏng toàn bộ PowerPoint, LMS/SSO toàn trường, sổ điểm định danh, ứng dụng di động native, đa nhà cung cấp AI và marketplace. |

| Vấn đề mở | Mặc định dùng để lập kế hoạch | Ai cần chốt, khi nào và tác động |
|---|---|---|
| MỞ-01 · Danh tính người học | Task 05.1 xác định bước chọn Sinh viên (MSSV và họ tên) hoặc Guest (tên hiển thị) trước khi vào phòng. Trong mỗi phiên, MSSV duy nhất giữa Sinh viên và tên hiển thị duy nhất giữa Guest. Máy chủ cấp participantId, chỉ cho khôi phục qua credential của người đã đăng ký. | Lát cắt roster chốt chế độ Sinh viên. Phiên gắn lớp lưu danh sách tại thời điểm mở. Sinh viên tự khai MSSV lúc tham gia lần đầu và dùng cookie để nối lại. Khi mất cookie, sinh viên liên hệ giảng viên. Guest hiện tham gia ẩn danh theo chính sách của phiên. Tên hiển thị của Guest vẫn là đề xuất UX. |
| MỞ-02 · Tải và hạ tầng lớp | Một backend, mục tiêu thử 50 Guest và các ngưỡng §6. | Nhóm hạ tầng cùng giảng viên trước chốt môi trường demo. Đo lại trên Wi-Fi, thiết bị và máy chủ thật. |
| MỞ-03 · Quyền gửi tài liệu tới AI | Một nhà cung cấp, chỉ gửi phần được chọn. Dùng bài tự soạn đã được phép cho demo. | Chủ dữ liệu và nhóm trước lần gọi thật. Chốt chính sách tài liệu được gửi, khóa, model, ngân sách và quota. |
| MỞ-04 · Tệp mẫu và độ trung thực PPTX | Ưu tiên chữ tiếng Việt, tiêu đề, bullet, thứ tự và cảnh báo theo slide. | Giảng viên cung cấp tệp PowerPoint điển hình trước chốt bộ fixture. Nếu cần bảng/SmartArt/ảnh đặc thù, bổ sung tiêu chí và dự toán. |
| MỞ-05 · Lưu dữ liệu và chính sách quiz | GT giữ lịch sử phiên 30 ngày, một đáp án/câu, một lần nộp, chỉ chiếu tổng hợp lên Projector. | Giảng viên/chủ vận hành trước đặc tả chi tiết dữ liệu và phát hành cho lớp. Chốt thời hạn, đối tượng được xem kết quả và chính sách đổi đáp án. |

**Đề xuất quyền công bố của Task 05.1.** Người duyệt xác nhận riêng việc cho học viên xem thống kê sau công bố, đáp án đúng, lựa chọn của chính mình và giải thích. Quyền này độc lập với việc Presenter chiếu một biểu đồ lên Projector. BR-08 và hợp đồng hiện hành ở Architecture §3 tiếp tục áp dụng cho đến khi cập nhật được duyệt. Settings hiển thị số danh tính hiện diện, gồm Host và người học, gộp các tab của cùng participantId và loại màn chiếu. Lịch sử cá nhân gắn với participantId và lượt Quiz. Tổng hợp đúng/sai chỉ dùng câu đã được phép xem kết quả.

<a id="truy-vet"></a>

## 9. Ma trận truy vết

Mỗi hàng dẫn từ nguồn đến tiêu chí và kịch bản thực hiện. Cùng số trong hai cột cuối biểu thị cặp AC/TS ở §7. Các kiểm thử phi chức năng bổ sung được nối trực tiếp ở §6.

| Nguồn | FR | Business Rule | Use Case | Acceptance Criteria | Test Scenario |
|---|---|---|---|---|---|
| P1, XN-A, PT F01 | FR-01 | BR-01, BR-02 | UC-01 | AC-01 | TS-01 |
| P1, P3, XN-A, PT F02 | FR-02 | BR-02, BR-11 | UC-02 | AC-02, AC-03, AC-07 | TS-02, TS-03, TS-07 |
| P1, P3, XN-A, PT F03 | FR-03 | BR-02, BR-11 | UC-01, UC-02 | AC-01, AC-02, AC-03 | TS-01, TS-02, TS-03 |
| P1, P3, XN-A, PT F04 | FR-04 | BR-02, BR-06, BR-11 | UC-04, UC-07 | AC-06, AC-07 | TS-06, TS-07 |
| P2, XN-B/D, PT F05 | FR-05 | BR-01, BR-02, BR-03, BR-13 | UC-05, UC-06, UC-10 | AC-08, AC-13, AC-17 | TS-08, TS-13, TS-17 |
| P2–P3, XN-B, PT F06 | FR-06 | BR-03, BR-06, BR-08, BR-09, BR-10, BR-13 | UC-05, UC-07, UC-09 | AC-08, AC-09, AC-17, AC-18 | TS-08, TS-09, TS-17, TS-18 |
| P2–P3, XN-C, PT F07 | FR-07 | BR-01, BR-05, BR-08, BR-09 | UC-05, UC-07, UC-09, UC-10 | AC-08, AC-10, AC-11, AC-14, AC-16 | TS-08, TS-10, TS-11, TS-14, TS-16 |
| P2–P3, XN-D, PT F08 | FR-08 | BR-01, BR-03, BR-04, BR-05 | UC-06, UC-10 | AC-08, AC-09, AC-10, AC-16 | TS-08, TS-09, TS-10, TS-16 |
| P1–P3, XN, PT F09 | FR-09 | BR-06, BR-07, BR-08 | UC-07, UC-08 | AC-11, AC-12, AC-13, AC-18 | TS-11, TS-12, TS-13, TS-18 |
| P2–P3, XN, PT F10 | FR-10 | BR-01, BR-09 | UC-09 | AC-10, AC-14 | TS-10, TS-14 |
| P2–P3, XN, PT F11 | FR-11 | BR-04, BR-10 | UC-09 | AC-15, AC-18 | TS-15, TS-18 |
| P2–P3, XN, PT F12 | FR-12 | BR-01, BR-03, BR-04, BR-05, BR-07, BR-13 | UC-05, UC-06, UC-08, UC-10 | AC-09, AC-10, AC-12, AC-16, AC-17 | TS-09, TS-10, TS-12, TS-16, TS-17 |
| P1, P3, XN-A, PT F02 | FR-13 | BR-02, BR-11, BR-12 | UC-03, UC-02, UC-04 | AC-04, AC-05, AC-06 | TS-04, TS-05, TS-06 |

Bốn nội dung demo trong PDF có kịch bản tương ứng cho đồng bộ (TS-09, TS-16), quyền (TS-10, TS-13), thu phản hồi (TS-11, TS-12, TS-14, TS-15, TS-18) và AI thật (TS-03, TS-06). Phần đối chiếu hai tài liệu, điểm và vấn đề còn lại nằm trong [đánh giá kỹ thuật](./02-Technical-Architecture-and-Reuse-Assessment.md#tham-dinh).

### 9.1 Từ use case đến sơ đồ và thành phần thực hiện

[D02 · Use Case Diagram](./diagrams/exports/D02-use-cases.svg) giữ nguyên 10 mã UC ở §5. Bảng dưới dẫn tới trang minh họa từng hành vi. Toàn bộ nguồn chỉnh sửa và các hình theo trang nằm trong [danh mục draw.io](./diagrams/DESIGN-GUIDELINES.md#danh-muc). Các thành phần trong cột cuối được định nghĩa ở [Architecture §1.3](./02-Technical-Architecture-and-Reuse-Assessment.md#lua-chon).

| Use case | Requirement ID | Hình dùng để đối chiếu | Thành phần chịu trách nhiệm |
|---|---|---|---|
| UC-01 · Chuẩn bị bài | FR-01, FR-03 | [D03 · Soạn bài](./diagrams/exports/D03-slide-authoring.svg), [D02 · Tác nhân](./diagrams/exports/D02-use-cases.svg), [D07B · Bài và revision](./diagrams/exports/D07B-authoring.svg) | Identity & Access, Authoring |
| UC-02 · Soạn slide với AI | FR-02, FR-03, FR-13 | [D03 · Ba đường soạn bài](./diagrams/exports/D03-slide-authoring.svg) | Authoring, AI & Import |
| UC-03 · Nhập PPTX | FR-13 | [D03 · Nhập tệp](./diagrams/exports/D03-slide-authoring.svg), [D08 · Parser](./diagrams/exports/D08-deployment.svg) | AI & Import, Authoring |
| UC-04 · Chuẩn bị quiz | FR-04, FR-13 | [D05 · Định nghĩa quiz](./diagrams/exports/D05-quiz-states.svg), [D07C · Nguồn của câu hỏi](./diagrams/exports/D07C-quiz-definition.svg) | Authoring, AI & Import, Interaction |
| UC-05 · Chiếu bài | FR-05, FR-06, FR-07, FR-12 | [D01 · Giao diện](./diagrams/exports/D01-system-architecture.svg), [D04 · Đổi slide](./diagrams/exports/D04-slide-synchronization.svg) | Session, Identity & Access, Socket.IO Gateway |
| UC-06 · Vào lớp và xem lại | FR-05, FR-08, FR-12 | [D04 · Review và Follow Live](./diagrams/exports/D04-slide-synchronization.svg), [D07D · Tập công bố](./diagrams/exports/D07D-session.svg) | Session, Role-specific DTO, Guest View |
| UC-07 · Điều hành quiz | FR-04, FR-06, FR-07, FR-09 | [D05 · Lượt quiz](./diagrams/exports/D05-quiz-states.svg), [D09B · Đóng trước](./diagrams/exports/D09B-close-before-submit.svg) | Interaction, Session, Role-specific DTO |
| UC-08 · Trả lời quiz | FR-09, FR-12 | [D09A · Nộp trước](./diagrams/exports/D09A-submit-before-close.svg), [D07E · Bài và đáp án đã chọn](./diagrams/exports/D07E-submission.svg) | Interaction, PostgreSQL, Socket.IO Gateway |
| UC-09 · Đặt câu hỏi và phản hồi | FR-06, FR-07, FR-10, FR-11 | [D07D · Câu hỏi, biểu cảm và slide](./diagrams/exports/D07D-session.svg), [D06 · Payload theo quyền](./diagrams/exports/D06-components.svg) | Interaction, Session, Role-specific DTO |
| UC-10 · Khôi phục và kết thúc | FR-05, FR-07, FR-08, FR-12 | [D06 · HTTP và gateway](./diagrams/exports/D06-components.svg), [D08 · Kết nối](./diagrams/exports/D08-deployment.svg) | Session, Identity & Access, Socket.IO Gateway |

## Bổ sung yêu cầu từ Cycles 1–7

Các hành vi dưới đây mở rộng FR/AC sẵn có. Nghiệm thu lớp thật và mục tiêu SRS vẫn dùng cùng tiêu chí đo.

| Truy vết | Hành vi cần giữ | Điều kiện kiểm |
|---|---|---|
| FR-02, AC-02/03 | Dán văn bản, preview với phong cách nội dung và chỉnh ghi chú, hoặc dùng AI trên một slide từ Editor. | Kiểm sửa hoặc hủy trước ghi, chênh lệch số slide, giới hạn provider và ghi chú riêng. |
| FR-03, AC-01/10 | Editor 2.0 có thao tác đối tượng trực tiếp, guide, bố cục sư phạm, mẫu toàn bài, fit ảnh và các hình mới; giữ ID, Undo và revision. | Kiểm đọc v1/v2/v3, sao chép Working, hiển thị giống nhau theo vai trò và qua nhiều viewport. |
| FR-04, AC-06/07 | Quiz 2–4 lựa chọn, nhân bản hoặc gợi ý câu tương tự. Xem lại nguồn, đáp án và trạng thái duyệt khi sửa slide. | Chặn đáp án ngoài chỉ mục và gợi ý thiếu nguồn. Quiz đang dạy giữ edition. Kiểm giới hạn thời gian và kết quả sau công bố. |
| FR-13, AC-04/05/06 | Cảnh báo PPTX tồn tại theo slide của revision; chỉ chủ bài đọc trong Editor. | Kiểm confirm, fork, xóa và không trả cảnh báo ở Projector/Guest. |
| NFR-02/03/04/07 | Reconnect theo snapshot, thu hồi kết nối khi quyền hết hạn, selector MSSV không nhập nhằng, feedback lớp và layout theo viewport. | Đo bằng suite HTTP, WS và trình duyệt. Ghi riêng đo thật trên thiết bị hoặc mạng lớp. |
