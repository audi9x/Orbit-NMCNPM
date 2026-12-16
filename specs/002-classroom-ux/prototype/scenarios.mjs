const groups = [
  'Giảng viên',
  'Sinh viên · Desktop',
  'Sinh viên · Mobile',
  'Projector'
]
const wide = [1440, 900],
  laptop = [1366, 768],
  phone = [390, 844],
  narrow = [320, 568],
  land = [844, 390]
const items = [
  [0, '01-login', 'Login giảng viên', 'login', wide],
  [0, 'p-dashboard', 'Thư viện bài giảng', 'dashboard', laptop],
  [
    0,
    'p-desktop-wide',
    'Thư viện · Desktop 1920 × 1080',
    'dashboard',
    [1920, 1080]
  ],
  [0, 'p-editor', 'Slide Editor · Working', 'editor&deck=waves', laptop],
  [0, 'p-ai', 'Đề cương AI chờ duyệt', 'ai&stage=draft', wide],
  [0, 'p-pptx', 'Xem trước PowerPoint', 'pptx&stage=preview', wide],
  [0, 'p-classes', 'Quản lý lớp', 'classes', laptop],
  [0, 'p-roster', 'Danh sách sinh viên', 'roster&class=k24', wide],
  [0, 'p-excel', 'Kiểm tra danh sách nhập', 'excel&stage=checked', laptop],
  [0, 'p-presenter', 'Bàn điều khiển Presenter', 'presenter', laptop],
  [0, 'p-host-chat', 'Quản lý Chat', 'presenter&panel=chat', wide],
  [0, 'p-host-quiz', 'Điều khiển Quiz', 'presenter&panel=quiz', wide],
  [0, 'p-report', 'Thống kê theo Quiz', 'results', wide],
  [0, 'p-whole', 'Điểm và thứ hạng cả buổi', 'results&mode=all', laptop],
  [0, 'p-sessions', 'Lịch sử phiên', 'sessions', laptop],
  [1, 'p-guest', 'Follow Live · 5 số slide', 'guest', wide],
  [1, 'p-chat', 'Chat phòng', 'guest-qa', laptop],
  [1, 'p-private', 'Hỏi riêng', 'private', wide],
  [1, 'p-focus', 'Focus và điều hướng', 'focus', wide, 'reveal'],
  [2, 'p-join', 'Join bằng MSSV', 'join&session=demo-join-k24', phone],
  [2, 'p-guest-join', 'Join dạng Guest', 'join&as=guest', phone],
  [2, 'p-mobile', 'Guest · Follow Live', 'mobile-live', phone],
  [2, 'p-review', 'Review · 320 × 568', 'mobile-review', narrow],
  [2, 'p-landscape', 'Guest ngang', 'mobile-live', land],
  [2, 'p-mobile-chat', 'Chat dạng sheet', 'guest-qa', phone],
  [2, 'p-settings', 'Settings', 'settings', phone],
  [2, 'p-room', 'QR và link tham gia', 'room-info', phone],
  [2, 'p-members', 'Danh sách thành viên', 'members', phone],
  [2, 'p-quiz', 'Quiz trực tiếp', 'quiz', phone],
  [2, 'p-personal', 'Quiz đã làm', 'history&round=archive', phone],
  [2, 'p-mobile-focus', 'Focus ngang', 'mobile-focus', land],
  [3, 'p-screen', 'Chiếu slide', 'projector&example=slide', wide],
  [3, 'p-qr', 'Chiếu QR', 'projector&example=invitation', wide],
  [3, 'p-prompt', 'Chiếu câu hỏi', 'projector&example=prompt', wide],
  [3, 'p-answer', 'Chiếu đáp án', 'projector&example=answer', wide],
  [3, 'p-graph', 'Chiếu thống kê', 'projector&example=result', wide],
  [3, 'p-top', 'Chiếu Top 3', 'projector&example=top', wide],
  [3, 'p-quiz-open', 'Thông báo Quiz', 'projector&example=quiz', wide],
  [3, 'p-ended', 'Kết thúc phiên', 'projector&state=ended', wide]
]
const scenarios = items.map(([group, id, title, route, size, step]) => ({
  group: groups[group],
  id,
  title,
  route,
  size,
  step
}))
function previewLink({ route, size: [width, height] }) {
  return width <= 844
    ? `device.html?view=${route}&size=${width}x${height}`
    : `./?view=${route}`
}
export { groups, scenarios, previewLink }
