<script setup>
import { ref, watch, onMounted } from 'vue'
import GanttChart from './GanttChart.vue'
import WorkerModal from './components/WorkerModal.vue'
import { sampleTasks, sampleWorkers } from './data.js'
import { loadFromStorage, saveToStorage, debounce, exportToJSON, importFromJSON } from './utils/storage.js'

const tasks = ref([...sampleTasks])
const workers = ref([...sampleWorkers])
const showWorkerModal = ref(false)
const toastMessage = ref('')
const showToast = ref(false)
const toastType = ref('info') // 'info' | 'error' | 'success'

function displayToast(message, type = 'info') {
  toastMessage.value = message
  toastType.value = type
  showToast.value = true
  setTimeout(() => {
    showToast.value = false
  }, 3000)
}

// 防抖保存到 localStorage
const debouncedSave = debounce(() => {
  try {
    saveToStorage(tasks.value, workers.value)
  } catch (e) {
    if (e.name === 'QuotaExceededError') {
      displayToast('存储空间已满，请导出数据后清除部分记录', 'error')
    } else {
      displayToast('数据保存失败: ' + e.message, 'error')
    }
  }
}, 500)

// 监听变化自动保存
watch([tasks, workers], () => {
  debouncedSave()
}, { deep: true })

// 加载数据
onMounted(() => {
  const saved = loadFromStorage()
  if (saved) {
    tasks.value = saved.tasks
    workers.value = saved.workers
  }
})

function onTaskDragEnd(task) {
  console.log('Task moved:', {
    name: task.name,
    startDate: task.startDate.toISOString().split('T')[0],
    endDate: task.endDate.toISOString().split('T')[0]
  })
}

function onTaskClick(task) {
  console.log('Task clicked:', task.name)
}

// JSON 导出
function handleExport() {
  const json = exportToJSON(tasks.value, workers.value)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `gantt-data-${new Date().toISOString().split('T')[0]}.json`
  a.click()
  URL.revokeObjectURL(url)
  displayToast('数据已导出', 'success')
}

// JSON 导入
function handleImport(event) {
  const file = event.target.files[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = (e) => {
    const result = importFromJSON(e.target.result)
    if (result) {
      tasks.value = result.tasks
      workers.value = result.workers
      displayToast('数据导入成功', 'success')
    } else {
      displayToast('数据格式错误，无法导入', 'error')
    }
  }
  reader.readAsText(file)
  event.target.value = '' // reset
}

// 保存工人更新
function handleWorkersSave(updatedWorkers) {
  workers.value = updatedWorkers
  displayToast('工人已保存', 'success')
}
</script>

<template>
  <div class="app">
    <header class="app-header">
      <h1>甘特图 - 支持拖拽和依赖</h1>
      <div class="header-actions">
        <div class="header-hint">
          <span class="hint-item">拖拽任务条移动</span>
          <span class="hint-item">拖拽右侧边缘调整时长</span>
          <span class="hint-item">箭头显示任务依赖</span>
        </div>
        <div class="header-buttons">
          <button class="btn btn-worker" @click="showWorkerModal = true">⚙️ 工人管理</button>
          <button class="btn" @click="handleExport">导出JSON</button>
          <label class="btn">
            导入JSON
            <input type="file" accept=".json" @change="handleImport" style="display:none" />
          </label>
        </div>
      </div>
    </header>
    <GanttChart
      :tasks="tasks"
      :workers="workers"
      @taskDragEnd="onTaskDragEnd"
      @taskClick="onTaskClick"
    />
    <Transition name="toast">
      <div v-if="showToast" :class="['toast', toastType]">
        {{ toastMessage }}
      </div>
    </Transition>
    <WorkerModal
      v-model:visible="showWorkerModal"
      :workers="workers"
      @save="handleWorkersSave"
    />
  </div>
</template>

<style scoped>
.app {
  width: 100%;
  height: 100vh;
  display: flex;
  flex-direction: column;
}

.app-header {
  padding: 16px 24px;
  background: #fff;
  border-bottom: 1px solid #e0e0e0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.app-header h1 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #333;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 20px;
  flex-wrap: wrap;
}

.header-hint {
  display: flex;
  gap: 20px;
}

.hint-item {
  font-size: 12px;
  color: #666;
  padding: 4px 12px;
  background: #f5f5f5;
  border-radius: 4px;
}

.header-buttons {
  display: flex;
  gap: 8px;
}

.btn {
  font-size: 12px;
  padding: 6px 12px;
  border: 1px solid #ddd;
  border-radius: 4px;
  background: #fff;
  cursor: pointer;
  transition: all 0.2s;
}

.btn:hover {
  background: #f5f5f5;
  border-color: #ccc;
}

.btn-worker {
  background: #f5f5f5;
}

.toast {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  padding: 12px 24px;
  border-radius: 8px;
  font-size: 14px;
  z-index: 9999;
  box-shadow: 0 4px 12px rgba(0,0,0,0.15);
}

.toast.info {
  background: #333;
  color: #fff;
}

.toast.error {
  background: #ff4444;
  color: #fff;
}

.toast.success {
  background: #4CAF50;
  color: #fff;
}

.toast-enter-active,
.toast-leave-active {
  transition: all 0.3s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(20px);
}
</style>
