export const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n))
export const mod = (n, len) => ((n % len) + len) % len
export const dist = (n, mid, count) => mod(n - mid + count / 2, count) - count / 2
export const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t))
export const chapter = [
  ['Signal', 'A sail fills with salt air.'],
  ['Still life', 'A leaf casts a second shape.'],
  ['Undertow', 'White water folds into black.'],
  ['Vacant', 'A chair waits for the shade.'],
  ['Poppy', 'Light slips through the petals.'],
  ['Crossing', 'Two sails share the horizon.'],
  ['Reeds', 'The wind combs the grass.'],
  ['Passage', 'A slice of blue between walls.'],
  ['Adrift', 'A circle holds its place.'],
]
export const pages = {
  Shape: [
    ['stagger', 'Stagger', -45, 45, '%'],
    ['tilt', 'Tilt', -45, 45, '°'],
    ['bend', 'Curvature', 0, 150, '%'],
    ['depth', 'Depth', 0, 210, '%'],
    ['blur', 'Edge blur', 0, 28, 'px'],
    ['fade', 'Edge fade', 0, 100, '%'],
  ],
  Space: [
    ['zoom', 'Scale', 40, 160, '%'],
    ['gap', 'Spacing', 60, 170, '%'],
    ['rise', 'Bow', -50, 50, '%'],
    ['x', 'Horizontal', -40, 40, '%'],
    ['y', 'Vertical', -40, 40, '%'],
  ],
  Type: [
    ['size', 'Type size', 55, 155, '%'],
    ['typeBend', 'Type curve', 0, 150, '%'],
    ['spread', 'Type spacing', 58, 165, '%'],
    ['cx', 'Type offset', -50, 50, '%'],
    ['cy', 'Baseline', -50, 42, '%'],
  ],
  Motion: [
    ['damping', 'Text follow', 2, 25, '%'],
    ['lag', 'Image follow', 2, 25, '%'],
    ['snap', 'Snap', 1, 25, '%'],
    ['delay', 'Settle delay', 0, 600, ' ms', 10],
    ['speed', 'Auto glide', -40, 40, ''],
  ],
}
export const specs = Object.fromEntries(
  Object.values(pages)
    .flat()
    .map((p) => [p[0], p]),
)
export const defaults = {
  stagger: 0,
  tilt: -5,
  bend: 86,
  depth: 110,
  blur: 7,
  fade: 49,
  zoom: 100,
  gap: 100,
  rise: 6,
  x: 0,
  y: 0,
  size: 100,
  typeBend: 74,
  spread: 100,
  cx: 0,
  cy: 0,
  damping: 6,
  lag: 8,
  snap: 7,
  delay: 220,
  speed: 0,
  axis: 0,
  style: 0,
  notes: 1,
  width: 30,
  offsets: {},
}
export const presets = [
  ['Steps', { stagger: -18, tilt: 0, rise: 0, blur: 5, fade: 43, zoom: 96 }],
  ['Sea air', {}],
  [
    'Long arc',
    {
      bend: 120,
      zoom: 98,
      gap: 122,
      tilt: -12,
      y: 6,
      depth: 112,
      cx: 1,
      rise: 0,
      offsets: { 1: { x: -4, y: 0, rot: 0, size: 100 } },
    },
  ],
  [
    'Vertical',
    {
      axis: 1,
      bend: 91,
      zoom: 78,
      gap: 85,
      tilt: -34,
      y: -1,
      depth: 190,
      cx: 38,
      cy: -12,
      fade: 27,
      blur: 5,
      rise: 0,
    },
  ],
  [
    'Diagonal',
    { bend: 82, zoom: 101, gap: 103, tilt: -18, y: 1, depth: 100, cy: -8, blur: 2, fade: 18, rise: 0 },
  ],
  [
    'Scatter',
    {
      axis: 2,
      bend: 135,
      zoom: 100,
      gap: 106,
      tilt: 0,
      y: 1,
      depth: 190,
      cy: 3,
      size: 106,
      fade: 12,
      blur: 2,
      rise: 0,
    },
  ],
  [
    'Dissolve',
    { bend: 35, gap: 92, zoom: 113, fade: 97, blur: 23, width: 43, tilt: 2, rise: 4, typeBend: 114 },
  ],
  [
    'Contact sheet',
    { bend: 0, tilt: 0, depth: 0, blur: 0, fade: 0, gap: 77, zoom: 83, rise: 0, typeBend: 0, spread: 81 },
  ],
  ['Headlines', { style: 2, blur: 6, fade: 53, size: 136, typeBend: 120, spread: 93, tilt: 0 }],
]
export const keys = [...Object.keys(specs), 'axis', 'style', 'notes', 'width']
export function clean(raw = {}) {
  const out = { ...defaults, offsets: {} }
  for (const key of keys) {
    const [, , min, max] = specs[key] || [
      0,
      0,
      key === 'width' ? 8 : 0,
      key === 'width' ? 48 : key === 'notes' ? 1 : 2,
    ]
    if (Number.isFinite(raw[key])) out[key] = clamp(Math.round(raw[key]), min, max)
  }
  for (let i = 0; i < 9; i++) {
    const p = raw.offsets?.[i]
    if (!p) continue
    const n = (v, limit) => (Number.isFinite(v) ? clamp(Math.round(v), -limit, limit) : 0)
    out.offsets[i] = {
      x: n(p.x, 70),
      y: n(p.y, 70),
      rot: n(p.rot, 90),
      size: clamp(n(p.size, 200) || 100, 40, 200),
    }
  }
  return out
}
export const preset = (i) => clean(presets[i][1])
export function shareCode(raw, index) {
  const s = clean(raw)
  const offsets = Object.entries(s.offsets).map(([i, p]) => [i, p.x, p.y, p.rot, p.size].join('.'))
  return ['a2', mod(Math.round(index), 9), ...keys.map((k) => s[k]), ...offsets].join('~')
}
export function readCode(hash) {
  const [version, i, ...vals] = hash.split('~')
  const fields = version === 'a1' ? keys.slice(1) : keys
  if (
    !['a1', 'a2'].includes(version) ||
    !/^\d$/.test(i) ||
    vals.length < fields.length ||
    vals.length > fields.length + 9 ||
    hash.length > 480
  )
    return null
  const offsets = {}
  for (const str of vals.slice(fields.length)) {
    const [j, x, y, rot, size] = str.split('.').map(Number)
    if (Number.isInteger(j) && j >= 0 && j < 9) offsets[j] = { x, y, rot, size }
  }
  return {
    index: mod(+i, 9),
    data: clean({ ...Object.fromEntries(fields.map((k, n) => [k, Number(vals[n])])), offsets }),
  }
}
export function readPresetFile(json) {
  if (json?.format === 'story-portfolio-1' && json.layouts?.length === 6) {
    return json.layouts.map((l, i) => {
      const offsets = {}
      for (const [j, item] of (json.items || []).slice(0, 9).entries()) {
        if (l.offsets?.[item.id]) offsets[j] = l.offsets[item.id]
      }
      const data = clean({
        ...l,
        offsets,
        axis: i === 1 ? 1 : i === 3 ? 2 : 0,
        style: i === 4 ? 2 : 0,
        lag: json.lag,
        damping: json.damping,
        delay: json.delay,
        snap: json.snap,
        notes: json.caption ? 1 : 0,
        rise: 0,
      })
      return { name: ['Arc', 'Vertical', 'Diagonal', 'Scatter', 'Index', 'Showcase'][i], data }
    })
  }
  if (json?.format === 'afterimage-1' && Array.isArray(json.presets) && json.presets.length)
    return json.presets
      .slice(0, 60)
      .map((p) => ({ name: String(p.name || 'Untitled').slice(0, 32), data: clean(p.data) }))
  throw Error('Choose an Afterimage or Portfolio JSON file.')
}
export class Motion {
  constructor(i = 0) {
    this.reset(i)
  }
  reset(i) {
    this.goal = this.text = this.image = i
    this.deadline = Infinity
    this.pinned = false
  }
  seek(n, hold = false) {
    this.goal = n
    this.deadline = Infinity
    this.pinned = hold
  }
  release(t, s) {
    this.pinned = false
    this.deadline = t + s.delay
  }
  tick(t, ms, s, reduced = false) {
    if (reduced) {
      this.text = this.image = this.goal = this.pinned ? this.goal : Math.round(this.goal)
      return false
    }
    let steps = clamp(ms * 0.06, 0.02, 4)
    const auto = s.speed && !this.pinned && !Number.isFinite(this.deadline)
    while (steps > 0) {
      const f = Math.min(steps, 1)
      steps -= f
      const gain = (n) => 1 - (1 - n / 100) ** f
      if (auto) this.goal += (s.speed * f) / 1200
      if (t >= this.deadline) {
        const end = Math.round(this.goal)
        this.goal += (end - this.goal) * gain(s.snap)
        if (Math.abs(this.goal - end) < 0.0005) {
          this.goal = end
          this.deadline = Infinity
        }
      }
      this.text += (this.goal - this.text) * gain(s.damping)
      this.image += (this.text - this.image) * gain(s.lag)
    }
    if (
      auto ||
      Number.isFinite(this.deadline) ||
      Math.abs(this.image - this.goal) + Math.abs(this.text - this.goal) > 0.00002
    )
      return true
    this.text = this.image = this.goal
    return false
  }
}
// One timeline controls both the in-page walkthrough and the silent film.
export const demoLength = 18200
const cues = [
  [520, 1460, 'stagger', 28],
  [1540, 2130, 'stagger', 0],
  [2390, 3210, 'tilt', -17],
  [3290, 3680, 'tilt', 0],
  [3920, 5380, 'bend', 143],
  [5610, 6190, 'bend', 64],
  [6860, 8360, 'depth', 206],
  [9130, 10550, 'blur', 25],
  [11270, 12660, 'fade', 100],
  [14000, 15350, 'tilt', -10],
  [15650, 17700, 'reset', 0],
]
export function walkthrough(ms) {
  const opening = preset(0)
  const s = { ...opening }
  let pointer = null
  for (const [i, [a, b, k, to]] of cues.entries()) {
    if (i > 0 && ms < a) {
      const [, end, lastKey] = cues[i - 1]
      if (ms > end && k !== 'reset') {
        const v = smooth((ms - end) / (a - end))
        pointer = { key: k, from: lastKey, alpha: 1, u: v, down: false }
      }
      break
    }
    if (ms < a - 470) break
    const u = smooth((ms - a) / (b - a))
    if (k === 'reset') {
      for (const name of keys) s[name] = Math.round(s[name] + (opening[name] - s[name]) * u)
      break
    }
    const from = s[k]
    s[k] = Math.round(from + (to - from) * u)
    if (ms < b + 300)
      pointer = {
        key: k,
        down: ms >= a && ms < b,
        alpha:
          i === 0 ? smooth((ms - a + 470) / 260) : i === cues.length - 2 ? smooth((b + 300 - ms) / 300) : 1,
      }
  }
  const goal =
    smooth((ms - 420) / 1350) +
    2 * smooth((ms - 4240) / 1900) +
    2 * smooth((ms - 7600) / 1740) +
    2 * smooth((ms - 11750) / 2000) +
    2 * smooth((ms - 14400) / 1710)
  if (pointer?.from) {
    const col = (k) => pages.Shape.findIndex(([v]) => v === k)
    const ratio = (k) => (s[k] - specs[k][2]) / (specs[k][3] - specs[k][2])
    pointer.prev = col(pointer.from)
    pointer.rel = ratio(pointer.from)
    pointer.lift = pointer.from === pointer.key ? 0 : -24 * Math.sin(pointer.u * Math.PI)
  }
  return { s, goal, pointer }
}
