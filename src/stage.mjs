import { smooth, clamp, mod, dist, chapter } from './design.mjs'
export const paper = '#fff',
  black = '#181816',
  accent = '#df3b20'
export const serif = '"Times New Roman", Times, serif'
export const sans = 'Orbit, Arial, sans-serif'
export function atlas(pic) {
  const grid = pic.width / 3
  return chapter.map(([title, note], i) => ({
    title,
    note,
    pic,
    left: (i % 3) * grid + 3,
    top: Math.floor(i / 3) * grid + 3,
    width: grid - 6,
    height: grid - 6,
  }))
}
export function fit(c, text, max) {
  if (c.measureText(text).width <= max) return text
  let t = text
  while (t.length && c.measureText(t + '…').width > max) t = t.slice(0, -1)
  return t + '…'
}
export function type(c, t, x, y, font, color = black, align = 'left', spacing = 0, max = Infinity) {
  c.fillStyle = color
  c.font = font
  c.textAlign = align
  c.textBaseline = 'middle'
  c.letterSpacing = spacing + 'px'
  c.fillText(fit(c, t, max), x, y)
}
const rad = Math.PI / 180
const spreads = [
  [0, 0, 1],
  [0.29, -0.15, 0.61],
  [0.384, 0.19, 0.56],
  [0.18, 0.31, 0.37],
  [0.066, -0.354, 0.24],
  [-0.19, -0.29, 0.38],
  [-0.386, -0.12, 0.44],
  [-0.295, 0.22, 0.69],
  [-0.17, 0.04, 0.31],
]
const ratios = [0.82, 1, 0.84, 0.825, 1.05, 1.13, 0.83, 0.8, 1]
export function metrics(w, h, s) {
  const small = w < 710,
    vertical = s.axis === 1,
    scatter = s.axis === 2
  const dim =
    small && vertical
      ? Math.min(w * 0.44, h * 0.39)
      : small
        ? Math.min(w * 0.615, h * 0.584)
        : vertical
          ? Math.min(w * 0.3, h * 0.44)
          : Math.min(w * 0.218, h * 0.588)
  const pitch =
    ((vertical && small
      ? Math.min(w * 0.6, h * 0.49)
      : small
        ? w * 0.708
        : vertical
          ? h * 0.485
          : w * 0.251) *
      s.gap) /
    100
  return { w, h, small, vertical, scatter, dim, pitch }
}
function projection(d, bend, depth) {
  const k = Math.max(0.0001, bend * 0.0044)
  const a = d * k,
    cos = Math.cos(a),
    z = (1 - cos) * depth * 0.01
  const f = 1 / (1 + 0.24 * z)
  return {
    x: (Math.sin(a) / k) * f,
    scale: 1 / (1 + 1.19 * z),
    angle: a,
    face: clamp((cos - 0.16 - (0.1 * depth) / 100) * 2.5),
  }
}
function photograph(c, obj, p, vertical) {
  const { w, h, angle, curve, strength } = p
  const image = obj.pic
  const crop = Math.max(w / obj.width, h / obj.height)
  const sw = w / crop,
    sh = h / crop
  const sx = obj.left + (obj.width - sw) * 0.5,
    sy = obj.top + (obj.height - sh) * 0.5
  const count = Math.abs(curve) < 0.0001 ? 1 : Math.ceil(clamp((vertical ? h : w) * 0.145, 18, 58))
  // Each strip samples the tangent of the same cylinder. The silhouette stays continuous.
  if (count === 1) {
    c.drawImage(image, sx, sy, sw, sh, -w / 2, -h / 2, w, h)
    return
  }
  const along = vertical ? h : w,
    across = vertical ? w : h
  const a0 = Math.sin(angle - curve / 2),
    a1 = Math.sin(angle + curve / 2),
    den = Math.max(0.001, a1 - a0)
  const at = (u) => along * ((Math.sin(angle + curve * (u - 0.5)) - a0) / den - 0.5)
  let from = at(0)
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count
    const to = at((i + 1) / count)
    if (to > from) {
      const span = to - from + 0.75
      const height = across * (1 + strength * (Math.cos(angle + curve * (t - 0.5)) - Math.cos(angle)))
      if (vertical)
        c.drawImage(
          image,
          sx,
          sy + (i * sh) / count,
          sw,
          sh / count + 0.5,
          -height / 2,
          from - 0.375,
          height,
          span,
        )
      else
        c.drawImage(
          image,
          sx + (i * sw) / count,
          sy,
          sw / count + 0.5,
          sh,
          from - 0.375,
          -height / 2,
          span,
          height,
        )
    }
    from = to
  }
}
export function arrange(w, h, s, m, n = 9) {
  const l = metrics(w, h, s),
    { small, vertical, scatter, dim, pitch } = l
  const tx = s.x * w * 0.01,
    ty = s.y * h * 0.01
  const tilt = s.tilt * rad * (small && vertical ? 0.48 : 1),
    lim = small ? 0.76 : 1
  // Signed distance is continuous throughout the drag. One slot changes
  // the cross-axis position by a fraction of the base frame size.
  const step = (s.stagger || 0) * dim / 100
  let cards = [],
    labels = []
  const baseline = small ? 0.809 : 0.821
  for (let i = 0; i < n; i++) {
    const d = dist(i, m.image, n),
      e = dist(i, m.text, n)
    const o = s.offsets[i] || { x: 0, y: 0, size: 100, rot: 0 }
    const a = projection(d, s.bend, s.depth)
    let u = pitch * a.x,
      dep = a.scale,
      face = a.face * smooth((4.5 - Math.abs(d)) / 0.6),
      angle = a.angle
    const tangent = clamp(Math.cos(angle), 0.08, 1)
    let x = u * Math.cos(tilt),
      y = d * step + lim * u * Math.sin(tilt) - s.rise * 0.009 * h * Math.min(1.45, d * d * 0.45)
    let rot = tilt * 0.8,
      scale = 1
    if (vertical) {
      const tmp = x
      x = -y
      y = tmp
    }
    if (scatter) {
      const z = mod(d, 9),
        j = Math.floor(z),
        p = z - j
      const interp = (k) => spreads[j][k] * (1 - p) + spreads[(j + 1) % 9][k] * p
      const xs = interp(0) * w * (small ? 1.51 : 1),
        ys = interp(1) * h * (small ? 0.84 : 1)
      x = ((xs * Math.cos(tilt) - ys * Math.sin(tilt)) * s.gap) / 100
      y = ((xs * Math.sin(tilt) + ys * Math.cos(tilt)) * s.gap) / 100
      y += xs * step / pitch
      scale = interp(2)
      dep = 1 - 0.05 * s.depth * 0.01 * Math.abs(d)
      angle = (xs / w) * s.bend * 0.009
      face = smooth((4.5 - Math.abs(d)) / 0.59)
    }
    const z = ((((dim * (scatter ? 0.91 : 1) * s.zoom) / 100) * o.size) / 100) * dep * scale
    const orient = scatter ? 1 : tangent
    const w0 = z * Math.min(1, ratios[i]) * (vertical ? 1 : orient),
      h0 = (z / Math.max(1, ratios[i])) * (vertical ? orient : 1)
    const px = w * (vertical ? (small ? 0.717 : 0.635) : 0.5) + x + tx + w * o.x * 0.01,
      py =
        h *
          (vertical
            ? 0.5
            : scatter
              ? 0.423
              : s.style === 1
                ? 0.5
                : 0.405 - 0.052 * smooth((Math.abs(s.tilt) - 5) / 14)) +
        y +
        ty +
        h * o.y * 0.01
    if (face > 0.002 && s.style !== 2)
      cards.push({
        i,
        d,
        x: px,
        y: py,
        w: w0,
        h: h0,
        alpha: face,
        angle,
        curve: scatter ? 0 : clamp((s.bend * 0.0044 * dim * s.zoom * 0.01) / pitch, 0, 0.57),
        strength: s.depth * 0.004,
        rot: rot + rad * o.rot,
      })
    const textOnly = s.style === 2
    const b = projection(e, s.typeBend, Math.max(36, s.depth * 0.56))
    let size =
      clamp(small ? Math.min(w * 0.09, h * 0.085) : Math.min(w * 0.034, h * 0.092), small ? 23 : 27, 64) *
      s.size *
      0.01 *
      (textOnly ? 1.45 : 1)
    const advance =
      (vertical ? h * 0.32 : small ? w * 0.737 : w * (textOnly ? 0.36 : 0.264)) * s.spread * 0.01
    const side = b.x * advance
    const sideTilt = tilt * 0.59
    let lx = w * 0.5 + side,
      ly = h * (textOnly ? 0.48 : baseline) - Math.abs(1 - b.scale) * h * 0.17
    if (vertical && !textOnly) {
      lx = w * (small ? 0.227 : 0.185) + Math.abs(e) * w * 0.012
      lx -= clamp(e * step * 0.34, -0.12 * w, 0.12 * w)
      ly = h * 0.51 + side
    } else if (textOnly) {
      ly += e * step + side * Math.sin(sideTilt)
    } else if (!scatter) {
      ly += clamp(e * step * 0.62 + side * Math.sin(sideTilt), -h * 0.1, h * 0.123)
      if (!small && Math.abs(tilt) > 0.17) ly += Math.sign(side * tilt) * smooth(Math.abs(e)) * 0.036 * h
    }
    // Vertical presets use a side column. Old 38% offsets refer to the right-hand rail.
    lx += w * 0.01 * (vertical && !textOnly ? s.cx * (small ? 0.106 : 0.275) : s.cx)
    ly += h * s.cy * 0.01
    if (!vertical && !textOnly && !scatter && s.cy >= -12) {
      const centerY = (0.794 + Math.max(0, s.y - 3) * 0.01) * h
      ly += Math.max(0, centerY - ly) * smooth(1 - Math.abs(e))
    }
    if (vertical && small && !textOnly) size = Math.min(size, w * 0.066)
    let alpha =
      b.face *
      smooth((4.5 - Math.abs(e)) / 0.65) *
      (textOnly ? 0.68 + 0.32 * Math.exp(-Math.abs(e)) : 0.32 + 0.68 * Math.exp(-2 * e * e))
    if (scatter && !textOnly) alpha *= smooth(1 - Math.abs(e))
    if (!textOnly && !vertical && !scatter)
      alpha *= 1 - smooth((Math.abs(e) - 0.45) * 1.75) * smooth((e * (tilt + step / pitch) - 0.076) / 0.145)
    if (!textOnly && s.notes && Math.abs(e) > 0.5)
      alpha *= smooth((h - ly - scale * size * 0.7) / Math.max(10, size * 0.55))
    if (s.style !== 1 && alpha > 0.004)
      labels.push({
        i,
        d: e,
        x: lx,
        y: ly,
        font: size,
        scale: b.scale,
        compress: Math.max(0.22, Math.cos(b.angle)),
        angle: b.angle,
        alpha,
        advance,
        vertical: vertical && !textOnly,
        textOnly,
      })
  }
  return {
    cards: cards.sort((a, b) => Math.abs(b.d) - Math.abs(a.d)),
    labels: labels.sort((a, b) => Math.abs(b.d) - Math.abs(a.d)),
    ...l,
  }
}
// A progressive edge lens. Compose a lower-resolution blurred copy only on the outer bands.
function lens(c, w, h, s, v, off) {
  const span = v ? h : w,
    extent = span * s.width * 0.01
  const grad = () => c.createLinearGradient(0, 0, v ? 0 : w, v ? h : 0)
  const frac = extent / span
  if (s.blur > 0 && off) {
    const main = c.canvas
    const divisor = s.blur > 10 ? 4 : 2
    const dx = Math.max(1, Math.round(w / divisor)),
      dy = Math.max(1, Math.round(h / divisor))
    if (off.width !== dx || off.height !== dy) {
      off.width = dx
      off.height = dy
    }
    const g = off.getContext('2d')
    g.clearRect(0, 0, dx, dy)
    g.filter = 'blur(' + s.blur / divisor + 'px)'
    g.drawImage(main, 0, 0, dx, dy)
    g.filter = 'none'
    const mask = g.createLinearGradient(0, 0, v ? 0 : dx, v ? dy : 0)
    for (const [t, k] of [
      [0, 1],
      [frac * 0.32, 0.96],
      [frac * 0.72, 0.3],
      [frac, 0],
      [1 - frac, 0],
      [1 - frac * 0.72, 0.3],
      [1 - frac * 0.32, 0.96],
      [1, 1],
    ])
      mask.addColorStop(t, 'rgba(255,255,255,' + k + ')')
    g.globalCompositeOperation = 'destination-in'
    g.fillStyle = mask
    g.fillRect(0, 0, dx, dy)
    g.globalCompositeOperation = 'source-over'
    c.fillStyle = paper
    c.drawImage(off, 0, 0, w, h)
  }
  if (s.fade > 0) {
    const mask = grad()
    for (const [t, k] of [
      [0, 1],
      [frac * 0.25, 0.76],
      [frac * 0.66, 0.22],
      [frac, 0],
      [1 - frac, 0],
      [1 - frac * 0.66, 0.22],
      [1 - frac * 0.25, 0.76],
      [1, 1],
    ])
      mask.addColorStop(t, 'rgba(255,255,255,' + (k * s.fade) / 100 + ')')
    c.fillStyle = mask
    c.fillRect(0, 0, w, h)
  }
}
export function render(c, w, h, items, s, m, off, selection = -1, drag = false) {
  const l = arrange(w, h, s, m)
  c.fillStyle = paper
  c.fillRect(0, 0, w, h)
  for (const p of l.cards) {
    c.save()
    c.translate(p.x, p.y)
    c.rotate(p.rot)
    c.globalAlpha = p.alpha
    photograph(c, items[p.i], p, l.vertical)
    if (p.i === selection && drag) {
      c.strokeStyle = accent
      c.lineWidth = 1
      c.setLineDash([4, 4])
      c.strokeRect(-p.w / 2 - 5, -p.h / 2 - 5, p.w + 10, p.h + 10)
    }
    c.restore()
  }
  for (const p of l.labels) {
    const { i, x, y, alpha, compress, scale, font, vertical, advance, textOnly } = p
    const item = items[i]
    c.save()
    c.translate(x, y)
    c.globalAlpha = alpha
    const width = vertical ? w * (l.small ? 0.42 : 0.3) : advance * 0.86
    if (textOnly) c.rotate(s.tilt * rad * 0.43)
    c.scale(scale * (vertical ? 1 : compress), scale * (vertical ? compress : 1))
    const maxFont = Math.min(font, width / Math.max(2, item.title.length * 0.435))
    const fontSize = Math.max(Math.min(maxFont, font), font * 0.55)
    const pad = fontSize * 0.48
    const no = String(i + 1).padStart(2, '0')
    const minor = clamp(fontSize * 0.336, 13, 18)
    type(c, item.title, 0, 0, fontSize + 'px ' + serif, black, 'center', -fontSize * 0.053, width)
    if (s.notes && !(l.small && vertical)) {
      c.globalAlpha = alpha * clamp(1.42 - Math.abs(p.d) * 0.61, 0.36, 1)
      type(
        c,
        item.note,
        0,
        pad + minor * 1.24,
        minor + 'px ' + sans,
        '#595954',
        'center',
        -0.15,
        width * 1.068,
      )
    }
    if (textOnly)
      type(
        c,
        no,
        0,
        -fontSize * 0.856,
        'italic ' + clamp(font * 0.35, 15, 30) + 'px ' + serif,
        accent,
        'center',
      )
    c.restore()
  }
  lens(c, w, h, s, l.vertical, off)
  return l
}
export function hit(l, x, y) {
  for (const a of [...l.labels].reverse())
    if (Math.abs(x - a.x) < a.advance * 0.41 && Math.abs(y - a.y) < a.font * 1.05)
      return { i: a.i, type: 'label' }
  for (const p of [...l.cards].reverse()) {
    const u = x - p.x,
      v = y - p.y
    if (
      Math.abs(u * Math.cos(p.rot) + v * Math.sin(p.rot)) < p.w * 0.5 &&
      Math.abs(v * Math.cos(p.rot) - u * Math.sin(p.rot)) < p.h * 0.5
    )
      return { i: p.i, type: 'image' }
  }
  return { type: 'stage', i: -1 }
}
