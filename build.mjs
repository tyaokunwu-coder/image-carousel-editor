import { build } from 'esbuild'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const read = (path) => readFileSync(path, 'utf8')
const compile = async (entry) =>
  (
    await build({
      entryPoints: ['src/' + entry],
      absWorkingDir: process.cwd(),
      target: 'es2022',
      write: false,
      bundle: true,
      minify: true,
      charset: 'utf8',
      loader: { '.woff2': 'dataurl' },
    })
  ).outputFiles[0].text
const style = await compile('main.css'),
  app = await compile('app.mjs')
const config = {
  publicUrl: 'https://afterimage-carousel.tyaokunwu.chatgpt.site/',
  atlas: 'data:image/webp;base64,' + readFileSync('assets/coast.webp').toString('base64'),
}
const html = read('src/base.html')
  .replace('/* CSS */', () => style)
  .replace('/* JS */', () => app)
  .replace('/* LICENSE */', () => read('assets/LICENSE-DM-Sans.txt'))
  .replace('id="start">{}', () => 'id="start">' + JSON.stringify(config))
mkdirSync('dist', { recursive: true })
writeFileSync('dist/index.html', html)
console.log('Afterimage', html.length)
