import path from 'node:path'
import { defineConfig } from 'vitepress'
import { withPwa } from '@vite-pwa/vitepress'
import { buildSidebar } from './sidebar'

// 题库源目录（相对项目根 cwd）
const docsDir = path.resolve(process.cwd(), 'docs')

// 生产环境的 base 路径（决定 GitHub Pages 的子路径）
// 部署时由 GitHub Actions 通过 BASE_PATH 自动注入，因此无需手动改
const REPO = 'interview-questions'
function resolveBase(): string {
  const envBase = process.env.BASE_PATH
  if (envBase) return envBase.endsWith('/') ? envBase : envBase + '/'
  // 本地开发始终用 '/'，避免 URL 多一层
  return process.env.NODE_ENV === 'production' ? `/${REPO}/` : '/'
}
const BASE = resolveBase()

export default withPwa({
  lang: 'zh-CN',
  title: '面试题库',
  description: 'Java 后端面试题背诵 · 离线可用',
  base: BASE,
  cleanUrls: false, // GitHub Pages 无 rewrite，关闭以避免边缘 404
  lastUpdated: true,

  head: [
    ['meta', { name: 'theme-color', content: '#3eaf7c' }],
    ['meta', { name: 'apple-mobile-web-app-capable', content: 'yes' }],
    ['meta', { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' }],
    ['meta', { name: 'apple-mobile-web-app-title', content: '面试题库' }],
    ['link', { rel: 'apple-touch-icon', href: `${BASE}apple-touch-icon.png` }],
    ['link', { rel: 'icon', type: 'image/png', href: `${BASE}pwa-192.png` }]
  ],

  themeConfig: {
    siteTitle: '📖 面试题库',
    nav: [
      { text: '🏠 首页', link: '/' },
      { text: 'Java 基础', link: '/01-Java基础面试题' },
      { text: 'Spring', link: '/02-Spring面试题' },
      { text: '业务场景', link: '/09-业务场景与数据一致性' }
    ],

    // 核心：自动生成的三级目录（文件 → 章节 → 题目）
    sidebar: buildSidebar(docsDir),

    // 页面内大纲（显示当前页的 ## 章节与 ### 题目）
    outline: { level: [2, 3], label: '本页目录' },

    docFooter: { prev: '← 上一卷', next: '下一卷 →' },
    darkModeSwitchLabel: '深浅色',
    sidebarMenuLabel: '目录',
    returnToTopLabel: '回到顶部',
    outlineTitle: '本页目录',
    lastUpdatedText: '更新于',

    footer: {
      message: '基于 VitePress 构建 · 题库已缓存到本地，离线可正常浏览'
    }
  },

  pwa: {
    outDir: '.vitepress/dist',
    registerType: 'prompt',
    includeAssets: ['apple-touch-icon.png', 'pwa-512.png', 'pwa-192.png'],
    manifest: {
      name: '面试题库 · Java 后端面试背诵',
      short_name: '面试题库',
      description: 'Java 后端面试题背诵，离线可用，随时随地刷题',
      theme_color: '#3eaf7c',
      background_color: '#ffffff',
      display: 'standalone',
      orientation: 'portrait',
      lang: 'zh-CN',
      start_url: BASE,
      scope: BASE,
      icons: [
        { src: `${BASE}pwa-192.png`, sizes: '192x192', type: 'image/png' },
        { src: `${BASE}pwa-512.png`, sizes: '512x512', type: 'image/png' },
        { src: `${BASE}pwa-maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' }
      ]
    },
    workbox: {
      globPatterns: ['**/*.{css,js,html,svg,png,ico,txt,woff2}'],
      navigateFallback: null,
      cleanupOutdatedCaches: true
    },
    devOptions: { enabled: false }
  }
})
