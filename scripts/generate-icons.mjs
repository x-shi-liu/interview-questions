/**
 * 用 sharp 从 SVG 生成 PWA 所需图标（192/512/maskable/apple-touch-icon）。
 * 纯图形设计（不依赖字体），避免中文字符在 SVG 渲染时被替换成 Unicode 码点。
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

/**
 * 图标：绿底 + 白色卡片 + 几道横线（象征题库/笔记）。
 * 纯 SVG 矩形，无文字，无需字体即可正确渲染。
 * 卡片居中且四周留有充足边距，同时满足 maskable 安全区。
 */
function svg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${THEME}"/>
  <rect x="120" y="104" width="272" height="304" rx="28" fill="#ffffff"/>
  <rect x="160" y="168" width="148" height="22" rx="11" fill="${THEME}"/>
  <rect x="160" y="214" width="192" height="22" rx="11" fill="${THEME}"/>
  <rect x="160" y="260" width="128" height="22" rx="11" fill="${THEME}"/>
  <rect x="160" y="306" width="172" height="22" rx="11" fill="${THEME}"/>
  <rect x="160" y="352" width="96" height="22" rx="11" fill="${THEME}"/>
</svg>`
}

const tasks = [
  { name: 'pwa-192.png', size: 192 },
  { name: 'pwa-512.png', size: 512 },
  { name: 'pwa-maskable-512.png', size: 512 },
  { name: 'apple-touch-icon.png', size: 180 }
]

for (const t of tasks) {
  await sharp(Buffer.from(svg())).resize(t.size, t.size).png().toFile(path.join(OUT, t.name))
  console.log('✓', t.name, `${t.size}x${t.size}`)
}

console.log('图标全部生成于 docs/public/')
