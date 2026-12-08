# Orbit · Biên bản nghiệm thu kỹ thuật Feature 006

Các số liệu dưới đây thuộc đợt nghiệm thu kỹ thuật ban đầu. Đợt sửa UI/UX tiếp theo có ảnh Chrome, số đo trước/sau và buổi dạy DEV riêng. [Bàn giao sửa UI/UX](ui-remediation.md)

DEV chạy tại [localhost:4100](http://localhost:4100/) bằng `node scripts/local.mjs --no-seed`. API health trả `{"ok":true}`. Chrome đã đăng nhập qua form, đăng xuất, kiểm tra quyền đọc thư viện bị thu hồi rồi đăng nhập lại. Phiên thực hành đang mở tại slide 1. [Vào Presenter để thử ngay](http://localhost:4100/?s=78d022b9-7842-44d2-bd2a-8e50b83b1f71)

So khớp toàn bộ 568 dòng có trước đợt nghiệm thu bằng dấu băm từng dòng trên 38 bảng PostgreSQL. Sau khi thêm lớp, bài và hai phiên nghiệm thu, cả 568 dòng vẫn khớp. Schema DEV tiếp tục dùng bảy migration hiện có.

## Buổi dạy đã hoàn tất trên DEV

Bài **Orbit 006 · Quan sát bầu trời** có 7 slide trên cùng một bản Sealed. Lớp **Orbit 006 · Lớp nghiệm thu cuối** có 3 sinh viên mẫu. Hai sinh viên và một Guest đã tham gia buổi dạy bằng ba hồ sơ Chrome độc lập. [Editor](http://localhost:4100/editor/?deck=d96a8e9f-2fe4-4181-991d-b1499f9740cf) · [Kết quả buổi dạy đã kết thúc](http://localhost:4100/?section=results&session=71b90fd0-424d-4f2f-ae34-06ba0710f544)

| Bước | Kết quả quan sát |
| --- | --- |
| Chuẩn bị | Đăng nhập qua form, tạo lớp và import CSV có mã bắt đầu bằng số 0. Dashboard tạo 2 slide mẫu Hiện đại. Editor thêm 2 slide mẫu Học thuật, giữ tên bài, các slide cũ và ghi chú chưa lưu. Cả hai yêu cầu đều nhận HTTP 200 từ luồng Gemini thật. |
| PowerPoint | Import 3 slide 4:3 từ tệp PPTX. Preview đọc được chữ và ảnh, báo đối tượng chart trên trang 3. Giảng viên đổi tiêu đề trang đầu của PPTX, đưa trang đó lên vị trí 2, lưu và tải lại. |
| Quiz từ bài giảng | Giảng viên chọn hai slide nguồn, gồm một slide AI và một slide nhập từ PowerPoint. Gemini trả bản nháp 2 câu bằng tiếng Việt. Giảng viên đối chiếu nguồn, sửa điểm câu đầu thành 3, xem trước, lưu nháp và duyệt. Cả ba yêu cầu tới mô hình dùng `gemini-3.5-flash-lite`. |
| Trình chiếu | Preview và niêm phong trước khi mở phiên có lớp. Hai MSSV vào đúng danh tính, một Guest vào tự do. Người học và Projector theo đúng các trang Hiện đại, Học thuật và PowerPoint. Ảnh nhập tải thành công trên cả ba vai trò. Trang cuối chưa công bố trả 404 cho người học, Speaker Notes chỉ có trên phía giảng viên. |
| Tương tác | QR hiển thị trên Projector. Phòng có một tin công khai, một câu hỏi riêng và một trả lời riêng. Một emoji trên tin và một phản ứng nhanh được ghi nhận. Guest khác và Projector không nhận nội dung riêng. |
| Chốt buổi | Ba bài nộp, sáu câu trả lời, điểm tự động lần lượt **4/4, 1/4, 0/4**. Sinh viên thứ ba thuộc roster vắng mặt. Khoản thưởng 5 điểm được lưu riêng. Giảng viên công bố, chiếu đáp án, biểu đồ và Top 3/5, kết thúc phiên, mở lịch sử, tải và đọc lại Excel 6 sheet. |

DEV lưu 2 biên nhận nhập AI và 1 biên nhận nhập PPTX cho cùng revision. PostgreSQL xác nhận đúng 3 dòng roster snapshot, 4 slide đã công bố, 1 Quiz Published, 3 bài nộp và điểm thưởng. Bản kiểm tra đọc trong giao dịch read-only.

## Phần đã sửa

- Dashboard đã bỏ hai dòng tiêu đề phụ và khoảng trống phía trên. Nút đăng xuất ở vùng tài khoản gọi endpoint thu hồi phiên giảng viên. Chrome kiểm tra đăng xuất, tải lại và yêu cầu thư viện trả 401.
- Quiz Library trước đó chỉ hỗ trợ soạn thủ công. Đã nối yêu cầu FR-04 với trình gọi Gemini và quy trình Draft → Approved hiện có. Máy chủ kiểm chủ bài, revision, danh sách slide, đáp án và nguồn của từng câu. Có thể chọn một hoặc nhiều slide, kể cả slide PPTX. Khi đang sửa, phiên bản nguồn gắn với nội dung đã mở để phát hiện thay đổi từ tab khác.
- Editor có thể đưa chữ đang hiển thị trên slide được chọn vào ô yêu cầu AI, kể cả phần PPTX vừa sửa. Người dùng xem và sửa văn bản trước khi gửi. Bản Working lưu ID slide căn cứ. Sáu mẫu tiếp tục dùng chung cấu hình màu, font, vị trí, họa tiết và Shared Renderer. [Hợp đồng AI](../007-gemini-authoring/contracts/intake.md) · [Hợp đồng Quiz](../006-quiz-results/contracts/quiz.md)

## Hồi quy và tải lớp học

| Kiểm tra | Kết quả |
| --- | --- |
| Build | TypeScript cho Shared Renderer, NestJS và Next.js. Static export có đủ các đường vào Dashboard, Editor, Join, Guest và Projector. |
| Bộ hồi quy toàn hệ thống | Bản build bàn giao đạt **15/15 kịch bản Chrome**, **27/27 test Node**, **3/3 test Python**. Các kịch bản restart Nest độc lập xác nhận quyền, biên nhận, roster, Chat, deadline Quiz và tập công bố sau khi nối lại cùng PostgreSQL. |
| Hồi quy phần nguồn slide sau thay đổi cuối | Chạy lại suite `content` trên bundle cuối, gồm kiểu phản hồi Gemini không hợp lệ, phạm vi slide nguồn, phiên bản, bảo toàn thay đổi, chữ PowerPoint qua Editor, nghiệp vụ Quiz và một buổi dạy trong Chrome. Adapter Gemini phục vụ các ca lỗi có thể tái lập, còn kết quả nhà cung cấp thật nằm ở buổi DEV phía trên. |
| AI Template-first | Sáu mẫu được kiểm bằng cùng nội dung Gemini đã lưu qua Shared Renderer trong Chrome. Sáu nền khác nhau, có cả họa tiết vòng tròn và khối, các khung chữ đều vừa nội dung. Hai thiết kế Hiện đại và Học thuật được tạo, sửa, tải lại và chiếu trong cùng buổi DEV. Trên Chrome 1366×768, modal đo được 720×683 px, 3 cột × 2 hàng, không cuộn. |
| Giao diện | Chrome desktop 1366×768, 1440×900, 1920×1080, tablet 820×1180, điện thoại 390×844, 320×568 và 844×390 theo luồng phù hợp. Kiểm tra area trình chiếu, text/caret tiếng Việt, bàn phím, focus, thao tác kéo, thu phóng panel, kích thước slide, cuộn Guest và Presenter. |

Tải trên Windows, Intel Core i5-10400, 16 GiB RAM, PostgreSQL 18.7, Chrome 158.0.8127.88, mạng loopback. Một Presenter, một Projector và một Guest dùng DOM Chrome thật. 49 Guest khác dùng Socket.IO, đọc snapshot khi nhận sự kiện. Hai phía được đo bằng cùng đồng hồ của bộ điều khiển kiểm thử.

| Phép đo | Kết quả |
| --- | ---: |
| 50 danh tính vào phòng | 193 ms tổng |
| 100 lần đọc snapshot sau làm nóng | p95 **65 ms** |
| 100 lần chuyển slide đến DOM của Guest / Projector | p95 **117 / 70 ms** |
| 50 bài nộp và 50 lần gửi lại cùng yêu cầu | **50** biên nhận khác nhau, 341 ms tổng, p95 **304 ms** mỗi cặp |
| Hai lượt riêng, 100 cặp nộp trùng cạnh tranh với lệnh đóng | 50 cặp được nhận, 50 cặp bị từ chối khi đóng. Tổng thống kê từng câu khớp biên nhận. |
| 20 lần nối lại Socket.IO | 20/20 nhận lại đúng slide hiện hành. 0 lỗi máy chủ hoặc trình duyệt ngoài các phản hồi được kiểm có chủ đích. |

Để chạy lại từ bản đã build trong workspace, `node scripts/verify.mjs` chạy hồi quy toàn hệ thống và `node scripts/verify.mjs classroom-load` đo tải. Cả hai script tự tạo cụm PostgreSQL kiểm thử ở cổng riêng. Để mở lại DEV với cụm dữ liệu hiện có, dùng `node scripts/local.mjs --no-seed`.

## Kiểm chứng trực tiếp

Trên máy DEV, mở Dashboard ở `http://localhost:4100/`. Email giảng viên là `DEMO_EMAIL`. Lấy mật khẩu ở biến `DEMO_PASSWORD` trong `.env` của workspace.

1. Dùng hai hồ sơ trình duyệt riêng và chọn Sinh viên với MSSV `00090601` hoặc `00090602`. Một hồ sơ khác chọn Guest. MSSV `00090603` minh họa hàng chưa nộp trong báo cáo cũ.
2. Ở Presenter, chuyển tới slide 2 để công bố đủ nguồn rồi mở **Orbit 006 · Quiz quan sát bầu trời**. Có thể mở Chat, Hỏi riêng, QR, xem lại và trở về LIVE trước khi nộp.
3. Đóng Quiz, công bố, chiếu biểu đồ hoặc Top, kết thúc phiên rồi vào **Lịch sử → Xem chi tiết → Export Excel**. Buổi đã hoàn tất ở đầu biên bản là dữ liệu đối chiếu.

Điện thoại Android/iOS, bàn phím tiếng Việt và máy chiếu vật lý cần nghiệm thu tại lớp. Origin người học trên bản DEV trỏ về loopback của máy đang chạy Orbit. Để quét QR từ điện thoại thật, đặt origin người học và địa chỉ lắng nghe phù hợp với mạng lớp. Các số đo tải ở trên là trên một máy. Thử Wi-Fi liên tục 30 phút, thử với 5 người dùng lần đầu và diễn tập phục hồi bản sao lưu vẫn là các phép thử thực địa riêng.

Trên điện thoại, thiết kế Task 05.1 dành Join, Guest và Quiz cho người học. Dashboard giảng viên hiển thị **Mở trên máy tính** ở màn hình hẹp. Giảng viên vẫn có thể đăng xuất ở màn hình này.
