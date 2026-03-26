<script setup>
import { ref } from 'vue'
import GanttChart from './GanttChart.vue'
import { sampleTasks } from './data.js'

const tasks = ref([...sampleTasks])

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
</script>

<template>
  <div class="app">
    <header class="app-header">
      <h1>甘特图 - 支持拖拽和依赖</h1>
      <div class="header-hint">
        <span class="hint-item">拖拽任务条移动</span>
        <span class="hint-item">拖拽右侧边缘调整时长</span>
        <span class="hint-item">箭头显示任务依赖</span>
      </div>
    </header>
    <GanttChart
      :tasks="tasks"
      @taskDragEnd="onTaskDragEnd"
      @taskClick="onTaskClick"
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
}

.app-header h1 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #333;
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
</style>
