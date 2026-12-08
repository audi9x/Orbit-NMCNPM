import { escape } from './model.js'
import { icon } from './icons.js'
import {
  makeDeck,
  workspace,
  updateWorkspace,
  saveDeck,
  route,
  demoStudents,
  renderSlide
} from './product-data.js'
const p = new URLSearchParams(location.search),
  view = p.get('view')
const flow = {
  step: 'input',
  source: 'topic',
  title: '',
  objective: '',
  instructions: '',
  sourceText: '',
  count: 5,
  file: null,
  status: '',
  error: '',
  scenario: 'valid',
  draft: null,
  group: p.get('class') || 'k24'
}
function field(label, name, value, area = false, required = false) {
  return `<label>${label}<${area ? 'textarea' : 'input'} name="${name}" ${required ? 'required' : ''} ${area ? 'rows="3"' : `value="${escape(value)}" maxlength="120"`}>${area ? escape(value) + '</textarea>' : ''}</label>`
}
function stages(labels, at) {
  return `<ol class="flow-stages">${labels.map((x, i) => `<li class="${i === at ? 'now' : i < at ? 'complete' : ''}"><b>${i < at ? '✓' : i + 1}</b>${x}</li>`).join('')}</ol>`
}
function busy() {
  return `<section class="flow-card p-state" role="status"><i class="spinner"></i><h2>${escape(flow.status)}</h2><p>Dữ liệu mô phỏng tại bộ duyệt UX.</p></section>`
}
function wait(status, next, api) {
  flow.step = 'busy'
  flow.status = status
  api.render()
  setTimeout(() => {
    flow.step = next
    api.render()
  }, 430)
}
function makeAI() {
  const source =
      flow.source === 'source'
        ? flow.sourceText.trim().split(/\n+/).filter(Boolean)
        : [],
    topic = flow.source === 'source' ? source[0]?.slice(0, 85) : flow.title
  const parts = [
    'Mục tiêu và câu hỏi',
    'Khái niệm chính',
    'Ví dụ minh họa',
    'Thảo luận nhóm',
    'Tổng kết'
  ]
  const outline = Array.from({ length: flow.count }, (_, i) => ({
    title:
      source[i]?.slice(0, 85) ||
      (i === 0 ? topic : parts[(i - 1) % parts.length]),
    body:
      source[i + 1] ||
      [
        flow.objective,
        flow.instructions,
        'Đặt câu hỏi để kết nối nội dung với trải nghiệm trong lớp.'
      ][i % 3] ||
      'Tìm ý chính và nêu một ví dụ.'
  }))
  return makeDeck(
    topic || 'Bài giảng từ đề cương',
    flow.count,
    'waves',
    outline
  )
}
function ai(api) {
  const { button } = api
  if (flow.step === 'busy') return busy()
  if (flow.step === 'error')
    return `<section class="flow-card p-state" role="alert">${icon('help')}<h2>Chưa tạo được bản nháp</h2><p>Yêu cầu của bạn đã được giữ lại.</p>${button('retry-ai', 'Thử lại', 'radio', 'btn primary')} ${button('back-input', 'Sửa yêu cầu')}</section>`
  if (flow.step === 'draft')
    return `<div class="flow-card"><div class="row-between"><h2>Bản nháp đề xuất</h2><span class="p-badge working">${flow.draft.slides.length} slide</span></div><p>Chỉnh đề cương trước khi tạo bài giảng trong thư viện.</p><div class="ai-outline">${flow.draft.slides.map((s, i) => `<div><b>${String(i + 1).padStart(2, '0')}</b><label>Tiêu đề slide ${i + 1}<input data-outline="${i}" value="${escape(s.title)}"></label><label>Nội dung<textarea data-body="${i}" rows="2">${escape(s.elements[0].text)}</textarea></label></div>`).join('')}</div><div class="p-actions">${button('back-input', 'Sửa yêu cầu')}${button('accept-draft', 'Chấp nhận và mở Editor', 'check', 'btn primary')}</div></div>`
  return `<section class="flow-card"><div class="p-tabs">${button('source-topic', 'Từ chủ đề', '', 'tab ' + (flow.source === 'topic' ? 'active' : ''))}${button('source-text', 'Từ đề cương', '', 'tab ' + (flow.source === 'source' ? 'active' : ''))}</div><form id="ai-input" class="p-form">${flow.source === 'topic' ? field('Chủ đề bài giảng', 'title', flow.title, false, true) + field('Mục tiêu học tập', 'objective', flow.objective, true, true) + field('Hướng dẫn bổ sung', 'instructions', flow.instructions, true) : field('Nội dung hoặc đề cương', 'sourceText', flow.sourceText, true, true)}<label>Số slide dự kiến<input name="count" type="number" min="2" max="20" value="${flow.count}" required></label><div class="p-actions"><button class="btn primary">${icon('spark')} Tạo bản nháp</button><label class="check-line"><input name="failure" type="checkbox"> Mô phỏng lỗi tạo</label></div></form></section>`
}
const group = () =>
  workspace().classes.find((g) => g.id === flow.group) || workspace().classes[0]
function fileZone(excel) {
  const ext = excel ? '.xlsx,.csv' : '.pptx'
  return `<div class="drop-zone" data-drop-zone><div>${icon('layers')}</div><h3>${flow.file ? escape(flow.file.name) : 'Kéo và thả tệp vào đây'}</h3><p>${flow.file ? `${(flow.file.size / 1024).toFixed(1)} KB · ` : ''}${ext.split(',').join(' hoặc ')}</p><label class="btn">Chọn tệp<input type="file" data-file accept="${ext}"></label><button class="textbtn" data-cmd="sample-file">Dùng tệp mẫu${excel ? ' 50 sinh viên' : ''}</button></div><small class="fixture-note">Bản UX chỉ đọc tên và dung lượng tệp. Nội dung xem trước dùng dữ liệu mẫu.</small>`
}
const scenarios = {
  valid: 'Tệp hợp lệ',
  columns: 'Thiếu cột Họ tên',
  duplicate: 'Trùng MSSV trong tệp',
  invalid: 'Dòng thiếu thông tin',
  existing: 'Trùng danh sách hiện tại'
}
function inspectRows() {
  let raw = demoStudents(),
    seen = new Set(),
    existing = new Set(group().students.map((x) => x.code))
  if (flow.scenario === 'columns') return { missing: true, rows: [], valid: [] }
  if (flow.scenario === 'duplicate') raw[1] = { ...raw[1], code: raw[0].code }
  if (flow.scenario === 'invalid') raw[2].name = ''
  if (flow.scenario === 'existing' && group().students.length)
    raw[0] = { ...group().students[0] }
  return {
    rows: raw.map((s) => {
      const problem =
        !s.code || !s.name
          ? 'Thiếu MSSV hoặc họ tên'
          : seen.has(s.code)
            ? 'Trùng MSSV trong tệp'
            : existing.has(s.code)
              ? 'Đã có trong lớp'
              : ''
      seen.add(s.code)
      return { ...s, problem }
    })
  }
}
function classicFile(excel, api) {
  const { button } = api
  if (flow.step === 'busy') return busy()
  if (flow.step === 'success')
    return `<section class="flow-card p-state">${icon('check')}<h2>Đã bổ sung ${flow.added} sinh viên</h2><p>${escape(group().name)} · ${group().students.length} sinh viên</p>${api.link('roster', 'Xem danh sách lớp', 'people', { class: group().id }, 'btn primary')}</section>`
  if (flow.step === 'input')
    return `<section class="flow-card"><h2>${excel ? 'Danh sách sinh viên' : 'Tệp PowerPoint'}</h2>${
      excel
        ? `<label class="p-label">Lớp nhận dữ liệu<select id="import-class">${workspace()
            .classes.map(
              (g) =>
                `<option value="${g.id}" ${g.id === group().id ? 'selected' : ''}>${escape(g.name)}</option>`
            )
            .join('')}</select></label>`
        : ''
    }${fileZone(excel)}${flow.error ? `<p role="alert" class="error">${escape(flow.error)}</p>` : ''}${
      excel
        ? `<p><b>Cột bắt buộc</b> · MSSV, Họ tên<br><small>Lớp, Email và thông tin khác có thể để trống.</small></p><label class="p-label">Dữ liệu minh họa<select id="sample-scenario">${Object.entries(
            scenarios
          )
            .map(
              ([k, v]) =>
                `<option value="${k}" ${flow.scenario === k ? 'selected' : ''}>${v}</option>`
            )
            .join('')}</select></label>`
        : ''
    }<div class="p-actions"><button class="btn primary" data-cmd="analyze-file" ${flow.file ? '' : 'disabled'}>${excel ? 'Xem trước danh sách' : 'Tải lên và phân tích'} ${icon('arrow')}</button></div></section>`
  if (excel) {
    const data = inspectRows(),
      valid = data.rows.filter((x) => !x.problem),
      bad = data.rows.length - valid.length,
      checked = flow.step === 'checked'
    return `<section class="flow-card"><div class="row-between"><h2>${checked ? 'Kết quả kiểm tra' : 'Xem trước danh sách'}</h2><small>${escape(flow.file.name)}</small></div>${data.missing ? '<p class="error" role="alert">Thiếu cột bắt buộc Họ tên. Chọn lại tệp có MSSV và Họ tên.</p>' : `<p>${data.rows.length} dòng · ${checked ? `${valid.length} hợp lệ · ${bad} dòng bỏ qua` : 'Kiểm tra để nhận diện dòng lỗi và MSSV đã có.'}</p><div class="table-scroll import-rows"><table class="p-table"><thead><tr><th>Dòng</th><th>MSSV</th><th>Họ tên</th><th>${checked ? 'Kiểm tra' : 'Lớp'}</th></tr></thead><tbody>${data.rows.map((r, i) => `<tr><td>${i + 2}</td><td>${escape(r.code)}</td><td>${escape(r.name) || '—'}</td><td class="${checked && r.problem ? 'error' : ''}">${checked ? r.problem || 'Hợp lệ' : escape(group().name)}</td></tr>`).join('')}</tbody></table></div>`}
 <div class="p-actions">${button('back-input', 'Chọn lại tệp')}${data.missing ? '' : checked ? `<button class="btn primary" data-cmd="confirm-import" ${valid.length ? '' : 'disabled'}>Xác nhận thêm ${valid.length} sinh viên</button>` : button('validate', 'Kiểm tra dữ liệu', 'check', 'btn primary')}</div></section>`
  }
  const d = flow.draft
  return `<section class="flow-card"><div class="row-between"><h2>${flow.step === 'converted' ? 'Kết quả chuyển đổi' : 'Xem trước PowerPoint'}</h2><small>${escape(flow.file.name)}</small></div><div class="import-previews">${d.slides.map((s, i) => `<div>${renderSlide(d, i)}<strong>Slide ${i + 1}</strong><small>${['Văn bản · sửa được', 'Sơ đồ phức tạp · ảnh tĩnh', 'Hiệu ứng động · bỏ qua'][i]}</small></div>`).join('')}</div><p class="warning-note">SmartArt minh họa được chuyển thành ảnh. Hiệu ứng chuyển cảnh sẽ bị bỏ qua.</p><div class="p-actions">${button('back-input', 'Chọn lại tệp')}${flow.step === 'converted' ? button('accept-draft', 'Xác nhận tạo và mở Editor', 'check', 'btn primary') : button('convert', 'Chuyển đổi', 'layers', 'btn primary')}</div></section>`
}
function flowPage(v, api) {
  const excel = v === 'excel',
    isAi = v === 'ai',
    titles = {
      ai: 'Tạo bài giảng bằng AI',
      pptx: 'Import PowerPoint',
      excel: 'Import danh sách lớp'
    }
  const labels = isAi
    ? ['Yêu cầu', 'Bản nháp', 'Editor']
    : excel
      ? ['Chọn tệp', 'Xem trước', 'Kiểm tra', 'Xác nhận']
      : ['Tệp nguồn', 'Phân tích', 'Chuyển đổi', 'Editor']
  const at = ['input', 'error'].includes(flow.step)
    ? 0
    : ['draft', 'preview', 'busy'].includes(flow.step)
      ? 1
      : flow.step === 'success'
        ? 3
        : 2
  return (
    api.heading(
      titles[v] + (p.get('target') ? ' · Thêm slide' : ''),
      excel ? 'Lớp học / Import' : 'Thư viện / Tạo bài giảng',
      api.link(excel ? 'classes' : 'dashboard', 'Quay lại', 'back')
    ) +
    `<div class="flow-wrap">${stages(labels, at)}${isAi ? ai(api) : classicFile(excel, api)}</div>`
  )
}
function setFile(file, api) {
  if (!file) return
  const ok = (view === 'excel' ? /\.(csv|xlsx)$/i : /\.pptx$/i).test(file.name)
  flow.error = ok
    ? ''
    : `Định dạng không phù hợp. Chọn ${view === 'excel' ? '.xlsx hoặc .csv' : '.pptx'}.`
  flow.file = ok ? { name: file.name, size: file.size } : null
  api.render()
}
function flowAction(cmd, id, api) {
  if (cmd === 'source-topic' || cmd === 'source-text')
    flow.source = cmd === 'source-topic' ? 'topic' : 'source'
  else if (cmd === 'back-input') {
    flow.step = 'input'
    flow.error = ''
  } else if (cmd === 'sample-file') {
    setFile(
      {
        name:
          view === 'excel'
            ? 'Danh-sach-50-sinh-vien.xlsx'
            : 'Anh-sang-va-quang-pho.pptx',
        size: view === 'excel' ? 24576 : 1585152
      },
      api
    )
    return true
  } else if (cmd === 'retry-ai') {
    flow.draft = makeAI()
    wait('Đang tạo đề cương…', 'draft', api)
    return true
  } else if (cmd === 'analyze-file' && flow.file) {
    if (view !== 'excel') {
      flow.draft = makeDeck(
        flow.file.name.replace(/\.pptx$/i, ''),
        3,
        'spectrum',
        [
          { title: 'Ánh sáng và quang phổ' },
          { title: 'Quan sát phổ màu' },
          { title: 'Thảo luận trong lớp' }
        ]
      )
      flow.draft.slides[1].elements.push({
        ...flow.draft.slides[1].elements[0],
        id: 'raster-preview',
        type: 'image',
        asset: 'stars',
        frame: { x: 69, y: 40, w: 22, h: 32 }
      })
      flow.step = 'busy'
      flow.status = 'Đang tải tệp mẫu…'
      api.render()
      setTimeout(() => wait('Đang phân tích các slide…', 'preview', api), 400)
    } else wait('Đang đọc bảng mẫu…', 'preview', api)
    return true
  } else if (cmd === 'validate') flow.step = 'checked'
  else if (cmd === 'confirm-import' && flow.step === 'checked') {
    const g = group(),
      rows = inspectRows().rows.filter((r) => !r.problem)
    flow.added = rows.length
    updateWorkspace((d) =>
      d.classes
        .find((x) => x.id === g.id)
        .students.push(...rows.map(({ problem, ...x }) => x))
    )
    flow.step = 'success'
  } else if (cmd === 'convert') {
    wait('Đang chuyển sang Slide JSON…', 'converted', api)
    return true
  } else if (cmd === 'accept-draft' && flow.draft) {
    const targetId = p.get('target'),
      deck = targetId
        ? workspace().decks.find((x) => x.id === targetId)
        : flow.draft
    if (!deck || deck.status !== 'Working') {
      api.notify('Bản đích đã thay đổi. Vui lòng chọn lại bản Working.')
      return true
    }
    if (targetId) deck.slides.push(...flow.draft.slides)
    saveDeck(deck)
    api.go(
      route('editor', {
        deck: deck.id,
        slide: targetId ? deck.slides.length - flow.draft.slides.length + 1 : 1
      })
    )
    return true
  } else return false
  api.render()
  return true
}
function flowEvent(e, api) {
  const t = e.target
  if (e.type === 'dragover' && t.closest('[data-drop-zone]')) e.preventDefault()
  if (e.type === 'drop' && t.closest('[data-drop-zone]')) {
    e.preventDefault()
    setFile(e.dataTransfer.files[0], api)
  }
  if (e.type === 'change' && t.matches('[data-file]')) setFile(t.files[0], api)
  if (e.type === 'change' && t.id === 'sample-scenario') flow.scenario = t.value
  if (e.type === 'change' && t.id === 'import-class') flow.group = t.value
  if (e.type === 'input' && t.dataset.outline != null)
    flow.draft.slides[Number(t.dataset.outline)].title = t.value
  if (e.type === 'input' && t.dataset.body != null)
    flow.draft.slides[Number(t.dataset.body)].elements[0].text = t.value
  if (e.type === 'input' && t.closest('#ai-input') && t.name in flow)
    flow[t.name] = t.name === 'count' ? Number(t.value) : t.value
  if (e.type === 'submit' && t.id === 'ai-input') {
    e.preventDefault()
    const values = new FormData(t)
    if (
      (flow.source === 'topic' &&
        (!flow.title.trim() || !flow.objective.trim())) ||
      (flow.source === 'source' && !flow.sourceText.trim())
    )
      return
    flow.draft = makeAI()
    wait('Đang tạo đề cương…', values.has('failure') ? 'error' : 'draft', api)
  }
}
// Deep links for review open the same components as the interactive wizard.
if (view === 'ai' && p.get('stage') === 'draft') {
  Object.assign(flow, {
    title: 'Sóng và sự giao thoa',
    objective: 'Giải thích hiện tượng giao thoa từ hai nguồn sóng.',
    step: 'draft'
  })
  flow.draft = makeAI()
}
if (view === 'pptx' && p.get('stage') === 'preview') {
  flow.file = { name: 'Quang-pho.pptx', size: 1585152 }
  flow.draft = makeDeck('Ánh sáng và quang phổ', 3, 'spectrum')
  flow.step = 'preview'
}
if (view === 'excel' && p.get('stage') === 'checked') {
  Object.assign(flow, {
    file: { name: 'Danh-sach-lop.xlsx', size: 24576 },
    group: 'k25',
    step: 'checked',
    scenario: 'invalid'
  })
}
export { flowPage, flowAction, flowEvent }
