<script setup lang="ts">
import { ref } from 'vue'
import { useRegisterSW } from 'virtual:pwa-register/vue'

const offlineReady = ref(false)
const needRefresh = ref(false)

const { updateServiceWorker } = useRegisterSW({
  onOfflineReady() {
    offlineReady.value = true
  },
  onNeedRefresh() {
    needRefresh.value = true
  }
})

const close = () => {
  offlineReady.value = false
  needRefresh.value = false
}
const update = () => updateServiceWorker(true)
</script>

<template>
  <div v-if="offlineReady || needRefresh" class="pwa-toast" role="alert">
    <div class="pwa-text">
      <span v-if="needRefresh">📦 题库已更新</span>
      <span v-else>✅ 已可离线使用</span>
    </div>
    <div class="pwa-actions">
      <button v-if="needRefresh" class="pwa-btn primary" @click="update">刷新</button>
      <button class="pwa-btn" @click="close">关闭</button>
    </div>
  </div>
</template>

<style scoped>
.pwa-toast {
  position: fixed;
  left: 12px;
  right: 12px;
  bottom: 12px;
  margin: 0 auto;
  max-width: 560px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 10px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-brand-1);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.12);
  z-index: 9999;
}
.pwa-text {
  font-size: 14px;
  font-weight: 500;
  color: var(--vp-c-text-1);
}
.pwa-actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}
.pwa-btn {
  border: 1px solid var(--vp-c-border);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  border-radius: 6px;
  padding: 6px 14px;
  font-size: 13px;
  cursor: pointer;
}
.pwa-btn.primary {
  background: var(--vp-c-brand-1);
  color: #fff;
  border-color: var(--vp-c-brand-1);
}
</style>
