import { icon } from './icons.js'
import { escape, pad, room } from './model.js'
import { invitation, qrImage } from './invitation.js'

const storageKey = 'orbit-presenter-layout-v1'
const presets = {
  standard: {
    outline: true,
    notes: true,
    rail: 0.255,
    preview: 0.83,
    noteShare: 0.12
  },
  focus: {
    outline: false,
    notes: false,
    rail: 0.2,
    preview: 0.72,
    noteShare: 0.12
  },
  prepare: {
    outline: true,
    notes: true,
    rail: 0.37,
    preview: 1,
    noteShare: 0.25
  }
}
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
function defaults(preset) {
  return {
    preset,
    outline: presets[preset].outline,
    notes: presets[preset].notes,
    rail: null,
    ratio: null,
    noteHeight: null
  }
}
function readLayout() {
  let saved
  try {
    saved = JSON.parse(localStorage.getItem(storageKey))
  } catch {}
  const layout = defaults(
    Object.hasOwn(presets, saved?.preset) ? saved.preset : 'standard'
  )
  for (const key of ['outline', 'notes'])
    if (typeof saved?.[key] === 'boolean') layout[key] = saved[key]
  for (const key of ['rail', 'ratio', 'noteHeight'])
    if (Number.isFinite(saved?.[key]) && saved[key] > 0)
      layout[key] = saved[key]
  return layout
}
function presenterWorkspace(root, notify, projectQR) {
  let prefs = readLayout(),
    drag,
    dialog,
    opener,
    dialogVersion,
    previousSlide
  const scroll = new Map()
  const find = (selector) => root.querySelector(selector)
  const sizes = () => {
    const grid = find('.host-grid')
    if (!grid) return null
    const w = grid.clientWidth,
      h = grid.clientHeight
    const outline =
      find('.host-center').getBoundingClientRect().left -
      grid.getBoundingClientRect().left
    const gutter = find('[data-split=rail]').offsetWidth
    const railMax = Math.max(
      220,
      Math.floor(
        Math.min(600, w * 0.4, w - outline - gutter - Math.min(620, w * 0.43))
      )
    )
    const railMin = Math.min(300, railMax)
    const preset = presets[prefs.preset]
    const rail = clamp(
      Math.round(
        prefs.rail ??
          Math.min(prefs.preset === 'standard' ? 440 : 600, w * preset.rail)
      ),
      railMin,
      railMax
    )
    // Borders, stage padding and header are outside the 16:9 slide surface.
    const stage = find('.host-next .host-stage'),
      style = getComputedStyle(stage)
    const inlineInset =
      parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) + 2
    const blockInset =
      parseFloat(style.paddingTop) +
      parseFloat(style.paddingBottom) +
      parseFloat(style.borderTopWidth) +
      2
    const previewInset =
      find('.host-next .host-panel-heading').offsetHeight + blockInset
    const currentInset =
      find('.host-frame .host-panel-heading').offsetHeight + blockInset
    const splitSpace = Math.max(1, h - gutter)
    const previewMax = Math.round(
      Math.min(
        splitSpace - Math.min(236, h * 0.52),
        previewInset + ((rail - inlineInset) * 9) / 16
      )
    )
    const previewMin = Math.min(141, previewMax)
    const preview = clamp(
      Math.round(
        prefs.ratio === null
          ? previewInset + (((rail - inlineInset) * 9) / 16) * preset.preview
          : prefs.ratio * splitSpace
      ),
      previewMin,
      previewMax
    )
    const minSlideHeight = Math.min(300, Math.round(h * 0.52))
    const notesMax = Math.max(
      60,
      Math.min(
        350,
        Math.round(h * 0.47),
        splitSpace - currentInset - minSlideHeight
      )
    )
    const notesMin = Math.min(70, notesMax)
    const notes = clamp(
      Math.round(prefs.noteHeight ?? h * preset.noteShare),
      notesMin,
      notesMax
    )
    return {
      rail,
      railMin,
      railMax,
      preview,
      previewMin,
      previewMax,
      notes,
      notesMin,
      notesMax,
      inlineInset,
      previewInset,
      splitSpace
    }
  }
  function apply() {
    root.dataset.hostOutline = String(prefs.outline)
    root.dataset.hostNotes = String(prefs.notes)
    const m = sizes()
    if (!m) return
    for (const name of ['rail', 'preview', 'notes']) {
      const css = name === 'rail' ? '--rail-width' : `--${name}-height`
      root.style.setProperty(
        css,
        (name === 'notes' && !prefs.notes ? 37 : m[name]) + 'px'
      )
      const handle = find(`[data-split="${name}"]`)
      handle.setAttribute('aria-valuemin', m[name + 'Min'])
      handle.setAttribute('aria-valuemax', m[name + 'Max'])
      handle.setAttribute('aria-valuenow', m[name])
      handle.setAttribute('aria-valuetext', m[name] + ' pixel')
    }
    root
      .querySelectorAll('[data-preset]')
      .forEach((b) =>
        b.setAttribute('aria-pressed', b.dataset.preset === prefs.preset)
      )
    find('[data-layout=notes]').setAttribute('aria-expanded', prefs.notes)
  }
  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(prefs))
    } catch {}
  }
  function adjust(name, value, initial) {
    const v = clamp(
      Math.round(value),
      initial[name + 'Min'],
      initial[name + 'Max']
    )
    if (name === 'rail') {
      prefs.rail = v
      // Keep the preview at the same scale within its column when the column grows.
      const contentHeight =
        ((initial.preview - initial.previewInset) * (v - initial.inlineInset)) /
        (initial.rail - initial.inlineInset)
      prefs.ratio = (initial.previewInset + contentHeight) / initial.splitSpace
    } else if (name === 'preview') prefs.ratio = v / initial.splitSpace
    else prefs.noteHeight = v
    apply()
  }
  root.addEventListener('pointerdown', (e) => {
    const handle = e.target.closest('[data-split]')
    if (!handle || !e.isPrimary || e.button !== 0) return
    e.preventDefault()
    handle.focus({ preventScroll: true })
    drag = {
      name: handle.dataset.split,
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      sizes: sizes()
    }
    handle.dataset.dragging = ''
  })
  root.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return
    const delta = drag.name === 'rail' ? drag.x - e.clientX : drag.y - e.clientY
    if (!root.hasPointerCapture(e.pointerId)) {
      if (Math.abs(delta) < 2) return
      root.setPointerCapture(e.pointerId)
    }
    adjust(drag.name, drag.sizes[drag.name] + delta, drag.sizes)
  })
  function release(e) {
    if (drag?.id !== e.pointerId) return
    find(`[data-split="${drag.name}"]`)?.removeAttribute('data-dragging')
    drag = null
    if (root.hasPointerCapture(e.pointerId))
      root.releasePointerCapture(e.pointerId)
    save()
  }
  root.addEventListener('pointerup', release)
  root.addEventListener('pointercancel', release)
  root.addEventListener('lostpointercapture', release)
  root.addEventListener('dblclick', (e) => {
    const handle = e.target.closest('[data-split]')
    if (!handle) return
    const name = handle.dataset.split
    prefs[{ rail: 'rail', preview: 'ratio', notes: 'noteHeight' }[name]] = null
    if (name === 'rail') prefs.ratio = null
    apply()
    save()
  })
  root.addEventListener('keydown', (e) => {
    const name = e.target.dataset.split
    if (!name) return
    const [less, more] =
      name === 'rail' ? ['ArrowRight', 'ArrowLeft'] : ['ArrowDown', 'ArrowUp']
    const m = sizes()
    const values = {
      Home: m[name + 'Min'],
      End: m[name + 'Max'],
      [less]: m[name] - 12,
      [more]: m[name] + 12
    }
    if (!Object.hasOwn(values, e.key)) return
    e.preventDefault()
    adjust(name, values[e.key], m)
    save()
  })
  function privateDialog(kind) {
    if (!dialog) {
      dialog = document.createElement('dialog')
      dialog.className = 'host-private-dialog'
      dialog.setAttribute('aria-labelledby', 'host-dialog-title')
      document.body.append(dialog)
      dialog.addEventListener('close', () => {
        dialog.replaceChildren()
        dialogVersion = null
        find(`[data-layout="${opener}"]`)?.focus({ preventScroll: true })
      })
      dialog.addEventListener('click', (e) => {
        const action = e.target.closest('[data-private]')?.dataset.private
        if (action === 'close' || (e.target === dialog && !insideDialog(e)))
          dialog.close()
        else if (action === 'project') {
          dialog.close()
          projectQR()
        } else if (action === 'copy') void copyLink()
      })
    }
    const r = room(),
      next = find('.host-next')
    if (!next || (kind === 'preview' && !next.dataset.next)) {
      if (dialog.open) dialog.close()
      return
    }
    const invite = kind === 'qr' ? invitation(r) : null
    const version = JSON.stringify([
      kind,
      r.instance,
      kind === 'qr' ? [invite?.href, r.overlay?.kind] : next.dataset.next
    ])
    if (dialog.open && dialogVersion === version) return
    const focusAction = dialog.open
      ? document.activeElement?.dataset.private
      : null
    dialogVersion = version
    dialog.dataset.kind = kind
    const title =
      kind === 'preview'
        ? `Slide kế tiếp · ${pad(Number(next.dataset.next))}`
        : `QR tham gia · Phòng #${escape(r.code || '1024')}`
    dialog.innerHTML = `<div class="host-panel-heading"><h2 id="host-dialog-title">${title}</h2><button class="iconbtn" type="button" data-private="close" aria-label="Đóng" autofocus>${icon('close')}</button></div>`
    if (kind === 'preview')
      dialog.append(next.querySelector('.slide-art').cloneNode(true))
    else
      dialog.insertAdjacentHTML(
        'beforeend',
        `${qrImage(r)}${invite ? `<label>Link tham gia<input id="host-join-url" readonly value="${escape(invite.href)}"></label>` : ''}<div class="dialog-actions"><button class="btn" type="button" data-private="copy" ${invite ? '' : 'disabled'}>${icon('copy')}Copy link</button><button class="btn primary" type="button" data-private="project">${icon('slides')}${r.overlay?.kind === 'invitation' ? 'Trở về slide' : 'Chiếu QR lớn'}</button></div>`
      )
    if (!dialog.open) {
      opener = kind
      dialog.showModal()
    } else
      dialog
        .querySelector(`[data-private="${focusAction || 'close'}"]`)
        ?.focus({ preventScroll: true })
  }
  function insideDialog(e) {
    const rect = dialog.getBoundingClientRect()
    return (
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom
    )
  }
  async function copyLink() {
    const link = invitation()?.href
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
    } catch {
      // Non-secure LAN origins can still copy from a selected input.
      const existing = dialog?.open && dialog.querySelector('#host-join-url')
      const input = existing || document.createElement('textarea')
      const previous = document.activeElement
      if (!existing) {
        input.value = link
        input.style.cssText =
          'position:fixed;top:0;left:0;opacity:0;pointer-events:none'
        root.append(input)
      }
      input.select()
      let copied = false
      try {
        copied = document.execCommand('copy')
      } catch {}
      if (!existing) {
        input.remove()
        previous?.focus({ preventScroll: true })
      }
      if (!copied) {
        privateDialog('qr')
        dialog.querySelector('input')?.select()
        notify('Nhấn Ctrl+C để sao chép link phòng.')
        return
      }
    }
    notify('Đã sao chép link tham gia.')
  }
  root.addEventListener('click', (e) => {
    const button = e.target.closest('[data-layout],[data-preset]')
    if (!button || button.disabled) return
    const action = button.dataset.layout
    if (action === 'qr' || action === 'preview') return privateDialog(action)
    if (action === 'copy') return void copyLink()
    if (action === 'outline' || action === 'notes')
      prefs[action] = !prefs[action]
    else if (button.dataset.preset) prefs = defaults(button.dataset.preset)
    apply()
    if (action === 'outline')
      find(
        prefs.outline
          ? '.host-outline [data-layout=outline]'
          : '.host-show-outline'
      ).focus({ preventScroll: true })
    save()
  })
  function scrollKey(el) {
    if (el.matches('.host-outline nav')) return 'outline'
    if (el.matches('.host-note-text')) return 'notes-' + el.dataset.slide
    if (el.matches('.host-tools'))
      return 'tools-' + find('.host-tabs .active')?.dataset.id
    return null
  }
  root.addEventListener(
    'scroll',
    (e) => {
      if (!(e.target instanceof Element)) return
      const key = scrollKey(e.target)
      if (key) scroll.set(key, e.target.scrollTop)
    },
    true
  )
  function sync(previousFocus) {
    if (!find('.host-grid')) {
      if (dialog?.open) dialog.close()
      return
    }
    apply()
    const current = find('[aria-current=step]')
    root
      .querySelectorAll('.host-outline nav,.host-note-text,.host-tools')
      .forEach((el) => {
        el.scrollTop = scroll.get(scrollKey(el)) || 0
      })
    if (prefs.outline && current && current.dataset.id !== previousSlide) {
      const nav = current.parentElement,
        rect = current.getBoundingClientRect(),
        area = nav.getBoundingClientRect()
      if (rect.top < area.top) nav.scrollTop += rect.top - area.top
      else if (rect.bottom > area.bottom)
        nav.scrollTop += rect.bottom - area.bottom
    }
    if (previousFocus && !previousFocus.isConnected) {
      const attr = ['data-layout', 'data-preset', 'data-split'].find((name) =>
        previousFocus.hasAttribute(name)
      )
      if (attr) {
        const candidates = root.querySelectorAll(
          `[${attr}="${previousFocus.getAttribute(attr)}"]`
        )
        Array.from(candidates)
          .find((el) => el.checkVisibility())
          ?.focus({ preventScroll: true })
      }
    }
    previousSlide = current?.dataset.id
    if (dialog?.open) privateDialog(dialog.dataset.kind)
  }
  window.addEventListener('resize', apply)
  return { sync }
}

export { presenterWorkspace }
