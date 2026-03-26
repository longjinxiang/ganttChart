/**
 * 甘特图数据 - 支持拖拽任务
 * Gantt Chart Data Structure with Drag Support
 */

// 任务状态
export const TaskStatus = {
  PENDING: 'pending',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
}

// 依赖类型
export const DependencyType = {
  FINISH_TO_START: 'finish_to_start',   // FS - 任务A结束后任务B开始
  START_TO_START: 'start_to_start',     // SS - 任务A和任务B同时开始
  FINISH_TO_FINISH: 'finish_to_finish', // FF - 任务A和任务B同时结束
  START_TO_FINISH: 'start_to_finish',    // SF - 任务A开始时任务B结束
}

/**
 * 创建单个任务
 * @param {Object} config - 任务配置
 * @returns {Object} 任务对象
 */
export function createTask(config) {
  return {
    id: config.id || crypto.randomUUID(),
    name: config.name || '新任务',
    startDate: config.startDate instanceof Date ? config.startDate : new Date(config.startDate),
    endDate: config.endDate instanceof Date ? config.endDate : new Date(config.endDate),
    duration: config.duration ?? null, // 天数，null 表示根据日期计算
    progress: config.progress ?? 0, // 0-100
    status: config.status ?? TaskStatus.PENDING,
    color: config.color ?? null, // 自定义颜色
    dependencies: config.dependencies ?? [], // 依赖的任务ID数组
    dependencyType: config.dependencyType ?? DependencyType.FINISH_TO_START,
    collapsed: config.collapsed ?? false, // 是否折叠（用于层级任务）
    parentId: config.parentId ?? null, // 父任务ID（用于层级结构）
    assignee: config.assignee ?? null,
    description: config.description ?? '',
    // 拖拽相关（运行时）
    isDragging: false,
    originalStartDate: null,
    originalEndDate: null,
  }
}

/**
 * 计算任务持续天数
 * @param {Object} task - 任务对象
 * @returns {number} 持续天数
 */
export function getTaskDuration(task) {
  if (task.duration !== null) return task.duration
  const diffTime = task.endDate - task.startDate
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1
}

/**
 * 移动任务（拖拽时调用）
 * @param {Object} task - 任务对象
 * @param {number} days - 移动的天数（正数向后，负数向前）
 */
export function moveTask(task, days) {
  const msPerDay = 1000 * 60 * 60 * 24
  task.startDate = new Date(task.startDate.getTime() + days * msPerDay)
  task.endDate = new Date(task.endDate.getTime() + days * msPerDay)
}

/**
 * 调整任务时长（拖拽调整大小时调用）
 * @param {Object} task - 任务对象
 * @param {Date} newEndDate - 新的结束日期
 */
export function resizeTask(task, newEndDate) {
  task.endDate = newEndDate instanceof Date ? newEndDate : new Date(newEndDate)
  task.duration = null // 重置时长，由日期计算
}

/**
 * 创建任务依赖关系
 * @param {string} fromId - 源任务ID
 * @param {string} toId - 目标任务ID
 * @param {string} type - 依赖类型
 */
export function createDependency(fromId, toId, type = DependencyType.FINISH_TO_START) {
  return {
    id: crypto.randomUUID(),
    from: fromId,
    to: toId,
    type,
  }
}

/**
 * 根据日期范围筛选任务
 * @param {Array} tasks - 任务数组
 * @param {Date} rangeStart - 范围起始日期
 * @param {Date} rangeEnd - 范围结束日期
 * @returns {Array} 筛选后的任务
 */
export function filterTasksByDateRange(tasks, rangeStart, rangeEnd) {
  return tasks.filter(task => {
    return task.endDate >= rangeStart && task.startDate <= rangeEnd
  })
}

/**
 * 验证循环依赖
 * @param {Array} tasks - 所有任务
 * @param {string} taskId - 要添加依赖的任务ID
 * @param {string} newDepId - 新增的依赖ID
 * @returns {boolean} 是否会造成循环依赖
 */
export function wouldCreateCycle(tasks, taskId, newDepId) {
  const visited = new Set()
  const stack = [newDepId]

  while (stack.length > 0) {
    const current = stack.pop()
    if (current === taskId) return true
    if (visited.has(current)) continue
    visited.add(current)

    const task = tasks.find(t => t.id === current)
    if (task?.dependencies) {
      stack.push(...task.dependencies)
    }
  }
  return false
}

// 示例数据
export const sampleTasks = [
  createTask({
    id: 'task-1',
    name: '项目启动',
    startDate: '2026-03-25',
    endDate: '2026-03-26',
    progress: 100,
    status: TaskStatus.COMPLETED,
    color: '#4CAF50',
  }),
  createTask({
    id: 'task-2',
    name: '需求分析',
    startDate: '2026-03-27',
    endDate: '2026-03-30',
    progress: 80,
    status: TaskStatus.IN_PROGRESS,
    dependencies: ['task-1'],
    color: '#2196F3',
  }),
  createTask({
    id: 'task-3',
    name: 'UI 设计',
    startDate: '2026-03-31',
    endDate: '2026-04-05',
    progress: 50,
    status: TaskStatus.IN_PROGRESS,
    dependencies: ['task-2'],
    color: '#9C27B0',
  }),
  createTask({
    id: 'task-4',
    name: '前端开发',
    startDate: '2026-04-06',
    endDate: '2026-04-15',
    progress: 0,
    status: TaskStatus.PENDING,
    dependencies: ['task-3'],
    color: '#FF9800',
  }),
  createTask({
    id: 'task-5',
    name: '后端开发',
    startDate: '2026-04-06',
    endDate: '2026-04-15',
    progress: 0,
    status: TaskStatus.PENDING,
    dependencies: ['task-3'],
    dependencyType: DependencyType.START_TO_START,
    color: '#607D8B',
  }),
  createTask({
    id: 'task-6',
    name: '测试验收',
    startDate: '2026-04-16',
    endDate: '2026-04-20',
    progress: 0,
    status: TaskStatus.PENDING,
    dependencies: ['task-4', 'task-5'],
    color: '#F44336',
  }),
]
