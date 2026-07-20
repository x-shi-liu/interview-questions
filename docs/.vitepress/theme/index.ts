import DefaultTheme from 'vitepress/theme'
import { h } from 'vue'
import FontSizeControl from '../components/FontSizeControl.vue'
import PrevNextNav from '../components/PrevNextNav.vue'
import PwaUpdatePrompt from '../components/PwaUpdatePrompt.vue'
import './styles.css'

export default {
  extends: DefaultTheme,
  Layout: () =>
    h(DefaultTheme.Layout, null, {
      // 顶部导航右侧：字号调节
      'nav-bar-content-after': () => h(FontSizeControl),
      // 正文末尾：上一卷 / 下一卷
      'doc-after': () => h(PrevNextNav),
      // 页面顶部：PWA 更新/离线就绪提示
      'layout-top': () => h(PwaUpdatePrompt)
    })
}
