import fs from 'node:fs'

// 字符遍历 slugify（与 sidebar.ts 完全一致）
function slugify(s) {
  let out = ''
  for (const ch of s.normalize('NFKD')) {
    const code = ch.codePointAt(0)
    if (
      (code >= 48 && code <= 57) ||
      (code >= 65 && code <= 90) ||
      (code >= 97 && code <= 122) ||
      code > 127
    ) {
      out += ch
    } else {
      out += '-'
    }
  }
  return out
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/^([0-9])/, '_$1')
    .toLowerCase()
}

const dist = 'docs/.vitepress/dist'
const files = fs.readdirSync('docs').filter((f) => /^[0-9]+-.*\.md$/.test(f)).sort()

let total = 0
let ok = 0
const bad = []

for (const f of files) {
  const md = fs.readFileSync('docs/' + f, 'utf-8')
  const titles = []
  let inFence = false
  for (const line of md.split(/\r?\n/)) {
    if (/^\s*(`{3,}|~{3,})/.test(line)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    const m = line.match(/^###\s+(.+?)\s*$/)
    if (m) titles.push(m[1])
  }

  const html = fs.readFileSync(dist + '/' + f.replace(/\.md$/, '.html'), 'utf-8')
  const ids = [...html.matchAll(/<h3 id="([^"]+)"/g)].map((m) => m[1])

  for (let i = 0; i < titles.length; i++) {
    total++
    const expected = slugify(titles[i])
    const actual = ids[i]
    if (expected === actual) ok++
    else bad.push({ file: f, title: titles[i], expected, actual })
  }
}

console.log(`题目总数: ${total}  匹配: ${ok}  不匹配: ${bad.length}`)
for (const b of bad.slice(0, 20)) {
  console.log('  ✗', b.file, '|', b.title)
  console.log('     期望:', b.expected)
  console.log('     实际:', b.actual)
}
process.exit(bad.length ? 1 : 0)
