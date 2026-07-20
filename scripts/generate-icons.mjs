/**
 * 用 sharp 从 SVG 生成 PWA 所需图标（192/512/maskable/apple-touch-icon）。
 * 运行：npm run icons
 */
import sharp from 'sharp'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const OUT = path.resolve(__dirname, '../docs/public')
fs.mkdirSync(OUT, { recursive: true })

const THEME = '#3eaf7c'

/** 生成 SVG：绿底白色「面」字。textScale 用于 maskable 缩小文字留出安全区。 */
function svg(textScale = 1) {
  const fontSize = Math.round(300 * textScale)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${THEME}"/>
  <text x="256" y="278" font-size="${fontSize}" font-weight="bold" fill="#ffffff"
        text-anchor="middle"
        font-family="Microsoft YaHei, PingFang SC, Source Han Sans, sans-serif">面</text>
</svg>`
}

const tasks = [
  { name: 'pwa-192.png', size: 192, textScale: 1 },
  { name: 'pwa-512.png', size: 512, textScale: 1 },
  { name: 'pwa-maskable-512.png', size: 512, textScale: 0.72 },
  { name: 'apple-touch-icon.png', size: 180, textScale: 1 }
]

for (const t of tasks) {
  await sharp(Buffer.from(svg(t.textScale))).resize(t.size, t.size).png().toFile(path.join(OUT, t.name))
  console.log('✓', t.name, `${t.size}x${t.size}`)
}

console.log('图标全部生成于 docs/public/')
