import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Script } from 'node:vm'
import {
  clean,
  preset,
  presets,
  readCode,
  shareCode,
  readPresetFile,
  walkthrough,
  Motion,
  demoLength,
  pages,
} from './src/design.mjs'
import { comparison } from './src/lab.mjs'
import { arrange, hit } from './src/stage.mjs'
test('each share URL round trips geometry without publishing content', () => {
  presets.forEach(([,], i) => {
    const obj = preset(i)
    obj.offsets[8] = { x: -10, y: 8, rot: 15, size: 120 }
    const hash = shareCode({ ...obj, title: 'private', image: 'private', items: ['private'] }, 6)
    assert.ok(!hash.includes('private'))
    assert.deepEqual(readCode(hash), { index: 6, data: obj })
  })
  assert.equal(readCode('a1~9'), null)
  assert.equal(clean({ tilt: 720 }).tilt, 45)
})
test('old presets import six layout settings but no text or files', () => {
  const old = {
    format: 'story-portfolio-1',
    layouts: Array.from({ length: 6 }, () => ({
      tilt: -34,
      depth: 190,
      bend: 91,
      gap: 85,
      offsets: { p1: { x: -4, size: 100 } },
    })),
    items: [{ id: 'p1', body: 'SECRET' }],
  }
  const loaded = readPresetFile(old)
  assert.equal(loaded.length, 6)
  assert.equal(loaded[1].data.axis, 1)
  assert.equal(loaded[1].data.offsets[0].x, -4)
  assert.equal(loaded[1].data.tilt, -34)
  assert.ok(!JSON.stringify(loaded).includes('SECRET'))
})
test('the two tracks have independent inertia and settle after release', () => {
  const m = new Motion(),
    s = preset(0)
  m.seek(2.34, true)
  m.tick(1, 16, s)
  assert.ok(m.image > 0 && m.text > m.image)
  m.release(0, s)
  for (let i = 1; i < 500; i++) m.tick(i * 16, 16, s)
  assert.equal(m.image, 2)
  assert.equal(m.text, 2)
})
test('projection and selection at mobile, desktop and interpolated positions', () => {
  for (const [w, h] of [
    [320, 315],
    [390, 474],
    [1280, 411],
    [1440, 552],
    [1800, 878],
  ])
    for (let i = 0; i < presets.length; i++)
      for (let j = 0; j < 9; j += 0.5) {
        const l = arrange(w, h, preset(i), new Motion(j))
        for (const p of [...l.cards, ...l.labels])
          for (const v of Object.values(p)) if (typeof v === 'number') assert.ok(Number.isFinite(v))
        const card = l.cards.at(-1)
        if (card && Number.isInteger(j)) assert.equal(hit(l, card.x, card.y).i, j)
      }
})
test('demo reaches each control and loops back to the opening frame', () => {
  const values = new Set()
  for (let t = 0; t < demoLength; t += 1000 / 60) {
    const { s, goal, pointer } = walkthrough(t)
    assert.ok(Number.isFinite(goal))
    if (pointer?.down) values.add(pointer.key)
    assert.equal(s.style, 0)
  }
  assert.deepEqual(
    [...values],
    pages.Shape.map((p) => p[0]),
  )
  assert.deepEqual(walkthrough(demoLength).s, preset(0))
  assert.equal(walkthrough(demoLength).goal, 9)
})
test('public file is self-contained, in English, and includes only the original atlas and type license', () => {
  const html = readFileSync(new URL('dist/index.html', import.meta.url), 'utf8')
  const init = JSON.parse(html.match(/<script type="application\/json" id="start">(.+?)<\/script>/s)[1])
  assert.deepEqual(Object.keys(init), ['publicUrl', 'atlas'])
  assert.ok(init.atlas.startsWith('data:image/webp;base64,'))
  assert.ok(!/[\u4e00-\u9fff]|\/Users\/|127\.0\.0\.1|Dirty Hands|STORY|A studio opens/.test(html))
  assert.ok(html.includes('SIL OPEN FONT LICENSE'))
  new Script(html.match(/<script>(.+?)<\/script>/s)[1])
})

test('version one links preserve all positions, including the last per-frame override', () => {
  const old = 'a1~3~-5~86~110~7~49~100~100~6~0~0~100~74~100~0~0~6~8~7~220~0~0~0~1~30~8.-6.4.18.135'
  const data = preset(1)
  data.offsets[8] = { x: -6, y: 4, rot: 18, size: 135 }
  assert.deepEqual(readCode(old), { index: 3, data })
  assert.equal(readCode('a2~42'), null)
})
test('stagger moves only the cross-axis positions, including during the drag', () => {
  for (const [w,h] of [[360,420], [1280,430]]) for (const axis of [0,1]) {
    for (const value of [-45, -18, 23, 45]) {
      const m = new Motion(2.375)
      const s = { ...preset(0), axis, stagger: 0 }
      const flat = arrange(w,h,s,m)
      const step = arrange(w,h,{ ...s, stagger: value },m)
      for (const p of step.cards) {
        const before = flat.cards.find(q => q.i === p.i)
        assert.equal(p.rot, 0)
        assert.equal(axis ? p.y : p.x, axis ? before.y : before.x)
        const actual = axis ? before.x - p.x : p.y - before.y
        assert.ok(Math.abs(actual - p.d * flat.dim * value / 100) < 0.0001)
        assert.equal(p.w, before.w)
        assert.equal(p.h, before.h)
      }
    }
  }
})
test('lab uses one frame and matches the two slopes to within half a degree', () => {
  for (let n=-45; n<=45; n++) {
    const [a,b] = comparison(n)
    const [x,y] = [a,b].map(s=>arrange(980,478,s,new Motion(4)))
    const angle = layout => {
      const p = layout.cards.find(p=>p.i===5), q = layout.cards.at(-1)
      return Math.atan2(p.y-q.y,p.x-q.x)
    }
    assert.ok(Math.abs(angle(x)-angle(y)) <= Math.PI/360 + 0.00001)
    assert.equal(x.cards.at(-1).rot,0)
    if(n) assert.notEqual(y.cards.at(-1).rot,0)
    assert.equal(x.cards.at(-1).i,y.cards.at(-1).i)
  }
})
