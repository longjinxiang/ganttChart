<script setup>
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import {
  createTask,
  moveTask,
  resizeTask,
  getTaskDuration,
  TaskStatus,
  DependencyType,
  sampleTasks
} from './data.js'

// Props
const props = defineProps({
  tasks: {
    type: Array,
    default: () => [...sampleTasks]
  }
})

const emit = defineEmits(['update:tasks', 'taskClick', 'taskDragEnd'])

// ============ 配置常量 ============
const CONFIG = {
  rowHeight: 50,           // 任务行高
  headerHeight: 60,        // 表头高度
  leftPanelWidth: 280,     // 左侧任务名称面板宽度
  dayWidth: 40,            // 每天宽度
  minTaskWidth: 20,        // 任务最小宽度
  dependencyArrowSize: 8,  // 依赖箭头大小
}

// ============ 状态 ============
const scrollContainer = ref(null)
const svgContainer = ref(null)
const visibleRange = ref({ start: 0, end: 50 }) // 虚拟滚动范围
const scrollLeft = ref(0)
const scrollTop = ref(0)

// 拖拽状态
const dragState = ref({
  isDragging: false,
  isResizing: false,
  taskId: null,
  startX: 0,
  originalStartDate: null,
  originalEndDate: null,
  mode: null // 'move' | 'resize'
})

// ============ 计算属性 ============

// 日期范围
const dateRange = computed(() => {
  if (props.tasks.length === 0) {
    const today = new Date()
    return {
      start: today,
      end: new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000)
    }
  }
  const starts = props.tasks.map(t => t.startDate.getTime())
  const ends = props.tasks.map(t => t.endDate.getTime())
  const minStart = Math.min(...starts)
  const maxEnd = Math.max(...ends)
  // 前后各扩展 7 天
  return {
    start: new Date(minStart - 7 * 24 * 60 * 60 * 1000),
    end: new Date(maxEnd + 7 * 24 * 60 * 60 * 1000)
  }
})

// 总天数
const totalDays = computed(() => {
  return Math.ceil((dateRange.value.end - dateRange.value.start) / (24 * 60 * 60 * 1000))
})

// 总宽度
const totalWidth = computed(() => totalDays.value * CONFIG.dayWidth)

// 可见天数（根据滚动位置计算）
const visibleDays = computed(() => {
  const containerWidth = scrollContainer.value?.clientWidth - CONFIG.leftPanelWidth || 800
  return Math.ceil(containerWidth / CONFIG.dayWidth) + 2
})

// 生成日期刻度
const dateTicks = computed(() => {
  const ticks = []
  const start = dateRange.value.start
  for (let i = 0; i < totalDays.value; i++) {
    const date = new Date(start.getTime() + i * 24 * 60 * 60 * 1000)
    ticks.push({
      date,
      day: date.getDate(),
      weekday: date.getDay(),
      isWeekend: date.getDay() === 0 || date.getDay() === 6,
      isFirst: date.getDate() === 1,
      month: date.getMonth(),
      label: formatDate(date, 'tick')
    })
  }
  return ticks
})

// 月份标记
const monthTicks = computed(() => {
  const ticks = []
  let lastMonth = -1
  dateTicks.value.forEach((tick, i) => {
    if (tick.isFirst || tick.month !== lastMonth) {
      ticks.push({
        ...tick,
        index: i
      })
      lastMonth = tick.month
    }
  })
  return ticks
})

// 虚拟滚动：可见任务
const virtualTasks = computed(() => {
  const containerHeight = scrollContainer.value?.clientHeight - CONFIG.headerHeight || 600
  const visibleCount = Math.ceil(containerHeight / CONFIG.rowHeight) + 2
  const start = Math.floor(scrollTop.value / CONFIG.rowHeight)
  const end = Math.min(start + visibleCount, props.tasks.length)
  return {
    tasks: props.tasks.slice(start, end),
    offsetY: start * CONFIG.rowHeight,
    start,
    end
  }
})

// 依赖线
const dependencyLines = computed(() => {
  const lines = []
  props.tasks.forEach(task => {
    if (!task.dependencies || task.dependencies.length === 0) return

    task.dependencies.forEach(depId => {
      const depTask = props.tasks.find(t => t.id === depId)
      if (!depTask) return

      const fromX = dateToX(depTask.endDate)
      const fromY = props.tasks.indexOf(depTask) * CONFIG.rowHeight + CONFIG.rowHeight / 2
      const toX = dateToX(task.startDate)
      const toY = props.tasks.indexOf(task) * CONFIG.rowHeight + CONFIG.rowHeight / 2

      lines.push({
        id: `${depId}-${task.id}`,
        fromX,
        fromY,
        toX,
        toY,
        type: task.dependencyType || DependencyType.FINISH_TO_START
      })
    })
  })
  return lines
})

// ============ 方法 ============

// 日期转 X 坐标
function dateToX(date) {
  const d = date instanceof Date ? date : new Date(date)
  const diff = d - dateRange.value.start
  return (diff / (24 * 60 * 60 * 1000)) * CONFIG.dayWidth
}

// X 坐标转日期
function xToDate(x) {
  const days = x / CONFIG.dayWidth
  return new Date(dateRange.value.start.getTime() + days * 24 * 60 * 60 * 1000)
}

// 格式化日期
function formatDate(date, type = 'full') {
  const d = new Date(date)
  const month = d.toLocaleDateString('zh-CN', { month: 'short' })
  const day = d.getDate()
  const weekday = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()]

  if (type === 'tick') {
    return { month, day, weekday }
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

// 获取任务位置和宽度
function getTaskStyle(task) {
  const x = dateToX(task.startDate)
  const width = getTaskDuration(task) * CONFIG.dayWidth
  return {
    left: `${x}px`,
    width: `${Math.max(width, CONFIG.minTaskWidth)}px`,
    height: `${CONFIG.rowHeight - 10}px`,
    top: `${(CONFIG.rowHeight - 50) / 2}px`,
    backgroundColor: task.color || getStatusColor(task.status)
  }
}

// 获取状态颜色
function getStatusColor(status) {
  const colors = {
    [TaskStatus.PENDING]: '#9E9E9E',
    [TaskStatus.IN_PROGRESS]: '#2196F3',
    [TaskStatus.COMPLETED]: '#4CAF50'
  }
  return colors[status] || colors[TaskStatus.PENDING]
}

// 拖拽开始 - 移动
function onTaskDragStart(e, task) {
  e.preventDefault()
  e.stopPropagation()

  dragState.value = {
    isDragging: true,
    isResizing: false,
    taskId: task.id,
    startX: e.clientX,
    originalStartDate: new Date(task.startDate),
    originalEndDate: new Date(task.endDate),
    mode: 'move'
  }

  document.addEventListener('mousemove', onDragMove)
  document.addEventListener('mouseup', onDragEnd)
}

// 拖拽开始 - 调整大小
function onTaskResizeStart(e, task) {
  e.preventDefault()
  e.stopPropagation()

  dragState.value = {
    isDragging: false,
    isResizing: true,
    taskId: task.id,
    startX: e.clientX,
    originalStartDate: new Date(task.startDate),
    originalEndDate: new Date(task.endDate),
    mode: 'resize'
  }

  document.addEventListener('mousemove', onDragMove)
  document.addEventListener('mouseup', onDragEnd)
}

function onDragMove(e) {
  if (!dragState.value.taskId) return

  const task = props.tasks.find(t => t.id === dragState.value.taskId)
  if (!task) return

  const deltaX = e.clientX - dragState.value.startX
  const deltaDays = Math.round(deltaX / CONFIG.dayWidth)

  if (dragState.value.mode === 'move') {
    // 移动任务
    const newStartDate = new Date(dragState.value.originalStartDate.getTime() + deltaDays * 24 * 60 * 60 * 1000)
    const newEndDate = new Date(dragState.value.originalEndDate.getTime() + deltaDays * 24 * 60 * 60 * 1000)
    task.startDate = newStartDate
    task.endDate = newEndDate
  } else if (dragState.value.mode === 'resize') {
    // 调整大小
    const newEndDate = new Date(dragState.value.originalEndDate.getTime() + deltaDays * 24 * 60 * 60 * 1000)
    if (newEndDate > task.startDate) {
      task.endDate = newEndDate
    }
  }
}

function onDragEnd() {
  if (dragState.value.taskId) {
    emit('taskDragEnd', props.tasks.find(t => t.id === dragState.value.taskId))
  }

  dragState.value = {
    isDragging: false,
    isResizing: false,
    taskId: null,
    startX: 0,
    originalStartDate: null,
    originalEndDate: null,
    mode: null
  }

  document.removeEventListener('mousemove', onDragMove)
  document.removeEventListener('mouseup', onDragEnd)
}

// 滚动处理
function onScroll(e) {
  scrollLeft.value = e.target.scrollLeft
  scrollTop.value = e.target.scrollTop
}

// 任务点击
function onTaskClick(task) {
  emit('taskClick', task)
}

// 获取月份宽度
function getMonthWidth(tick) {
  const nextTick = monthTicks.value.find(t => t.index > tick.index)
  if (nextTick) {
    return (nextTick.index - tick.index) * CONFIG.dayWidth
  }
  // 最后一个月份，估算到总宽度
  return (totalDays.value - tick.index) * CONFIG.dayWidth
}

// 获取月份名称
const monthNames = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月']
function getMonthName(monthIndex) {
  return monthNames[monthIndex] || ''
}

// 虚拟滚动优化：Intersection Observer
let resizeObserver = null

onMounted(() => {
  if (scrollContainer.value) {
    resizeObserver = new ResizeObserver(() => {
      // 触发响应式更新
    })
    resizeObserver.observe(scrollContainer.value)
  }
})

onUnmounted(() => {
  if (resizeObserver) {
    resizeObserver.disconnect()
  }
})
</script>

<template>
  <div class="gantt-container">
    <!-- 左侧任务列表 -->
    <div class="gantt-left-panel">
      <div class="gantt-header" :style="{ height: CONFIG.headerHeight + 'px' }">
        <span class="header-title">任务名称</span>
      </div>
      <div class="gantt-tasks-list" :style="{ paddingTop: virtualTasks.offsetY + 'px' }">
        <div
          v-for="(task, index) in virtualTasks.tasks"
          :key="task.id"
          class="gantt-task-row"
          :style="{ height: CONFIG.rowHeight + 'px' }"
        >
          <div class="task-name" @click="onTaskClick(task)">
            <span
              class="task-status-dot"
              :style="{ backgroundColor: task.color || getStatusColor(task.status) }"
            ></span>
            <span class="task-name-text">{{ task.name }}</span>
            <span class="task-duration">{{ getTaskDuration(task) }}天</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 右侧甘特图区域 -->
    <div
      ref="scrollContainer"
      class="gantt-scroll-area"
      @scroll="onScroll"
    >
      <!-- 顶层 SVG（依赖线） -->
      <svg
        ref="svgContainer"
        class="gantt-dependencies-svg"
        :style="{
          width: totalWidth + 'px',
          height: Math.max(props.tasks.length * CONFIG.rowHeight, 500) + 'px'
        }"
      >
        <defs>
          <marker
            id="arrowhead"
            markerWidth="10"
            markerHeight="7"
            refX="9"
            refY="3.5"
            orient="auto"
          >
            <polygon points="0 0, 10 3.5, 0 7" fill="#666" />
          </marker>
        </defs>
        <g v-for="line in dependencyLines" :key="line.id">
          <path
            :d="`M ${line.fromX} ${line.fromY}
                C ${line.fromX + 30} ${line.fromY},
                  ${line.toX - 30} ${line.toY},
                  ${line.toX} ${line.toY}`"
            fill="none"
            stroke="#666"
            stroke-width="2"
            marker-end="url(#arrowhead)"
          />
        </g>
      </svg>

      <!-- 日期表头 -->
      <div
        class="gantt-timeline-header"
        :style="{
          width: totalWidth + 'px',
          height: CONFIG.headerHeight + 'px',
          transform: `translateX(-${scrollLeft}px)`
        }"
      >
        <!-- 月份行 -->
        <div class="timeline-months">
          <div
            v-for="tick in monthTicks"
            :key="'month-' + tick.index"
            class="month-tick"
            :style="{
              left: tick.index * CONFIG.dayWidth + 'px',
              width: getMonthWidth(tick) + 'px'
            }"
          >
            {{ getMonthName(tick.month) }}
          </div>
        </div>
        <!-- 日期行 -->
        <div class="timeline-days">
          <div
            v-for="(tick, i) in dateTicks"
            :key="'day-' + i"
            class="day-tick"
            :class="{ weekend: tick.isWeekend }"
            :style="{ left: i * CONFIG.dayWidth + 'px' }"
          >
            <span class="day-number">{{ tick.day }}</span>
            <span class="day-weekday">{{ tick.weekday }}</span>
          </div>
        </div>
      </div>

      <!-- 任务条区域 -->
      <div
        class="gantt-tasks-area"
        :style="{
          width: totalWidth + 'px',
          paddingTop: virtualTasks.offsetY + 'px'
        }"
      >
        <!-- 网格背景 -->
        <div class="gantt-grid">
          <div
            v-for="(tick, i) in dateTicks"
            :key="'grid-' + i"
            class="grid-cell"
            :class="{ weekend: tick.isWeekend }"
            :style="{
              left: i * CONFIG.dayWidth + 'px',
              width: CONFIG.dayWidth + 'px',
              height: Math.max(props.tasks.length * CONFIG.rowHeight, 500) + 'px'
            }"
          ></div>
        </div>

        <!-- 任务条 -->
        <div
          v-for="(task, index) in virtualTasks.tasks"
          :key="'task-bar-' + task.id"
          class="gantt-task-bar"
          :class="{ dragging: dragState.taskId === task.id && dragState.mode === 'move' }"
          :style="{
            left: getTaskStyle(task).left,
            width: getTaskStyle(task).width,
            height: getTaskStyle(task).height,
            top: getTaskStyle(task).top,
            backgroundColor: getTaskStyle(task).backgroundColor,
            transform: `translateY(${virtualTasks.start * CONFIG.rowHeight}px)`
          }"
          @mousedown="onTaskDragStart($event, task)"
          @click="onTaskClick(task)"
        >
          <div class="task-bar-content">
            <span class="task-bar-name">{{ task.name }}</span>
            <span class="task-bar-progress" v-if="task.progress > 0">
              {{ task.progress }}%
            </span>
          </div>
          <!-- 调整大小的拖拽手柄 -->
          <div
            class="resize-handle"
            @mousedown.stop="onTaskResizeStart($event, task)"
          ></div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.gantt-container {
  display: flex;
  width: 100%;
  height: 100vh;
  background: #f5f5f5;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  overflow: hidden;
}

.gantt-left-panel {
  width: 280px;
  min-width: 280px;
  background: #fff;
  border-right: 1px solid #e0e0e0;
  display: flex;
  flex-direction: column;
  z-index: 10;
}

.gantt-header {
  display: flex;
  align-items: center;
  padding: 0 16px;
  background: #fafafa;
  border-bottom: 1px solid #e0e0e0;
  font-weight: 600;
  color: #333;
}

.gantt-scroll-area {
  flex: 1;
  overflow: auto;
  position: relative;
}

.gantt-timeline-header {
  position: sticky;
  top: 0;
  z-index: 5;
  background: #fafafa;
  border-bottom: 1px solid #e0e0e0;
}

.timeline-months {
  position: relative;
  height: 24px;
  border-bottom: 1px solid #e0e0e0;
}

.month-tick {
  position: absolute;
  height: 100%;
  display: flex;
  align-items: center;
  padding-left: 8px;
  font-size: 12px;
  font-weight: 600;
  color: #333;
  background: #f5f5f5;
  border-right: 1px solid #ddd;
}

.timeline-days {
  position: relative;
  height: 36px;
}

.day-tick {
  position: absolute;
  width: 40px;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: #666;
  border-right: 1px solid #eee;
}

.day-tick.weekend {
  background: #f9f9f9;
  color: #999;
}

.day-number {
  font-weight: 500;
}

.day-weekday {
  font-size: 10px;
  color: #999;
}

.gantt-dependencies-svg {
  position: absolute;
  top: 60px;
  left: 0;
  pointer-events: none;
  z-index: 1;
}

.gantt-tasks-area {
  position: relative;
  min-height: 500px;
}

.gantt-grid {
  position: absolute;
  top: 0;
  left: 0;
  pointer-events: none;
}

.grid-cell {
  position: absolute;
  border-right: 1px solid #f0f0f0;
}

.grid-cell.weekend {
  background: #fafafa;
}

.gantt-tasks-list {
  flex: 1;
  overflow: hidden;
}

.gantt-task-row {
  display: flex;
  align-items: center;
  border-bottom: 1px solid #f0f0f0;
}

.task-name {
  display: flex;
  align-items: center;
  padding: 0 16px;
  cursor: pointer;
  transition: background 0.15s;
}

.task-name:hover {
  background: #f5f5f5;
}

.task-status-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-right: 10px;
  flex-shrink: 0;
}

.task-name-text {
  flex: 1;
  font-size: 13px;
  color: #333;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.task-duration {
  font-size: 11px;
  color: #999;
  margin-left: 8px;
}

.gantt-task-bar {
  position: absolute;
  border-radius: 4px;
  cursor: grab;
  display: flex;
  align-items: center;
  box-shadow: 0 1px 3px rgba(0,0,0,0.15);
  transition: box-shadow 0.15s, transform 0.1s;
  z-index: 2;
  user-select: none;
}

.gantt-task-bar:hover {
  box-shadow: 0 2px 8px rgba(0,0,0,0.2);
}

.gantt-task-bar.dragging {
  cursor: grabbing;
  box-shadow: 0 4px 12px rgba(0,0,0,0.25);
  opacity: 0.9;
}

.task-bar-content {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 10px;
  overflow: hidden;
}

.task-bar-name {
  font-size: 12px;
  font-weight: 500;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-shadow: 0 1px 2px rgba(0,0,0,0.2);
}

.task-bar-progress {
  font-size: 10px;
  color: rgba(255,255,255,0.9);
  margin-left: 8px;
  flex-shrink: 0;
}

.resize-handle {
  position: absolute;
  right: 0;
  top: 0;
  width: 8px;
  height: 100%;
  cursor: ew-resize;
  background: rgba(0,0,0,0.2);
  border-radius: 0 4px 4px 0;
  opacity: 0;
  transition: opacity 0.15s;
}

.gantt-task-bar:hover .resize-handle {
  opacity: 1;
}

.resize-handle:hover {
  background: rgba(0,0,0,0.35);
}
</style>
