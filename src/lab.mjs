import { clean, clamp, Motion, shareCode } from './design.mjs'
import { render, metrics } from './stage.mjs'

// A study is a title, a starting frame and a layout. The pair shares a
// playhead, so a drag in either pane advances both to the same frame.
const studies = [
  ['Stagger', 4, { style: 1, gap: 85, zoom: 87, bend: 0, depth: 0, fade: 36, blur: 0 }],
  ['Tilt', 4, { style: 1, gap: 85, zoom: 87, bend: 0, depth: 0, fade: 36, blur: 0 }],
  ['Type in motion', 0, { style: 2, stagger: -23, size: 137, typeBend: 97, notes: 0, blur: 2, fade: 39 }],
  ['Depth', 7, { style: 1, bend: 113, depth: 186, gap: 108, zoom: 116, fade: 18, blur: 1 }],
  ['Soft edges', 2, { style: 1, zoom: 108, gap: 96, stagger: 13, width: 46, blur: 24, fade: 96 }],
]
const width = 980, height = 478
export function comparison(stagger) {
  const flat = clean({ ...studies[0][2], tilt: 0, rise: 0 })
  const { dim, pitch } = metrics(width, height, flat)
  const tilt = Math.round(Math.atan(stagger * dim / (100 * pitch)) * 180 / Math.PI)
  return [{ ...flat, stagger }, { ...flat, tilt }]
}
export function mountLab(node, samples, { help, download, settings, study }) {
  node.innerHTML = `
    <header><h1 class="lab-home"></h1><nav><button id="about">Guide</button>
    <a href="#editor" class="open-editor">Open editor ↗</a></nav></header>
    <div class="shelf">
      <div class="lab-meta"><h2>05 &nbsp; Afterimage</h2><time datetime="2026-12-31">December 2026</time></div>
      <div class="pair"></div>
      <div class="compare">
        <label for="slope">Slope</label>
        <input id="slope" type="range" min="-45" max="45" value="-28">
        <button id="level">Level</button>
      </div>
      <p>Drag either row to move both. Stagger moves each frame up or down. Tilt rotates the frames along the slope.</p>
      <div class="more-studies"></div>
      <footer><span>Try a study in the editor, or take all five with you.</span>
      <div><button id="study-json">Save presets ↓</button><button id="study-html">Download HTML ↓</button></div></footer>
    </div>`
  const $ = (sel) => node.querySelector(sel)
  $('h1').innerHTML = document.getElementById('home').innerHTML
  $('#about').onclick = help
  $('#study-html').onclick = () => download({ slope: Number(slider.value), frame: Math.round(shared.image) })
  const slider = $('#slope')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  if (Number.isFinite(study?.slope)) slider.value = study.slope
  const shared = new Motion(Number.isFinite(study?.frame) ? study.frame : studies[0][1])
  let raf = 0, previous = 0
  function tick(t) {
    const dt = previous ? clamp(t - previous, 1, 64) : 16
    previous = t
    raf = 0
    for (const m of new Set(rows.map(r => r.motion))) {
      const linked = rows.filter(r => r.motion === m)
      if (!m.running) continue
      m.running = m.tick(t, dt, linked[0].data, reduced.matches)
      linked.forEach(r => r.draw())
      if (m.running) start()
    }
    if (!raf) previous = 0
  }
  function start() {
    if (!raf && !node.hidden) raf = requestAnimationFrame(tick)
  }
  const rows = studies.map(([name, index, data], i) => {
    const article = document.createElement('article')
    article.innerHTML = `<canvas tabindex="0" width="${width}" height="${height}" aria-label="${name}. Drag or use arrow keys."></canvas>
      <a aria-label="Open ${name} in editor"><span>${name} <small></small></span><span aria-hidden="true">↗</span></a>`
    $(i < 2 ? '.pair' : '.more-studies').append(article)
    const canvas = article.querySelector('canvas')
    const link = article.querySelector('a')
    const ctx = canvas.getContext('2d', { alpha: false })
    const off = document.createElement('canvas')
    const motion = i < 2 ? shared : new Motion(index)
    const row = {
      name, motion, data: clean({ tilt: 0, rise: 0, ...data }),
      draw() {
        if (node.hidden) return
        render(ctx, width, height, samples, row.data, motion, off)
        link.href = '#' + shareCode(row.data, motion.image)
        if (i < 2) article.querySelector('small').textContent = i ? row.data.tilt + '°' : row.data.stagger + '%'
      }
    }
    let drag
    function seek(n, held = false) {
      motion.seek(n, held)
      motion.running = true
      start()
    }
    canvas.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return
      drag = { start: e.clientX, base: motion.image }
      canvas.setPointerCapture(e.pointerId)
      seek(motion.image, true)
    }
    canvas.onpointermove = (e) => {
      if (drag && e.isPrimary) seek(drag.base + (drag.start - e.clientX) * 4 / canvas.clientWidth, true)
    }
    canvas.onpointerup = (e) => {
      if (!drag) return
      if (Math.abs(e.clientX - drag.start) < 4)
        seek(Math.round(drag.base) + (drag.start < canvas.getBoundingClientRect().left + canvas.clientWidth / 2 ? -1 : 1))
      else motion.release(performance.now(), row.data)
      drag = null
      motion.running = true
      start()
    }
    canvas.onpointercancel = canvas.onlostpointercapture = () => {
      if (!drag) return
      drag = null
      motion.release(performance.now(), row.data)
      motion.running = true
      start()
    }
    canvas.onkeydown = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        seek(Math.round(motion.goal) + (e.key === 'ArrowLeft' ? -1 : 1))
      }
    }
    return row
  })
  function pair() {
    const value = Number(slider.value)
    slider.style.setProperty('--val', ((value + 45) / 90 * 100) + '%')
    comparison(value).forEach((data, i) => {
      rows[i].data = data
      rows[i].draw()
    })
  }
  slider.oninput = pair
  $('#level').onclick = () => {
    slider.value = 0
    pair()
  }
  $('#study-json').onclick = () => settings(rows.map(({ name, data }) => ({ name, data })))
  pair()
  return (visible) => {
    node.hidden = !visible
    if (visible) {
      rows.forEach(row => row.draw())
      start()
    } else {
      cancelAnimationFrame(raf)
      raf = previous = 0
    }
  }
}
