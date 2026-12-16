# Feature 003 · Quiz, kết quả và lịch sử

FR-04 được nối với Gemini tại mốc Feature 006. Editor, Dashboard và Presenter dùng chung Quiz Library để tạo đề xuất từ chữ trên slide nguồn và duyệt edition trước khi mở lượt. [Nghiệm thu thực tế](../009-product-acceptance/verification.md)
Hồ sơ tiếp sau `005-live-discussion` cho phần còn lại của Feature 003. FR-06/07/08/09, BR-02/03/04/06/07/08/13, AC-10–13/16–18. Task 05.1 UX-07/08/14/15 quy định màn học, quyền cá nhân và cảnh chiếu. Quyết định mới giữ điểm thưởng ngoài mọi thứ hạng.

- Giảng viên soạn Quiz bốn lựa chọn trong Editor hoặc thư viện Quiz của bài giảng. Mỗi câu có slide nguồn, đáp án, giải thích và trọng số. Thay đổi nội dung slide nguồn ở bản Working yêu cầu duyệt lại. Tạo Working từ Sealed sao chép câu hỏi thành bản nháp mới. Presenter dùng bộ đã duyệt thuộc đúng revision Sealed của phiên. Lượt đã mở giữ nội dung và cách chấm ban đầu.
- Host mở/đóng và công bố; người học đủ điều kiện làm bài một lần bằng danh tính của phiên. Deadline và thời điểm ghi nhận do PostgreSQL quyết định. Review, Focus và Chat đang mở nhận lời mời.
- Host theo dõi từng lượt và cả buổi, cấp điểm thưởng, chọn cảnh chiếu. Người học xem lịch sử của mình theo quyền công bố. Dashboard tra cứu phiên Active/Ended, lọc lớp và xuất Excel theo lớp/phiên/lượt.
- Đối chiếu D05, D07C/D07E và D09. Câu trả lời tham chiếu đúng câu và lựa chọn của phiên bản đã mở. Bảo toàn toàn bộ phiên trước migration.

## Bổ sung từ Cycles 1–7 · Biến thể câu hỏi và báo cáo

Quiz có từ hai đến bốn lựa chọn với đáp án trong số lựa chọn có thật. Có thể nhân bản bộ câu hỏi và xin Gemini gợi ý câu tương tự dựa trên slide nguồn; bản mới cần được duyệt. Khi nguồn đổi, báo trạng thái duyệt bị vô hiệu. Báo cáo và Excel giữ điểm, lịch sử, riêng tư và deadline máy chủ.
