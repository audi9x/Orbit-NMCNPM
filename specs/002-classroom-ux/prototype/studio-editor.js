import { icon } from './icons.js'
import { escape } from './model.js'
import {
  workspace,
  copy,
  uid,
  makeSlide,
  element,
  saveDeck,
  themes,
  route,
  badge,
  renderSlide
} from './product-data.js'
let deck,
  at = 0,
  selected = '',
  saved = '',
  undo = [],
  redo = [],
  left = true,
  right = true
let textEdit = null
const current = () => deck.slides[at],
  object = () => current().elements.find((e) => e.id === selected)
const editorDirty = () => !!deck && saved !== JSON.stringify(deck)
const snapshot = () => ({ deck: copy(deck), at, selected })
function remember(before = snapshot()) {
  undo.push(before)
  if (undo.length > 60) undo.shift()
  redo = []
}
function recover(from, to) {
  if (!from.length) return
  to.push(snapshot())
  ;({ deck, at, selected } = from.pop())
}
function persist() {
  saveDeck(deck)
  saved = JSON.stringify(deck)
}
function initEditor(api) {
  const data = workspace(),
    id = new URLSearchParams(location.search).get('deck')
  deck = copy(
    data.decks.find((d) => d.id === id) ||
      data.decks.find((d) => d.status === 'Working') ||
      data.decks[0]
  )
  at = Math.max(
    0,
    Math.min(
      deck.slides.length - 1,
      Number(new URLSearchParams(location.search).get('slide') || 1) - 1
    )
  )
  saved = JSON.stringify(deck)
  selected = current().elements[0]?.id || ''
  window.addEventListener('beforeunload', (e) => {
    if (editorDirty()) {
      e.preventDefault()
      e.returnValue = ''
    }
  })
  document.addEventListener('keydown', (e) => {
    if (
      document.querySelector('dialog').open ||
      e.isComposing ||
      e.keyCode === 229
    )
      return
    if (e.key === 'Escape' && textEdit) {
      e.preventDefault()
      const box = textEdit.box
      finishTextEdit()
      box.focus({ preventScroll: true })
      return
    }
    if (
      e.key === 'Delete' &&
      !e.repeat &&
      e.target.matches('.canvas-wrap [data-object].is-selected')
    ) {
      e.preventDefault()
      editorAction('del-object', '', api)
      return
    }
    if (
      (e.ctrlKey || e.metaKey) &&
      ['z', 'y', 's'].includes(e.key.toLowerCase())
    ) {
      e.preventDefault()
      editorAction(
        e.key.toLowerCase() === 's'
          ? 'save'
          : e.key.toLowerCase() === 'y' || e.shiftKey
            ? 'redo'
            : 'undo',
        '',
        api
      )
    }
  })
}
const option = (v, txt, current) =>
  `<option value="${v}" ${v === current ? 'selected' : ''}>${txt}</option>`
const btn = (cmd, label, i, disabled = false) =>
  `<button type="button" class="btn" data-cmd="${cmd}" ${disabled ? 'disabled' : ''}>${i ? icon(i) : ''}${label}</button>`
function propertiesPanel(button) {
  const slide = current(),
    el = object(),
    working = deck.status === 'Working'
  const numbers = (field, label, min, max, val) =>
    `<label>${label}<input type="number" data-prop="${field}" min="${min}" max="${max}" value="${Math.round(val)}"></label>`
  return `<aside class="editor-properties"><div class="row-between"><h2>Thuộc tính</h2>${button('right', '›', '', 'mini-btn')}</div><fieldset ${working ? '' : 'disabled'}><label>Tên bài giảng<input data-field="title" value="${escape(deck.title)}" maxlength="90"></label><label>Tiêu đề slide<input data-field="slide-title" value="${escape(slide.title)}" maxlength="100"></label><div class="prop-pair"><label>Bố cục<select data-field="layout">${option('title', 'Tiêu đề', slide.layout)}${option('content', 'Nội dung', slide.layout)}</select></label><label>Chủ đề<select data-field="theme">${Object.entries(
    themes
  )
    .map(([k, v]) => option(k, v[0], deck.theme))
    .join('')}</select></label></div>
 ${
   el
     ? `<hr><h3>${{ paragraph: 'Văn bản', image: 'Hình ảnh', shape: 'Hình khối' }[el.type]}</h3>${el.type === 'paragraph' ? `<label>Nội dung<textarea data-prop="text" rows="3">\n${escape(el.text)}</textarea></label><div class="prop-pair"><label>Font<select data-prop="font">${option('sans-serif', 'Sans serif', el.font)}${option('serif', 'Serif', el.font)}</select></label><label>Cỡ chữ<input type="number" data-prop="size" value="${el.size}" min="1" max="12" step=".1"></label></div><div class="prop-pair"><label>Màu chữ<input type="color" data-prop="color" value="${el.color}"></label><label>Căn lề<select data-prop="align">${['left', 'center', 'right'].map((v, i) => option(v, ['Trái', 'Giữa', 'Phải'][i], el.align)).join('')}</select></label></div>` : el.type === 'image' ? `<label>Thay ảnh<select data-prop="asset">${option('saturn', 'Ảnh Sao Thổ', el.asset)}${option('stars', 'Bầu trời sao', el.asset)}</select></label>` : `<div class="prop-pair"><label>Hình<select data-prop="shape">${option('circle', 'Tròn', el.shape)}${option('box', 'Chữ nhật', el.shape)}</select></label><label>Màu<input data-prop="color" type="color" value="${el.color}"></label></div>`}
 <div class="prop-pair">${numbers('x', 'X (%)', 0, 96, el.frame.x)}${numbers('y', 'Y (%)', 0, 96, el.frame.y)}${numbers('w', 'Rộng (%)', 4, 100, el.frame.w)}${numbers('h', 'Cao (%)', 4, 100, el.frame.h)}</div>${btn('del-object', 'Xóa đối tượng', 'close')}</fieldset>`
     : '<p>Chọn đối tượng trên canvas để chỉnh sửa.</p></fieldset>'
 }</aside>`
}
function editorPage(api) {
  const { button } = api,
    slide = current(),
    working = deck.status === 'Working'
  const panel = right ? propertiesPanel(button) : ''
  return `<main class="editor-shell"><header class="editor-header">${button('library', 'Thư viện', 'back')}<div class="editor-title"><b>${escape(deck.title)}</b><small>${editorDirty() ? 'Có thay đổi chưa lưu' : `Phiên bản ${deck.version}`}</small></div>${badge(deck.status)}<span class="spacer"></span>${btn('undo', 'Hoàn tác', 'back', !undo.length || !working)}${btn('redo', 'Làm lại', 'arrow', !redo.length || !working)}${button('preview', 'Preview', 'eye')}${working ? button('save', 'Lưu', 'check') + button('seal', 'Niêm phong', 'lock', 'btn primary') : button('working-copy', 'Tạo bản Working', 'copy') + button('present', 'Trình chiếu', 'slides', 'btn primary')}</header>
 <div class="editor-grid ${left ? '' : 'left-closed'} ${right ? '' : 'right-closed'}">${left ? `<aside class="editor-list"><div class="row-between"><h2>Slide <small>${deck.slides.length}</small></h2>${button('left', '‹', '', 'mini-btn')}</div><div class="thumb-stack">${deck.slides.map((x, i) => `<button draggable="false" class="thumb-item ${i === at ? 'current' : ''}" data-cmd="select-slide" data-id="${i}"><span>${String(i + 1).padStart(2, '0')}</span><div>${renderSlide(deck, i)}</div></button>`).join('')}</div><div class="thumb-tools">${btn('add-slide', 'Thêm', 'plus', !working)}${btn('duplicate', 'Nhân bản', 'copy', !working)}${btn('remove', 'Xóa', 'close', !working || deck.slides.length === 1)}${btn('up', 'Lên', '', !working || at === 0)}${btn('down', 'Xuống', '', !working || at === deck.slides.length - 1)}</div></aside>` : ''}
 <section class="editor-work"><div class="editor-tools">${left ? '' : button('left', 'Dàn ý', 'layers')}${right ? '' : button('right', 'Thuộc tính', 'panel')}${btn('add-text', 'Văn bản', 'notes', !working)}${btn('add-image', 'Ảnh', 'eye', !working)}${btn('add-shape', 'Hình khối', 'grid', !working)}${working ? btn('sources', 'Nhập nội dung', 'layers') : ''}<span>16:9</span></div><div class="canvas-wrap">${renderSlide(deck, at, working ? selected : undefined)}</div><label class="speaker-notes">${icon('notes')} Ghi chú giảng viên<textarea data-field="notes" ${working ? '' : 'readonly'} placeholder="Thêm ghi chú riêng cho slide này…" rows="2">${escape(deck.notes[slide.slideId] || '')}</textarea></label></section>${right ? panel : ''}</div></main>`
}
function reorder(to) {
  if (to === at || to < 0 || to >= deck.slides.length) return
  remember()
  const [s] = deck.slides.splice(at, 1)
  deck.slides.splice(to, 0, s)
  at = to
}
function editorAction(cmd, id, api) {
  finishTextEdit()
  const working = deck.status === 'Working'
  if (cmd === 'library') {
    if (!editorDirty()) api.go(route('dashboard'))
    else {
      api.modal(
        'Rời Editor?',
        `<p>Bản Working có thay đổi chưa lưu.</p><div class="p-actions"><button class="btn" data-dismiss-extra>Tiếp tục sửa</button><button class="btn primary" id="discard">Bỏ thay đổi và rời</button></div>`
      )
      document.querySelector('#discard').onclick = () => {
        saved = JSON.stringify(deck)
        api.go(route('dashboard'))
      }
    }
    return true
  }
  if (cmd === 'sources' && working) {
    api.modal(
      'Thêm nội dung vào bài',
      `<p>Giữ các slide hiện tại. Sau khi duyệt, slide mới sẽ được thêm ở cuối bài.${editorDirty() ? ' Bản Working sẽ được lưu khi tiếp tục.' : ''}</p><div class="p-actions"><button class="btn" data-source="ai">Tạo bằng AI</button><button class="btn" data-source="pptx">Import PowerPoint</button></div>`
    )
    document.querySelectorAll('dialog [data-source]').forEach(
      (el) =>
        (el.onclick = () => {
          if (editorDirty()) persist()
          api.go(route(el.dataset.source, { target: deck.id }))
        })
    )
    return true
  }
  if (cmd === 'preview') {
    api.openPreview(deck, at)
    return true
  }
  if (cmd === 'present') {
    api.launch(deck)
    return true
  }
  if (cmd === 'working-copy') {
    const prior = workspace().decks.find(
      (x) => x.sourceId === deck.id && x.status === 'Working'
    )
    if (prior) {
      api.go(route('editor', { deck: prior.id }))
      return true
    }
    const next = {
      ...copy(deck),
      id: uid(),
      sourceId: deck.id,
      status: 'Working',
      version: deck.version + 1
    }
    saveDeck(next)
    api.go(route('editor', { deck: next.id }))
    return true
  }
  if (cmd === 'left') left = !left
  else if (cmd === 'right') right = !right
  else if (cmd === 'select-slide') {
    at = Number(id)
    selected = current().elements[0]?.id || ''
  } else if (!working) return false
  else if (cmd === 'save') {
    persist()
    api.notify('Đã lưu bản Working.')
  } else if (cmd === 'seal') {
    api.modal(
      'Niêm phong phiên bản?',
      `<p>Lưu bản hiện tại thành Sealed để trình chiếu. Sau đó có thể tạo bản Working mới để sửa tiếp.</p><form><button class="btn primary">Xác nhận niêm phong</button></form>`,
      () => {
        deck.status = 'Sealed'
        persist()
        undo = []
        redo = []
        document.querySelector('dialog').close()
        api.render()
      }
    )
    return true
  } else if (cmd === 'undo') recover(undo, redo)
  else if (cmd === 'redo') recover(redo, undo)
  else if (cmd === 'up' || cmd === 'down') reorder(at + (cmd === 'up' ? -1 : 1))
  else if (['add-slide', 'duplicate', 'remove'].includes(cmd)) {
    if (cmd === 'remove' && deck.slides.length === 1) return true
    remember()
    if (cmd === 'remove') {
      deck.slides.splice(at, 1)
      at = Math.min(at, deck.slides.length - 1)
    } else {
      const orig = current(),
        slide =
          cmd === 'duplicate'
            ? { ...copy(orig), slideId: uid() }
            : makeSlide('Slide mới', 'Thêm nội dung bài học.')
      if (cmd === 'duplicate')
        deck.notes[slide.slideId] = deck.notes[orig.slideId] || ''
      deck.slides.splice(++at, 0, slide)
    }
    selected = current().elements[0]?.id || ''
  } else if (['add-text', 'add-image', 'add-shape'].includes(cmd)) {
    remember()
    const e = element(
      cmd === 'add-text' ? 'paragraph' : cmd.slice(4),
      cmd === 'add-text' ? 'Nội dung mới' : '',
      current().elements.length
    )
    current().elements.push(e)
    selected = e.id
  } else if (cmd === 'del-object' && object()) {
    remember()
    current().elements = current().elements.filter((x) => x.id !== selected)
    selected = current().elements[0]?.id || ''
  } else return false
  api.render()
  if (
    [
      'add-text',
      'add-image',
      'add-shape',
      'del-object',
      'undo',
      'redo'
    ].includes(cmd)
  )
    focusSelectedObject()
  return true
}
function focusSelectedObject() {
  document
    .querySelector('.canvas-wrap .is-selected')
    ?.focus({ preventScroll: true })
}
function setFrame(o, k, v) {
  const f = o.frame
  if (k === 'x' || k === 'y') {
    const extent = k === 'x' ? f.w : f.h
    f[k] = Math.max(0, Math.min(100 - extent, v))
  } else {
    const pos = k === 'w' ? f.x : f.y
    f[k] = Math.max(4, Math.min(100 - pos, v))
  }
}
function refreshEditorState() {
  const header = document.querySelector('.editor-header')
  if (!header) return
  const thumb = document.querySelector('.thumb-item.current>div')
  if (thumb) thumb.innerHTML = renderSlide(deck, at)
  const pending = textEdit && textEdit.element.text !== textEdit.initialText
  header.querySelector('.editor-title b').textContent = deck.title
  header.querySelector('.editor-title small').textContent =
    pending || editorDirty()
      ? 'Có thay đổi chưa lưu'
      : `Phiên bản ${deck.version}`
  header.querySelector('[data-cmd=undo]').disabled = !pending && !undo.length
  header.querySelector('[data-cmd=redo]').disabled = !!pending || !redo.length
}
function updateInlineText(edit) {
  edit.element.text = edit.input.value
  const panelText = document.querySelector(
    '.editor-properties [data-prop=text]'
  )
  if (panelText && panelText.value !== edit.element.text)
    panelText.value = edit.element.text
}
function finishTextEdit() {
  if (!textEdit) return
  const edit = textEdit
  textEdit = null
  updateInlineText(edit)
  if (edit.element.text !== edit.initialText) remember(edit.before)
  edit.label.textContent = edit.element.text
  edit.box.classList.remove('is-editing')
  edit.input.remove()
  refreshEditorState()
}
function startTextEdit(box, event) {
  const label = box.querySelector('.canvas-text'),
    el = object()
  if (!label || !el || el.id !== box.dataset.object || textEdit) return
  // Use the browser's glyph hit test before the input covers the rendered text.
  const hit = document.caretPositionFromPoint?.(event.clientX, event.clientY)
  const offset =
    hit && hit.offsetNode === label.firstChild ? hit.offset : el.text.length
  const input = document.createElement('textarea')
  input.className = 'canvas-text-input'
  input.setAttribute('aria-label', 'Nội dung văn bản trên slide')
  input.value = el.text
  textEdit = {
    box,
    label,
    input,
    element: el,
    initialText: el.text,
    before: snapshot()
  }
  box.classList.add('is-editing')
  box.append(input)
  input.addEventListener('blur', finishTextEdit, { once: true })
  input.focus({ preventScroll: true })
  input.setSelectionRange(offset, offset)
}
function selectCanvasObject(box, api) {
  if (selected !== box.dataset.object) {
    const previous = box.parentElement.querySelector('.is-selected')
    previous?.classList.remove('is-selected')
    const handle = previous?.querySelector('.resize-handle')
    if (handle) box.append(handle)
    selected = box.dataset.object
    box.classList.add('is-selected')
    const panel = document.querySelector('.editor-properties')
    if (panel) panel.outerHTML = propertiesPanel(api.button)
  }
  box.focus({ preventScroll: true })
}
function editorEvent(e, api) {
  const t = e.target
  if (deck.status !== 'Working') return
  if (t === textEdit?.input) {
    if (e.type === 'input') {
      updateInlineText(textEdit)
      refreshEditorState()
    }
    return
  }
  if (e.type === 'pointerdown' && e.isPrimary && e.button === 0)
    finishTextEdit()
  if (e.type === 'dblclick' && e.button === 0 && !t.closest('button')) {
    const box = t.closest('.canvas-wrap .paragraph[data-object]')
    if (box) {
      e.preventDefault()
      startTextEdit(box, e)
    }
    return
  }
  if (e.type === 'pointerdown' && t.closest('.thumb-item')) {
    const thumb = t.closest('.thumb-item'),
      from = Number(thumb.dataset.id),
      startY = e.clientY
    const release = (ev) => {
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
      if (ev.type === 'pointercancel' || Math.abs(ev.clientY - startY) < 6)
        return
      const dest = document
        .elementFromPoint(ev.clientX, ev.clientY)
        ?.closest('.thumb-item')
      if (!dest || Number(dest.dataset.id) === from) return
      at = from
      reorder(Number(dest.dataset.id))
      selected = current().elements[0]?.id || ''
      api.render()
    }
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    return
  }
  if (
    ['input', 'change'].includes(e.type) &&
    (t.dataset.field || t.dataset.prop)
  ) {
    const f = t.dataset.field,
      k = t.dataset.prop,
      v = t.value
    if (t.type === 'number' && (v === '' || !Number.isFinite(Number(v)))) return
    if (e.type === 'change' && t.dataset.edited) {
      delete t.dataset.edited
      return
    }
    if (!t.dataset.edited) {
      remember()
      t.dataset.edited = 'true'
    }
    if (f === 'title') deck.title = v.trim() || deck.title
    else if (f === 'slide-title') current().title = v.trim() || current().title
    else if (f === 'notes') deck.notes[current().slideId] = v
    else if (f === 'theme') {
      deck.theme = v
      deck.subject = themes[v][0]
    } else if (f === 'layout') current().layout = v
    else if (object()) {
      if (['x', 'y', 'w', 'h'].includes(k)) setFrame(object(), k, Number(v))
      else object()[k] = k === 'size' ? Math.min(12, Math.max(1, Number(v))) : v
    }
    if (e.type === 'change') delete t.dataset.edited
    const canvas = document.querySelector('.canvas-wrap')
    canvas.innerHTML = renderSlide(deck, at, selected)
    refreshEditorState()
    return
  }
  if (e.type === 'pointerdown' && t.closest('.canvas-wrap [data-object]')) {
    if (e.button !== 0 || !e.isPrimary) return
    const box = t.closest('[data-object]'),
      canvas = box.parentElement.getBoundingClientRect(),
      resize = t.matches('.resize-handle')
    selectCanvasObject(box, api)
    const el = object(),
      start = { ...el.frame },
      x = e.clientX,
      y = e.clientY
    let moved = false
    const move = (ev) => {
      if (ev.pointerId !== e.pointerId) return
      const dx = ((ev.clientX - x) * 100) / canvas.width,
        dy = ((ev.clientY - y) * 100) / canvas.height
      if (!moved && Math.abs(dx) + Math.abs(dy) < 0.8) return
      if (!moved) {
        remember()
        moved = true
      }
      setFrame(el, resize ? 'w' : 'x', (resize ? start.w : start.x) + dx)
      setFrame(el, resize ? 'h' : 'y', (resize ? start.h : start.y) + dy)
      for (const [k, prop] of Object.entries({
        x: 'left',
        y: 'top',
        w: 'width',
        h: 'height'
      }))
        box.style[prop] = el.frame[k] + '%'
    }
    const end = (ev) => {
      if (ev.pointerId !== e.pointerId) return
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      // Ordinary clicks keep their DOM target for the browser's native double-click.
      if (moved) {
        api.render()
        focusSelectedObject()
      }
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    e.preventDefault()
  }
}
export { editorPage, editorAction, editorEvent, editorDirty, initEditor }
