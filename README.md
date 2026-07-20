# 📖 面试题库 · Java 后端面试背诵 PWA

基于 [VitePress](https://vitepress.dev) 构建的移动端面试题背诵应用。题库为 9 个 Markdown 文件，构建时打包进 APP，部署到 GitHub Pages 后可**离线使用、添加到手机主屏幕、题库更新自动同步**。

## ✨ 功能

- **三级目录导航**：自动按 `文件 → 章节(##) → 题目(###)` 生成侧边栏，点击题目直达
- **Markdown 渲染**：代码高亮、表格、列表、踩坑点加粗，代码块一键复制
- **页面内大纲**：当前页的章节/题目快速跳转
- **深色模式**：一键切换，记住偏好
- **字号调节**：顶部 `A−` / `A+`，4 档可选，自动记住
- **上下卷导航**：每页底部「上一卷 / 下一卷」
- **PWA**：可「添加到主屏幕」像原生 APP，断网可正常浏览，题库更新时提示刷新

## 🗂 目录结构

```
study/
├─ docs/
│  ├─ .vitepress/
│  │  ├─ config.ts          # 站点 + PWA 配置
│  │  ├─ sidebar.ts         # 自动扫描 md 生成目录
│  │  ├─ theme/             # 主题入口 + 全局样式
│  │  └─ components/        # 字号控件 / 上下卷导航 / PWA 更新提示
│  ├─ public/               # PWA 图标（npm run icons 生成）
│  ├─ index.md              # 首页（题库总览）
│  └─ *.md                  # 9 个题库文件
├─ scripts/generate-icons.mjs
├─ .github/workflows/deploy.yml
└─ package.json
```

## 🚀 本地开发

```bash
npm install        # 安装依赖
npm run icons      # 生成 PWA 图标（仅首次或改图标后需要）
npm run dev        # 启动开发服务器（默认 http://localhost:5173）
```

构建生产版本（产出在 `docs/.vitepress/dist/`）：

```bash
npm run build
npm run preview    # 本地预览构建产物
```

> `docs/.vitepress/dist/` 整个目录是自包含的，拷到任意静态服务器、甚至手机上用浏览器打开 `index.html` 都能离线阅读（仅阅读功能；桌面图标/自动更新需通过 HTTPS 部署）。

## 📤 部署到 GitHub Pages（一次性配置）

1. **建仓库**：在 GitHub 新建仓库（建议命名 `interview-questions`，公开/私有均可）。
2. **推代码**：
   ```bash
   git init
   git add .
   git commit -m "init: 面试题库 PWA"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/interview-questions.git
   git push -u origin main
   ```
3. **开启 Pages**：仓库 `Settings → Pages → Build and deployment → Source` 选 **GitHub Actions**。
4. **等待部署**：push 后 `Actions` 标签页会出现 "Deploy to GitHub Pages" 工作流，约 1 分钟跑完后，站点地址为 `https://<你的用户名>.github.io/interview-questions/`。
5. **手机使用**：手机浏览器打开上面的地址 →（iOS）Safari 分享菜单「添加到主屏幕」 /（Android）Chrome 菜单「添加到主屏幕」 → 之后像 APP 一样使用，断网可正常看题。

> `base` 路径由 GitHub Actions 自动适配仓库名，无需手动改代码。

## 🔄 更新题库

1. 替换或新增 `docs/` 下的 `.md` 文件（保持每个文件有 `#` 标题、`##` 章节、`###` 题目的层级即可自动生成目录）。
2. 若新增了文件，记得在 `docs/.vitepress/components/PrevNextNav.vue` 的 `FILES` 数组里追加一项（用于「下一卷」导航）。
3. `git push` → GitHub Actions 自动重建部署 → 手机端打开时弹出「题库已更新，刷新」。

## 🎨 自定义

- **主题色**：改 `docs/.vitepress/config.ts` 中 `theme_color`，以及 `scripts/generate-icons.mjs` 的 `THEME`，重新 `npm run icons`。
- **图标**：编辑 `generate-icons.mjs` 里的 SVG，重新运行 `npm run icons`。
- **首页卡片**：编辑 `docs/index.md` 的 `features`。

---

题库源文件位置：`C:\Users\User\Desktop\面试题`（已复制到 `docs/`）。
