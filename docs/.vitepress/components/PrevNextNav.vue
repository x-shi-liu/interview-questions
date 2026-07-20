<script setup lang="ts">
import { computed } from 'vue'
import { useData } from 'vitepress'

// 题库顺序（与文件名编号一致）。新增题库时在此追加一项即可。
const FILES = [
  { title: 'Java 基础', link: '/01-Java基础面试题' },
  { title: 'Spring', link: '/02-Spring面试题' },
  { title: 'MySQL', link: '/03-MySQL面试题' },
  { title: 'Redis', link: '/04-Redis面试题' },
  { title: 'Elasticsearch', link: '/05-Elasticsearch面试题' },
  { title: 'RabbitMQ', link: '/06-RabbitMQ面试题' },
  { title: 'Kafka', link: '/07-Kafka面试题' },
  { title: 'MyBatis', link: '/08-MyBatis面试题' },
  { title: '业务场景与数据一致性', link: '/09-业务场景与数据一致性' }
]

const { page } = useData()

const currentIdx = computed(() => {
  const path = page.value.relativePath // 如 '01-Java基础面试题.md'，首页为 'index.md'
  return FILES.findIndex((f) => path === f.link.slice(1) + '.md')
})

const prev = computed(() => (currentIdx.value > 0 ? FILES[currentIdx.value - 1] : null))
const next = computed(
  () =>
    currentIdx.value >= 0 && currentIdx.value < FILES.length - 1
      ? FILES[currentIdx.value + 1]
      : null
)
</script>

<template>
  <nav v-if="currentIdx >= 0" class="prev-next">
    <a v-if="prev" class="pn-card pn-prev" :href="prev.link">
      <span class="pn-label">← 上一卷</span>
      <span class="pn-title">{{ prev.title }}</span>
    </a>
    <span v-else class="pn-placeholder" />
    <a v-if="next" class="pn-card pn-next" :href="next.link">
      <span class="pn-label">下一卷 →</span>
      <span class="pn-title">{{ next.title }}</span>
    </a>
  </nav>
</template>

<style scoped>
.prev-next {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-top: 2.5rem;
  padding-top: 1.2rem;
  border-top: 1px solid var(--vp-c-divider);
}
.pn-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 14px;
  border: 1px solid var(--vp-c-border);
  border-radius: 8px;
  text-decoration: none;
  color: var(--vp-c-text-1);
  transition: all 0.15s;
  min-width: 0;
}
.pn-card:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}
.pn-next {
  text-align: right;
  margin-left: auto;
}
.pn-placeholder {
  width: 0;
}
.pn-label {
  font-size: 12px;
  color: var(--vp-c-text-3);
}
.pn-title {
  font-size: 14px;
  font-weight: 600;
}
@media (max-width: 768px) {
  .pn-title {
    font-size: 13px;
  }
}
</style>
