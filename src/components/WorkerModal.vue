<script setup>
import { ref, computed, watch } from 'vue'
import { createWorker } from '../data.js'

const props = defineProps({
  visible: {
    type: Boolean,
    default: false
  },
  workers: {
    type: Array,
    default: () => []
  }
})

const emit = defineEmits(['update:visible', 'save'])

const weekDays = [
  { value: 0, label: '周日' },
  { value: 1, label: '周一' },
  { value: 2, label: '周二' },
  { value: 3, label: '周三' },
  { value: 4, label: '周四' },
  { value: 5, label: '周五' },
  { value: 6, label: '周六' }
]

// 当前编辑的工人
const editingWorker = ref(null)
const isNewWorker = ref(false)

// 表单数据
const form = ref({
  name: '',
  color: '#3b82f6',
  restDays: [],
  restDates: []
})

const colorOptions = [
  '#3b82f6', // 蓝色
  '#10b981', // 绿色
  '#f59e0b', // 橙色
  '#ef4444', // 红色
  '#8b5cf6', // 紫色
  '#ec4899', // 粉色
  '#06b6d4', // 青色
  '#84cc16', // lime
]

// 重置表单
function resetForm() {
  form.value = {
    name: '',
    color: '#3b82f6',
    restDays: [],
    restDates: []
  }
  editingWorker.value = null
  isNewWorker.value = false
}

// 新增工人
function addWorker() {
  resetForm()
  isNewWorker.value = true
  editingWorker.value = createWorker({ name: '新工人', color: '#3b82f6', restDays: [], restDates: [] })
}

// 编辑工人
function editWorker(worker) {
  editingWorker.value = { ...worker, restDays: [...worker.restDays], restDates: [...worker.restDates] }
  form.value = {
    name: worker.name,
    color: worker.color,
    restDays: [...worker.restDays],
    restDates: [...worker.restDates]
  }
  isNewWorker.value = false
}

// 删除工人
function deleteWorker(workerId) {
  emit('save', props.workers.filter(w => w.id !== workerId))
  resetForm()
}

// 保存工人
function saveWorker() {
  if (!form.value.name.trim()) return

  const workerData = {
    ...editingWorker.value,
    name: form.value.name.trim(),
    color: form.value.color,
    restDays: [...form.value.restDays],
    restDates: [...form.value.restDates]
  }

  let updatedWorkers
  if (isNewWorker.value) {
    updatedWorkers = [...props.workers, workerData]
  } else {
    updatedWorkers = props.workers.map(w => w.id === workerData.id ? workerData : w)
  }

  emit('save', updatedWorkers)
  resetForm()
}

// 取消编辑
function cancelEdit() {
  resetForm()
}

// 切换休息日
function toggleRestDay(day) {
  const idx = form.value.restDays.indexOf(day)
  if (idx >= 0) {
    form.value.restDays.splice(idx, 1)
  } else {
    form.value.restDays.push(day)
  }
}

// 添加特定日期
function addRestDate() {
  const dateStr = form.value.newRestDate
  if (dateStr && !form.value.restDates.includes(dateStr)) {
    form.value.restDates.push(dateStr)
    form.value.newRestDate = ''
  }
}

// 移除特定日期
function removeRestDate(date) {
  const idx = form.value.restDates.indexOf(date)
  if (idx >= 0) {
    form.value.restDates.splice(idx, 1)
  }
}

// 关闭弹窗
function close() {
  emit('update:visible', false)
  resetForm()
}

watch(() => props.visible, (val) => {
  if (!val) resetForm()
})
</script>

<template>
  <div v-if="visible" class="modal-overlay" @click="close">
    <div class="modal-content" @click.stop>
      <div class="modal-header">
        <h3>工人管理</h3>
        <button class="close-btn" @click="close">×</button>
      </div>

      <div class="modal-body">
        <!-- 工人列表 -->
        <div class="worker-list">
          <div
            v-for="worker in workers"
            :key="worker.id"
            :class="['worker-item', { active: editingWorker?.id === worker.id }]"
            @click="editWorker(worker)"
          >
            <span class="worker-color" :style="{ backgroundColor: worker.color }"></span>
            <span class="worker-name">{{ worker.name }}</span>
            <span class="worker-rest">{{ worker.restDays.length + worker.restDates.length }}天休息</span>
            <button class="delete-btn" @click.stop="deleteWorker(worker.id)">×</button>
          </div>
          <button class="add-worker-btn" @click="addWorker">+ 添加工人</button>
        </div>

        <!-- 编辑表单 -->
        <div v-if="editingWorker" class="worker-form">
          <div class="form-group">
            <label>姓名</label>
            <input v-model="form.name" type="text" placeholder="输入工人姓名" />
          </div>

          <div class="form-group">
            <label>颜色</label>
            <div class="color-picker">
              <button
                v-for="color in colorOptions"
                :key="color"
                :class="['color-option', { active: form.color === color }]"
                :style="{ backgroundColor: color }"
                @click="form.color = color"
              ></button>
            </div>
          </div>

          <div class="form-group">
            <label>每周休息日</label>
            <div class="weekday-picker">
              <button
                v-for="day in weekDays"
                :key="day.value"
                :class="['day-btn', { active: form.restDays.includes(day.value) }]"
                @click="toggleRestDay(day.value)"
              >
                {{ day.label }}
              </button>
            </div>
          </div>

          <div class="form-group">
            <label>特定休息日</label>
            <div class="date-input">
              <input v-model="form.newRestDate" type="date" />
              <button @click="addRestDate">添加</button>
            </div>
            <div v-if="form.restDates.length > 0" class="rest-date-list">
              <span v-for="date in form.restDates" :key="date" class="rest-date-tag">
                {{ date }}
                <button @click="removeRestDate(date)">×</button>
              </span>
            </div>
          </div>
        </div>

        <div v-else class="no-selection">
          <p>选择一个工人进行编辑，或点击"添加工人"创建新工人</p>
        </div>
      </div>

      <div v-if="editingWorker" class="modal-footer">
        <button class="btn-cancel" @click="cancelEdit">取消</button>
        <button class="btn-save" @click="saveWorker" :disabled="!form.name.trim()">保存</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0,0,0,0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1001;
}

.modal-content {
  background: #fff;
  border-radius: 12px;
  width: 600px;
  max-width: 90vw;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 8px 32px rgba(0,0,0,0.2);
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid #eee;
}

.modal-header h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.close-btn {
  background: none;
  border: none;
  font-size: 24px;
  color: #999;
  cursor: pointer;
  padding: 0;
  line-height: 1;
}

.close-btn:hover {
  color: #333;
}

.modal-body {
  flex: 1;
  display: flex;
  overflow: hidden;
}

.worker-list {
  width: 220px;
  border-right: 1px solid #eee;
  padding: 12px;
  overflow-y: auto;
}

.worker-item {
  display: flex;
  align-items: center;
  padding: 10px 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.15s;
  margin-bottom: 4px;
}

.worker-item:hover {
  background: #f5f5f5;
}

.worker-item.active {
  background: #e8f4fd;
}

.worker-color {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  margin-right: 8px;
  flex-shrink: 0;
}

.worker-name {
  flex: 1;
  font-size: 13px;
  color: #333;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.worker-rest {
  font-size: 10px;
  color: #999;
  margin-left: 8px;
}

.delete-btn {
  background: none;
  border: none;
  color: #ccc;
  cursor: pointer;
  font-size: 16px;
  padding: 0 4px;
  margin-left: 4px;
  opacity: 0;
  transition: opacity 0.15s;
}

.worker-item:hover .delete-btn {
  opacity: 1;
}

.delete-btn:hover {
  color: #ff4444;
}

.add-worker-btn {
  width: 100%;
  padding: 10px;
  background: #f5f5f5;
  border: 1px dashed #ddd;
  border-radius: 8px;
  color: #666;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
}

.add-worker-btn:hover {
  background: #eee;
  border-color: #ccc;
}

.worker-form {
  flex: 1;
  padding: 20px;
  overflow-y: auto;
}

.no-selection {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #999;
  font-size: 13px;
  padding: 20px;
  text-align: center;
}

.form-group {
  margin-bottom: 20px;
}

.form-group label {
  display: block;
  font-size: 12px;
  font-weight: 600;
  color: #666;
  margin-bottom: 8px;
}

.form-group input[type="text"] {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 13px;
  box-sizing: border-box;
}

.form-group input[type="text"]:focus {
  outline: none;
  border-color: #3b82f6;
}

.color-picker {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.color-option {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 2px solid transparent;
  cursor: pointer;
  transition: all 0.15s;
}

.color-option:hover {
  transform: scale(1.1);
}

.color-option.active {
  border-color: #333;
  box-shadow: 0 0 0 2px #fff;
}

.weekday-picker {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.day-btn {
  padding: 8px 12px;
  border: 1px solid #ddd;
  border-radius: 6px;
  background: #fff;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s;
}

.day-btn:hover {
  background: #f5f5f5;
}

.day-btn.active {
  background: #3b82f6;
  border-color: #3b82f6;
  color: #fff;
}

.date-input {
  display: flex;
  gap: 8px;
}

.date-input input[type="date"] {
  flex: 1;
  padding: 10px 12px;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 13px;
}

.date-input button {
  padding: 10px 16px;
  background: #3b82f6;
  border: none;
  border-radius: 6px;
  color: #fff;
  font-size: 13px;
  cursor: pointer;
}

.date-input button:hover {
  background: #2563eb;
}

.rest-date-list {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 8px;
}

.rest-date-tag {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  background: #f5f5f5;
  border-radius: 4px;
  font-size: 12px;
  color: #666;
}

.rest-date-tag button {
  background: none;
  border: none;
  color: #999;
  cursor: pointer;
  font-size: 14px;
  padding: 0;
  line-height: 1;
}

.rest-date-tag button:hover {
  color: #ff4444;
}

.modal-footer {
  padding: 16px 20px;
  border-top: 1px solid #eee;
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}

.btn-cancel,
.btn-save {
  padding: 10px 20px;
  border-radius: 6px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
}

.btn-cancel {
  background: #f5f5f5;
  border: 1px solid #ddd;
  color: #333;
}

.btn-cancel:hover {
  background: #eee;
}

.btn-save {
  background: #3b82f6;
  border: none;
  color: #fff;
}

.btn-save:hover:not(:disabled) {
  background: #2563eb;
}

.btn-save:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
