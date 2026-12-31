# Afterimage · Interaction Lab 05

[Try the two diagonals](https://afterimage-carousel.tyaokunwu.chatgpt.site/#lab) · [Open the full editor](https://afterimage-carousel.tyaokunwu.chatgpt.site/)

A small, single-file gallery editor. Drag one row to move both. Watch the horizon in the sailboat photo as you change the slope.

![Two rows of the same photographs. Stagger keeps every horizon level while Tilt turns the frames.](comparison.jpg)

## A 30-second experiment

1. Set **Slope** to an extreme. Compare the edges of the blue chair in the two rows.
2. Press **Level**. Both rows line up. Drag to a different image and try again.
3. Click a study title to bring its frame and settings into the editor. Start with **Shape**, then open **Motion**. Lower **Image follow** to see how the pictures arrive after the words.
4. Use **Content** to try your own nine photos and captions. **Share → Copy link** carries only the layout and frame number. **Share → Download HTML** also embeds your images and text in a file. Anyone you send that file to can see those images and words.

Open `dist/index.html` directly for offline use. The small Interaction Lab link at the top left opens the collection. Load `studies.json` using **Presets → Import JSON**. The five presets also work in the live editor.

## Why the two diagonals feel different

For each frame let `d` be its signed distance from the active frame, including fractions while the pointer is moving. In a straight row with Tilt and Bow at zero, the essential stagger calculation is

```js
const step = baseSize * stagger / 100
const x = centerX + d * pitch
const y = centerY + d * step
```

A base size of 240 px at −20% raises each frame by 48 px. The center stays put. Each horizon stays level. For the Tilt example, the rail angle is approximately `Math.atan2(step, pitch)`. The renderer turns the photographs by 80% of that angle. The two examples share a single motion controller so you can isolate the effect of orientation. The editor also supports vertical, curved and scattered layouts.

## Run from source

Use Node.js 20 or newer with npm.

```sh
npm ci
npm test
npm run build
```

The build inlines the CSS, JavaScript, type and image atlas in `dist/index.html`. There is no runtime service to configure. A static host can serve the contents of `dist/`. Before publishing your own deployment, set the layout URL in `build.mjs` and the preview image URL in `src/base.html` to your own addresses. Rebuild afterwards.

## Read the source

- [src/lab.mjs](src/lab.mjs) holds the linked comparison, the study list and download actions. Append a title, a zero-based frame and a settings object to the study list to try another idea.
- [src/stage.mjs](src/stage.mjs) computes each card’s position and draws pictures, captions and the edge lens.
- [src/design.mjs](src/design.mjs) defines parameter ranges, the two follow rates, the preset format and both versions of share links.
- [src/app.mjs](src/app.mjs) connects controls, undo, local saves, content and export.
- [test.mjs](test.mjs) checks projection, matched slopes, legacy links, gesture settling, export content and demo timing.

The editor supports arrow keys, Enter, P for preview, Escape and Undo. With reduced motion enabled, direct navigation settles immediately. The guided animation runs on request.

## Credits and permissions

Nine AI-generated coastal images and original captions were made for this study. DM Sans is distributed under the [SIL Open Font License](assets/LICENSE-DM-Sans.txt). The serif typeface comes from the viewer’s system. No third-party reference site assets are included.

No open-source license has been granted for the project code or the gallery artwork in this snapshot. The font keeps its own license.
