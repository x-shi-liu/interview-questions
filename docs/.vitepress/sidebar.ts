import fs from 'node:fs'
import path from 'node:path'

export interface SidebarItem {
  text: string
  link?: string
  items?: SidebarItem[]
  collapsed?: boolean
}

/**
 * 与 VitePress 内部一致的标题锚点 slug 规则（等价于 VitePress 1.6 源码）。
 * 用字符遍历实现，避开 Unicode 转义在写入时被转成实际字符的问题，
 * 确保侧边栏链接的 #锚点 与页面 h 标签 id 严格匹配，点题目能精确跳转。
 *
 * 流程：NFKD 标准化 → 保留「字母/数字/非ASCII(中文)」，其余(空格/标点/下划线)替换为「-」
 *      → 合并连续「-」→ 去首尾「-」→ 数字开头补「_」→ 小写。
 */
function slugify(s: string): string {
  let out = ''
  for (const ch of s.normalize('NFKD')) {
    const code = ch.codePointAt(0)!
    if (
      (code >= 48 && code <= 57) || // 0-9
      (code >= 65 && code <= 90) || // A-Z
      (code >= 97 && code <= 122) || // a-z
      code > 127 // 中文等非 ASCII 保留
    ) {
      out += ch
    } else {
      out += '-' // 空格、标点、下划线等 → -
    }
  }
  return out
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/^([0-9])/, '_$1')
    .toLowerCase()
}

interface ParsedDoc {
  title: string
  sections: { text: string; questions: string[] }[]
}

/**
 * 解析单个 md：提取文件标题(#)、章节(##)、题目(###)。
 * 关键：跳过代码块围栏内的行，避免把代码注释（如 `# 配置 Seata`）误判为标题。
 */
function parseMd(filePath: string): ParsedDoc {
  const content = fs.readFileSync(filePath, 'utf-8')
  const lines = content.split(/\r?\n/)
  let inFence = false
  let title = ''
  const sections: { text: string; questions: string[] }[] = []

  for (const line of lines) {
    // 代码围栏（``` 或 ~~~）切换状态
    if (/^\s*(`{3,}|~{3,})/.test(line)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue

    let m: RegExpMatchArray | null = null
    if ((m = line.match(/^#\s+(.+?)\s*$/)) && !title) {
      title = m[1]
    } else if ((m = line.match(/^##\s+(.+?)\s*$/))) {
      sections.push({ text: m[1], questions: [] })
    } else if ((m = line.match(/^###\s+(.+?)\s*$/))) {
      const last = sections[sections.length - 1]
      if (last) last.questions.push(m[1])
      else sections.push({ text: '题目', questions: [m[1]] })
    }
  }
  return { title, sections }
}

/**
 * 扫描 docs/ 下所有 md（按文件名排序），生成三级侧边栏：
 *   文件（默认折叠）→ 章节 → 题目（带锚点直达）
 */
export function buildSidebar(docsDir: string): SidebarItem[] {
  const files = fs
    .readdirSync(docsDir)
    .filter((f) => f.endsWith('.md') && f !== 'index.md')
    .sort()

  return files.map((file) => {
    const route = '/' + file.replace(/\.md$/, '')
    const { title, sections } = parseMd(path.join(docsDir, file))

    const items: SidebarItem[] = [{ text: '📄 查看整卷', link: route }]
    for (const sec of sections) {
      items.push({
        text: sec.text,
        items: sec.questions.map((q) => ({
          text: q,
          link: `${route}#${slugify(q)}`
        }))
      })
    }

    return {
      text: title || file.replace(/\.md$/, ''),
      collapsed: true,
      items
    }
  })
}
