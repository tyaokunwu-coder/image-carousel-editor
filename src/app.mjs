import {
  chapter,
  clamp,
  mod,
  dist,
  Motion,
  clean,
  preset,
  presets,
  keys,
  pages,
  specs,
  shareCode,
  readCode,
  readPresetFile,
  walkthrough,
  demoLength,
} from './design.mjs'
import { render, atlas, hit } from './stage.mjs'
import { mountLab } from './lab.mjs'
const $ = (id) => document.getElementById(id)
const page = $('page'),
  art = $('art'),
  ctx = art.getContext('2d', { alpha: false }),
  off = document.createElement('canvas'),
  drawer = $('drawer'),
  detail = $('detail'),
  controls = $('controls'),
  options = $('options')
const source = JSON.parse($('start').textContent)
const master = '<!doctype html>' + document.documentElement.outerHTML.replace('<body data-archive="">', '<body>')
const picture = (src) => {
  const img = new Image()
  img.src = src
  return img.decode().then(() => img)
}
const key = 'afterimage.v1.'
const read = (name, init) => {
  try {
    return JSON.parse(localStorage.getItem(key + name)) ?? init
  } catch {
    return init
  }
}
const store = (name, v) => {
  try {
    localStorage.setItem(key + name, JSON.stringify(v))
    return true
  } catch {
    return false
  }
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const share = readCode(location.hash.slice(1))
let draft = share || source.project || read('draft', {})
let s = draft.data ? clean(draft.data) : preset(0),
  m = new Motion(mod(Number(draft.index) || 0, 9))
let items = [],
  saved = read('presets', []),
  tab = 'Shape',
  selected = 0,
  arranging = false,
  layout = null
let width = 0,
  height = 0,
  drag = null,
  last = 0,
  frame = 0,
  timer,
  toastTimer,
  playing = null,
  lastItem = -1
let undo = [],
  redo = [],
  historyActive = false
const status = $('notice')
function toast(text) {
  clearTimeout(toastTimer)
  status.textContent = text
  status.hidden = false
  toastTimer = setTimeout(() => (status.hidden = true), 2650)
}
function el(tag, parent, value = '', cls = '') {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (value) e.textContent = value
  parent.append(e)
  return e
}
function btn(parent, text, fn, cls = '') {
  const b = el('button', parent, text, cls)
  b.onclick = fn
  return b
}
function pressed(b, v) {
  b.setAttribute('aria-pressed', String(!!v))
}
const index = () => mod(Math.round(m.text), 9)
const snapshot = () => ({ index: index(), data: clean(s) })
const checkpoint = () => ({ s: clean(s), items: [...items], index: index() })
function pushHistory() {
  undo.push(checkpoint())
  if (undo.length > 22) undo.shift()
  redo = []
  buttons()
}
function buttons() {
  $('undo').disabled = !undo.length
  $('redo').disabled = !redo.length
}
function remember() {
  if (playing || share || source.project || !historyActive) return
  clearTimeout(timer)
  store('draft', snapshot())
}
function dirty() {
  historyActive = true
  clearTimeout(timer)
  timer = setTimeout(remember, 280)
  buttons()
}
window.addEventListener('pagehide', remember)
function back(backward = true) {
  stopDemo(true)
  const a = backward ? undo : redo,
    b = backward ? redo : undo
  if (!a.length) return
  b.push(checkpoint())
  const value = a.pop()
  s = value.s
  items = value.items
  m.reset(value.index)
  selected = index()
  lastItem = -1
  refresh()
}
function apply(data) {
  stopDemo(true)
  pushHistory()
  s = clean(data)
  m.reset(Math.round(m.goal))
  selected = index()
  setArrange(false)
  build('Shape')
  dirty()
  play()
}
function refresh() {
  build(tab)
  dirty()
  play()
}
function go(n) {
  stopDemo(false)
  m.seek(n)
  if (s.speed) {
    s.speed = 0
    sync()
  }
  if (arranging) {
    selected = mod(Math.round(n), 9)
    if (tab === 'Space') build(tab)
  }
  dirty()
  play()
}
function turn(sign) {
  go(Math.round(m.goal) + sign)
}
function draw() {
  if (!items.length || !width || !height) return
  layout = render(ctx, width, height, items, s, m, off, selected, arranging)
  const i = index()
  if (i !== lastItem) {
    lastItem = i
    $('count').innerHTML = '<span>0' + (i + 1) + '</span><em>/</em><span>09</span>'
    if (!playing) $('status').textContent = items[i].title + '. ' + items[i].note
    if (tab === 'Content')
      for (const [j, b] of [...controls.querySelectorAll('.thumb')].entries()) pressed(b, i === j)
  }
}
function resize() {
  width = art.clientWidth
  height = art.clientHeight
  const dpr = clamp(devicePixelRatio || 1, 1, 2)
  art.width = Math.round(width * dpr)
  art.height = Math.round(height * dpr)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  draw()
}
const counter = $('pointer')
function updateDemo(now) {
  const t = now - playing.t
  if (t >= demoLength) {
    stopDemo(true)
    return
  }
  const pose = walkthrough(t)
  s = pose.s
  m.seek(pose.goal)
  sync(pose.pointer?.key)
  const p = pose.pointer
  counter.hidden = !p
  if (!p) return
  const input = $('r-' + p.key)
  const rect = input.getBoundingClientRect(),
    v = (+input.value - Number(input.min)) / (Number(input.max) - Number(input.min))
  let x = rect.x + 4 + (rect.width - 12) * v,
    y = rect.y + rect.height / 2 - 1
  if (p.from) {
    const start = $('r-' + p.from).getBoundingClientRect()
    x += (start.x + 4 + (start.width - 12) * p.rel - x) * (1 - p.u)
    y += (start.y + start.height / 2 - 1 - y) * (1 - p.u) + p.lift
  }
  counter.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)'
  counter.classList.toggle('down', p.down)
  counter.style.opacity = p.alpha
}
function tick(now) {
  const dt = last ? clamp(now - last, 0.1, 64) : 1000 / 60
  last = now
  if (playing) updateDemo(now)
  const moving = m.tick(now, dt, s, reduced.matches && !playing)
  draw()
  if (playing || moving) frame = requestAnimationFrame(tick)
  else {
    frame = 0
    last = 0
  }
}
function play() {
  if (!page.hidden && !frame) frame = requestAnimationFrame(tick)
}
function stopDemo(restore = false) {
  if (!playing) return
  const prev = playing
  playing = null
  if (restore) {
    s = prev.data
    m.reset(prev.index)
    build(prev.tab)
  } else {
    undo.push({ s: prev.data, items: [...items], index: prev.index })
    redo = []
    m.release(performance.now(), s)
    dirty()
  }
  $('demo').classList.remove('active')
  $('demo').querySelector('span').textContent = 'Play demo'
  $('demo').setAttribute('aria-label', 'Play demo')
  $('demo').querySelector('path').setAttribute('d', 'M4 2.5 17 10 4 17.5Z')
  counter.hidden = true
  sync()
  play()
}
function demo() {
  if (playing) {
    stopDemo(true)
    return
  }
  if (drawer.open) drawer.close()
  playing = { ...snapshot(), tab, t: performance.now() }
  setArrange(false)
  s = preset(0)
  m.reset(0)
  build('Shape')
  $('demo').classList.add('active')
  $('demo').querySelector('span').textContent = 'Stop demo'
  $('demo').setAttribute('aria-label', 'Stop demo')
  $('demo').querySelector('path').setAttribute('d', 'M3 2h5v16H3zM12 2h5v16h-5z')
  play()
}
document.addEventListener(
  'pointerdown',
  (e) => {
    if (playing && !e.target.closest('#demo')) stopDemo(!!e.target.closest('#home'))
  },
  true,
)
function sync(focus) {
  for (const input of controls.querySelectorAll('input[type=range]')) {
    const k = input.id.slice(2)
    const [, , lo, hi, suffix] = specs[k]
    input.value = s[k]
    input.style.setProperty('--val', ((s[k] - lo) / (hi - lo)) * 100 + '%')
    const label = input.parentElement
    label.querySelector('output').textContent = s[k] + suffix
    label.classList.toggle('demo', focus === k)
  }
}
function choose(labels, key) {
  labels.forEach((name, i) => {
    const b = btn(options, name, () => {
      pushHistory()
      s[key] = i
      if (key === 'axis' && i !== 1 && s.cx > 25) s.cx = 0
      if (key === 'style' && i === 2 && s.axis === 1) s.cx = 0
      refresh()
    })
    pressed(b, s[key] === i)
  })
}
function toggle(node, name, k) {
  const row = el('label', node),
    input = el('input', row)
  input.type = 'checkbox'
  input.checked = !!s[k]
  el('span', row, name)
  input.onchange = () => {
    pushHistory()
    s[k] = input.checked ? 1 : 0
    refresh()
  }
}
function build(name) {
  tab = name
  for (const b of $('tabs').children) pressed(b, b.textContent === name)
  controls.replaceChildren()
  options.replaceChildren()
  controls.className = name.toLowerCase()
  if (pages[name])
    for (const [k, label, lo, hi, unit, step] of pages[name]) {
      const row = el('label', controls, '', 'slider')
      el('span', row, label)
      const val = el('output', row)
      const r = el('input', row)
      r.type = 'range'
      r.id = 'r-' + k
      r.setAttribute('aria-label', label)
      if (k === 'stagger') row.title = 'Shift each frame one step across the row. The frames stay upright at zero tilt.'
      if (k === 'tilt') row.title = 'Rotate the row and its frames.'
      r.min = lo
      r.max = hi
      r.step = step || 1
      val.htmlFor = r.id
      let grabbed = false
      r.oninput = () => {
        if (!grabbed) {
          pushHistory()
          grabbed = true
        }
        s[k] = +r.value
        if (k === 'speed' && !s.speed) m.release(performance.now(), s)
        sync()
        dirty()
        draw()
        play()
      }
      r.onchange = r.onblur = () => (grabbed = false)
      r.ondblclick = () => {
        pushHistory()
        s[k] = k === 'stagger' ? 0 : preset(0)[k]
        if (k === 'speed') m.release(performance.now(), s)
        sync()
        dirty()
        play()
      }
    }
  if (name === 'Shape') {
    choose(['Horizontal', 'Vertical', 'Scatter'], 'axis')
    const end = el('div', options, '', 'end')
    const lab = el('label', end, 'Edge width')
    const select = el('select', lab)
    select.setAttribute('aria-label', 'Edge width')
    for (const v of [...new Set([10, 20, 30, 38, 43, 48, s.width])].sort((a, b) => a - b)) {
      const opt = el('option', select, v + '%')
      opt.value = v
    }
    select.value = s.width
    select.onchange = () => {
      pushHistory()
      s.width = +select.value
      dirty()
      play()
    }
  } else if (name === 'Space') {
    btn(options, arranging ? 'Finish arranging' : 'Arrange individual frames', () => {
      setArrange(!arranging)
      build(tab)
    })
    btn(options, 'Clear offsets', () => {
      pushHistory()
      s.offsets = {}
      refresh()
    })
    btn(el('div', options, '', 'end'), 'Frame settings', () => editItem(arranging ? selected : index()))
  } else if (name === 'Type') {
    choose(['Both', 'Images', 'Text'], 'style')
    toggle(el('div', options, '', 'end'), 'Notes', 'notes')
  } else if (name === 'Motion') {
    btn(options, 'Restore motion', () => {
      pushHistory()
      for (const [k] of pages.Motion) s[k] = preset(0)[k]
      m.release(performance.now(), s)
      refresh()
    })
    btn(el('div', options, '', 'end'), s.speed ? 'Pause glide' : 'Start glide', () => {
      pushHistory()
      s.speed = s.speed ? 0 : 9
      m.release(performance.now(), s)
      refresh()
    })
    if (reduced.matches) el('span', options, 'Reduced motion enabled')
  } else {
    controls.className = 'content'
    items.forEach((item, i) => {
      const b = btn(
        controls,
        '',
        () => {
          go(m.goal + dist(i, m.goal, 9))
          editItem(i)
        },
        'thumb',
      )
      b.title = item.title
      b.setAttribute('aria-label', 'Edit ' + item.title)
      pressed(b, i === index())
      b.style.backgroundImage = 'url("' + (item.custom || source.atlas) + '")'
      b.style.backgroundPosition = item.custom
        ? 'center'
        : (i % 3) * 50 + '% ' + Math.floor(i / 3) * 50 + '%'
      if (item.custom) b.style.backgroundSize = 'cover'
    })
    btn(controls, 'Edit', () => editItem(index()), 'editframe')
    el('span', options, 'Select a frame to replace its image or edit its text.')
    btn(el('div', options, '', 'end'), 'Use originals', () => {
      pushHistory()
      items = initial.slice()
      refresh()
    })
  }
  sync()
}
function setArrange(v) {
  arranging = v
  selected = index()
  pressed($('move'), v)
  page.classList.toggle('arranging', v)
  $('cue').textContent = v
    ? innerWidth < 760
      ? 'Drag to place'
      : 'Drag a frame, text or empty space'
    : 'Drag to browse'
  play()
}
function point(e) {
  const r = art.getBoundingClientRect()
  return [e.clientX - r.left, e.clientY - r.top]
}
art.onpointerdown = (e) => {
  if (e.button !== 0 || !e.isPrimary || drag || !layout) return
  const [x, y] = point(e),
    pick = hit(layout, x, y)
  if (pick.i >= 0) selected = pick.i
  drag = { id: e.pointerId, x, y, pick, goal: m.goal, moved: false, state: clean(s) }
  art.setPointerCapture(e.pointerId)
  draw()
}
art.onpointermove = (e) => {
  if (!layout) return
  const [x, y] = point(e)
  if (!drag || drag.id !== e.pointerId) {
    art.style.cursor = arranging ? 'move' : hit(layout, x, y).i >= 0 ? 'pointer' : 'grab'
    return
  }
  const dx = x - drag.x,
    dy = y - drag.y
  if (!drag.moved && Math.hypot(dx, dy) < 4) return
  if (!drag.moved) {
    if (arranging) pushHistory()
    else if (s.speed) {
      s.speed = 0
      sync()
    }
    drag.moved = true
  }
  art.style.cursor = arranging ? 'move' : 'grabbing'
  const { pick, state: prev } = drag
  if (arranging) {
    const u = (100 * dx) / width,
      v = (100 * dy) / height
    if (pick.type === 'label') {
      s.cx = clamp(
        Math.round(prev.cx + u / (layout.vertical && s.style !== 2 ? (layout.small ? 0.106 : 0.275) : 1)),
        -50,
        50,
      )
      s.cy = clamp(Math.round(prev.cy + v), -50, 42)
    } else if (pick.type === 'image') {
      const before = prev.offsets[pick.i] || { x: 0, y: 0, rot: 0, size: 100 }
      s.offsets[pick.i] = {
        ...before,
        x: clamp(Math.round(before.x + u), -70, 70),
        y: clamp(Math.round(before.y + v), -70, 70),
      }
    } else {
      s.x = clamp(Math.round(prev.x + u), -40, 40)
      s.y = clamp(Math.round(prev.y + v), -40, 40)
    }
    sync()
    draw()
  } else {
    const d = layout.vertical && Math.abs(dy) > Math.abs(dx) ? dy : dx
    m.seek(drag.goal - d / layout.pitch, true)
    play()
  }
}
art.onpointerup =
  art.onpointercancel =
  art.onlostpointercapture =
    (e) => {
      const d = drag
      if (!d || d.id !== e.pointerId) return
      drag = null
      art.style.cursor = arranging ? 'move' : 'grab'
      if (d.moved) {
        if (!arranging) m.release(performance.now(), s)
        dirty()
        play()
      } else if (e.type === 'pointerup' && d.pick.i >= 0) {
        const i = d.pick.i
        if (arranging) editItem(i)
        else if (i === index()) show(i)
        else go(m.goal + dist(i, m.goal, 9))
      }
    }
let wheelTime = -1000
art.addEventListener(
  'wheel',
  (e) => {
    if (e.metaKey || e.ctrlKey || !layout) return
    e.preventDefault()
    stopDemo(false)
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY,
      t = performance.now()
    if (reduced.matches) {
      if (t - wheelTime > 180) turn(Math.sign(delta))
      wheelTime = t
      return
    }
    if (s.speed) {
      s.speed = 0
      sync()
    }
    m.seek(m.goal + (delta * (e.deltaMode === 1 ? 16 : 1) * 0.9) / layout.pitch)
    m.release(t, s)
    dirty()
    play()
  },
  { passive: false },
)
function pure(v) {
  document.body.classList.toggle('pure', v)
  $('preview').querySelector('span').textContent = v ? 'Exit preview' : 'Preview'
  $('preview').setAttribute('aria-label', v ? 'Exit preview' : 'Preview')
  if (v) setArrange(false)
  resize()
}
function open(title) {
  drawer.replaceChildren()
  const bar = el('div', drawer, '', 'action')
  el('h2', bar, title).id = 'dialogTitle'
  btn(bar, '×', () => drawer.close(), 'close').setAttribute('aria-label', 'Close')
  if (!drawer.open) drawer.showModal()
  drawer.scrollTop = 0
}
function fullSource(item) {
  if (item.custom) return item.custom
  const c = document.createElement('canvas')
  c.width = item.width
  c.height = item.height
  c.getContext('2d').drawImage(
    item.pic,
    item.left,
    item.top,
    item.width,
    item.height,
    0,
    0,
    item.width,
    item.height,
  )
  return c.toDataURL('image/jpeg', 0.96)
}
function show(i) {
  if (s.speed) {
    s.speed = 0
    m.reset(i)
    sync()
    draw()
  }
  const item = items[i]
  detail.replaceChildren()
  const bar = el('div', detail, '', 'action')
  btn(bar, 'Close', () => detail.close())
  el('span', bar, '0' + (i + 1) + ' / 09')
  btn(bar, 'Next frame', () => {
    m.reset(i + 1)
    draw()
    show(mod(i + 1, 9))
  })
  const img = el('img', detail)
  img.alt = item.title
  img.src = fullSource(item)
  el('h2', detail, item.title)
  el('p', detail, item.note)
  if (!detail.open) detail.showModal()
}
function field(label, value, len) {
  const row = el('label', drawer, label, 'field'),
    i = el('input', row)
  i.type = 'text'
  i.maxLength = len
  i.value = value
  return i
}
function chooseFile(accept, fn) {
  const input = el('input', drawer)
  input.type = 'file'
  input.hidden = true
  input.accept = accept
  input.onchange = async () => {
    try {
      if (input.files?.length) await fn(input.files[0])
    } catch (e) {
      el('p', drawer, e.message || 'Could not open this file.')
    }
    input.remove()
  }
  input.click()
}
async function customItem(item) {
  const pic = await picture(item.custom)
  return {
    title: item.title,
    note: item.note,
    pic,
    custom: item.custom,
    left: 0,
    top: 0,
    width: pic.width,
    height: pic.height,
  }
}
async function replaceFile(file, item) {
  if (!/^image\/(png|jpeg|webp|avif)$/.test(file.type) || file.size > 16 * 1024 * 1024)
    throw Error('Choose a JPG, PNG, AVIF or WebP under 16 MB.')
  const url = URL.createObjectURL(file)
  try {
    const img = await picture(url),
      scale = Math.min(1, 1500 / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.max(1, img.width * scale)
    c.height = Math.max(1, img.height * scale)
    const g = c.getContext('2d')
    g.fillStyle = 'white'
    g.fillRect(0, 0, c.width, c.height)
    g.drawImage(img, 0, 0, c.width, c.height)
    return await customItem({ ...item, custom: c.toDataURL('image/jpeg', 0.91) })
  } finally {
    URL.revokeObjectURL(url)
  }
}
function editItem(i) {
  let copy = items[i]
  open('Frame 0' + (i + 1))
  const img = el('img', drawer, '', 'large')
  img.alt = copy.title
  img.src = fullSource(copy)
  const row = el('div', drawer, '', 'line')
  btn(row, 'Replace image', () =>
    chooseFile('image/jpeg,image/png,image/webp,image/avif', async (file) => {
      copy = await replaceFile(file, copy)
      img.src = copy.custom
    }),
  )
  btn(row, 'Original image', () => {
    copy = initial[i]
    img.src = fullSource(copy)
  })
  const title = field('Title', copy.title, 38),
    note = field('Note', copy.note, 92)
  let local = { ...(s.offsets[i] || { x: 0, y: 0, size: 100, rot: 0 }) }
  for (const [k, label, min, max] of [
    ['size', 'Scale', 40, 200],
    ['rot', 'Rotation', -90, 90],
  ]) {
    const r = el('label', drawer, '', 'slider')
    el('span', r, label)
    const out = el('output', r, String(local[k]))
    const control = el('input', r)
    control.type = 'range'
    control.min = min
    control.max = max
    control.value = local[k]
    control.oninput = () => {
      local[k] = +control.value
      out.textContent = control.value
      img.style.transform = 'rotate(' + local.rot + 'deg) scale(' + Math.min(1, local.size * 0.008) + ')'
    }
  }
  el(
    'p',
    drawer,
    'Custom images and text stay in this tab. Save a standalone HTML copy to keep them.',
    'hint',
  )
  const bar = el('div', drawer, '', 'line')
  btn(
    bar,
    'Apply',
    () => {
      pushHistory()
      s.offsets[i] = local
      items[i] = { ...copy, title: title.value.trim() || 'Untitled', note: note.value.trim() }
      drawer.close()
      lastItem = -1
      refresh()
    },
    'primary',
  )
  btn(bar, 'Reset position', () => {
    pushHistory()
    delete s.offsets[i]
    drawer.close()
    refresh()
  })
}
function saveFile(name, value, type) {
  const u = URL.createObjectURL(new Blob([value], { type })),
    a = el('a', document.body)
  a.href = u
  a.download = name
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(u), 45000)
}
function standalone() {
  const json = JSON.stringify({
    ...source,
    project: snapshot(),
    content: items.map(({ title, note, custom }) => ({ title, note, custom })),
  }).replace(/</g, '\\u003c')
  const html = master.replace(
    /(<script type="application\/json" id="start">)[\s\S]*?(<\/script>)/,
    (_, a, b) => a + json + b,
  )
  saveFile('Afterimage.html', html, 'text/html;charset=utf-8')
}
function presetsPanel() {
  open('Presets')
  const row = el('div', drawer, '', 'line')
  const name = el('input', row)
  name.type = 'text'
  name.placeholder = 'Name this layout'
  name.setAttribute('aria-label', 'Preset name')
  name.maxLength = 32
  btn(
    row,
    'Save preset',
    () => {
      const label = name.value.trim() || 'Layout ' + String(saved.length + 1).padStart(2, '0')
      if (saved.some((a) => a.name === label)) {
        name.setCustomValidity('Choose a different name.')
        name.reportValidity()
        name.oninput = () => name.setCustomValidity('')
        return
      }
      saved.unshift({ name: label, data: clean(s) })
      const ok = store('presets', saved)
      presetsPanel()
      if (!ok) el('p', drawer, 'Browser storage is unavailable. Export your presets before leaving.')
    },
    'primary',
  )
  function option(name, data) {
    const b = btn(
      drawer,
      '',
      () => {
        drawer.close()
        apply(data)
      },
      'preset',
    )
    el('span', b, name)
    el('small', b, data.stagger + '%  /  ' + data.tilt + '°  /  ' + data.bend + '%  /  ' + data.depth + '%')
  }
  if (saved.length) {
    el('h3', drawer, 'On this device')
    saved.forEach((e) => option(e.name, clean(e.data)))
  }
  el('h3', drawer, 'Studies')
  el('p', drawer, 'Stagger  /  Tilt  /  Curvature  /  Depth', 'hint')
  presets.forEach(([name], i) => option(name, preset(i)))
  const more = el('div', drawer, '', 'line')
  btn(more, 'Import JSON', () =>
    chooseFile('.json,application/json', async (f) => {
      const incoming = readPresetFile(JSON.parse(await f.text()))
      saved = [...incoming, ...saved]
      store('presets', saved)
      presetsPanel()
    }),
  )
  btn(more, 'Export JSON', () =>
    saveFile(
      'Afterimage-presets.json',
      JSON.stringify(
        { format: 'afterimage-1', presets: [{ name: 'Current', data: clean(s) }, ...saved] },
        null,
        2,
      ),
      'application/json',
    ),
  )
  el(
    'p',
    drawer,
    'Import Afterimage presets or layout settings from a Portfolio JSON. Presets include settings only.',
    'hint',
  )
}
function sharePanel() {
  open('Share a layout')
  el(
    'p',
    drawer,
    'Anyone with this link can try your settings on the original collection. Their changes stay on their own device.',
  )
  const url = source.publicUrl + '#' + shareCode(s, index())
  const link = field('Layout link', url, 500)
  link.readOnly = true
  link.onfocus = () => link.select()
  const bar = el('div', drawer, '', 'line')
  const copy = btn(
    bar,
    'Copy link',
    async () => {
      try {
        await navigator.clipboard.writeText(url)
        copy.textContent = 'Copied'
      } catch {
        link.select()
        copy.textContent = document.execCommand('copy') ? 'Copied' : 'Select and copy'
      }
    },
    'primary',
  )
  if (navigator.share)
    btn(bar, 'Share…', () => navigator.share({ title: 'Afterimage', url }).catch(() => {}))
  btn(drawer, 'Save preset JSON', () => saveSettings([{ name: 'Current', data: clean(s) }]))
  el('h3', drawer, 'Keep the whole gallery')
  el(
    'p',
    drawer,
    'Download a standalone editor with your images and text. Only pass it on if you have permission to share all nine frames.',
  )
  btn(drawer, 'Download HTML', standalone, 'primary')
  el('p', drawer, 'For a still image, save the current view.', 'hint')
  btn(drawer, 'Save PNG', () =>
    art.toBlob(async (b) => {
      if (b) saveFile('Afterimage.png', b, 'image/png')
    }),
  )
}
function about() {
  open('Afterimage')
  el(
    'p',
    drawer,
    'One collection, two moving tracks. The words catch up first. The photographs take a moment longer.',
  )
  el('h3', drawer, 'Two ways to make a diagonal')
  el('p', drawer, 'Set Tilt to zero and drag Stagger. At 20%, each step drops by one fifth of the base frame size. On a vertical strip the step moves sideways. Set Stagger to zero to isolate Tilt.')
  el('h3', drawer, 'Try it')
  el(
    'p',
    drawer,
    'Drag, scroll, or use the left and right keys. Click a neighboring image to turn to it. Select the center to look closer.',
  )
  el(
    'p',
    drawer,
    'Choose Arrange to move individual frames, text, or the entire composition. Double-click Stagger to level the row. Double-click other sliders to restore their opening values.',
  )
  el('p', drawer, 'Press P for a clean preview. Press Esc to come back. Use ⌘ / Ctrl + Z to undo.')
  el('h3', drawer, 'Coastal studies')
  el(
    'p',
    drawer,
    'Nine AI-generated images and original captions, created for this experiment. The editor uses DM Sans and the system serif. No images are uploaded.',
    'hint',
  )
  btn(drawer, 'Play demo', () => {
    drawer.close()
    if (page.hidden) {
      history.replaceState(null, '', '#editor')
      route()
    }
    demo()
  }, 'primary')
}
$('share').onclick = sharePanel
$('presets').onclick = presetsPanel
$('demo').onclick = demo
if (document.body.hasAttribute('data-archive') && window.parent !== window) {
  $('home').onclick = (event) => {
    event.preventDefault()
    parent.postMessage('afterimage:index', '*')
  }
}
$('move').onclick = () => {
  setArrange(!arranging)
  build(tab)
}
$('reset').onclick = () => apply(preset(0))
$('undo').onclick = () => back(true)
$('redo').onclick = () => back(false)
$('preview').onclick = () => pure(!document.body.classList.contains('pure'))
$('count').onclick = () => show(index())
$('prev').onclick = () => turn(-1)
$('next').onclick = () => turn(1)
for (const dialog of [detail, drawer])
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog && e.clientX < dialog.getBoundingClientRect().left) dialog.close()
  })
window.addEventListener('keydown', (e) => {
  if (drawer.open || detail.open) return
  if (page.hidden) {
    if (e.key === 'Escape') location.hash = 'editor'
    return
  }
  if (e.target.closest('input,select,textarea')) return
  if (e.key === 'Escape') {
    if (playing) stopDemo(true)
    else if (document.body.classList.contains('pure')) pure(false)
    else {
      setArrange(false)
      build(tab)
    }
    return
  }
  if (playing) stopDemo(false)
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    back(!e.shiftKey)
    return
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    turn(e.key === 'ArrowRight' ? 1 : -1)
  }
  if (e.key === 'Enter' && e.target === art) show(index())
  if (e.key.toLowerCase() === 'p') $('preview').click()
})
function saveSettings(presets) {
  saveFile('Afterimage-presets.json', JSON.stringify({ format: 'afterimage-1', presets }, null, 2), 'application/json')
}
let initial, showLab
function route() {
  const lab = location.hash === '#lab'
  const layout = readCode(location.hash.slice(1))
  drawer.close()
  detail.close()
  stopDemo(true)
  if (document.body.classList.contains('pure')) pure(false)
  page.hidden = lab
  document.title = lab ? 'Interaction Lab · Studies' : 'Afterimage · Interaction Lab'
  showLab(lab)
  window.scrollTo(0, 0)
  if (lab) {
    cancelAnimationFrame(frame)
    frame = last = 0
    return
  }
  if (layout) {
    apply(layout.data)
    m.reset(layout.index)
    selected = index()
  }
  resize()
  play()
}
async function start() {
  $('demo').setAttribute('aria-label', 'Play demo')
  $('move').setAttribute('aria-label', 'Arrange')
  $('reset').setAttribute('aria-label', 'Reset')
  const img = await picture(source.atlas)
  initial = atlas(img)
  items = initial.slice()
  if (source.content)
    items = await Promise.all(
      source.content.map((e, i) => (e.custom ? customItem(e) : { ...initial[i], ...e })),
    )
  for (const page of [...Object.keys(pages), 'Content']) btn($('tabs'), page, () => build(page))
  if (source.study && !location.hash && !source.project) location.hash = 'lab'
  showLab = mountLab($('collection'), initial, {
    help: about,
    settings: saveSettings,
    study: source.study,
    download: (study) => {
      // Always export only the original studies, even inside a customized offline file.
      const json = JSON.stringify({ publicUrl: source.publicUrl, atlas: source.atlas, study })
      const html = master.replace(/(<script type="application\/json" id="start">)[\s\S]*?(<\/script>)/,
        (_, a, b) => a + json + b)
      saveFile('Interaction-Lab-05.html', html, 'text/html;charset=utf-8')
    }
  })
  window.addEventListener('hashchange', route)
  document.fonts.ready.then(() => page.hidden ? showLab(true) : draw())
  new ResizeObserver(resize).observe(art)
  build('Shape')
  buttons()
  if (location.hash === '#lab') route()
  else {
    resize()
    play()
  }
}
start().catch(() => toast('This gallery could not load. Please reopen the page.'))
