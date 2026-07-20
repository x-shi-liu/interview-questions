<script setup lang="ts">
import { onMounted, ref } from 'vue'

// 字号档位（A− / A+ 在这些档位间切换）
const SIZES = [
  { scale: 0.88, name: '小' },
  { scale: 1.0, name: '标准' },
  { scale: 1.12, name: '大' },
  { scale: 1.25, name: '更大' }
]

const idx = ref(1)

function apply() {
  const scale = SIZES[idx.value].scale
  document.documentElement.style.setProperty('--fs-scale', String(scale))
  localStorage.setItem('interview-fs-scale', String(scale))
}

function smaller() {
  if (idx.value > 0) {
    idx.value--
    apply()
  }
}
function bigger() {
  if (idx.value < SIZES.length - 1) {
    idx.value++
    apply()
  }
}

onMounted(() => {
  const saved = parseFloat(localStorage.getItem('interview-fs-scale') || '1')
  const found = SIZES.findIndex((s) => Math.abs(s.scale - saved) < 0.001)
  idx.value = found >= 0 ? found : 1
  apply()
})
</script>

<template>
  <div class="fs-control" :title="`字号：${SIZES[idx].name}`">
    <button class="fs-btn" :disabled="idx === 0" aria-label="缩小字号" @click="smaller">A−</button>
    <button class="fs-btn fs-big" :disabled="idx === SIZES.length - 1" aria-label="放大字号" @click="bigger">A+</button>
  </div>
</template>

<style scoped>
.fs-control {
  display: flex;
  align-items: center;
  gap: 3px;
  margin-left: 10px;
}
.fs-btn {
  border: 1px solid var(--vp-c-border);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-2);
  border-radius: 6px;
  cursor: pointer;
  line-height: 1;
  padding: 3px 7px;
  font-size: 12px;
  transition: all 0.15s;
}
.fs-btn:hover:not(:disabled) {
  color: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
}
.fs-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}
.fs-big {
  font-weight: 700;
  font-size: 13px;
}
@media (max-width: 768px) {
  .fs-control {
    margin-left: 6px;
  }
  .fs-btn {
    padding: 3px 5px;
  }
}
</style>
