/**
 * localStorage 持久化工具
 * 包含防抖、错误处理、JSON导入/导出功能
 */

const STORAGE_KEY = 'ganttMiniMax_data'
const STORAGE_VERSION = 1

/**
 * 存储数据结构
 * @typedef {Object} StorageData
 * @property {number} version - 数据版本
 * @property {Object[]} tasks - 任务数组（Date序列化为ISO字符串）
 * @property {Object[]} workers - 工人数组
 */

/**
 * 深度克隆并序列化日期
 * @param {any} obj - 要序列化的对象
 * @returns {any} 序列化后的对象
 */
function serialize(obj) {
  return JSON.parse(JSON.stringify(obj, (key, value) => {
    if (value instanceof Date) {
      return { __type: 'Date', value: value.toISOString() }
    }
    return value
  }))
}

/**
 * 反序列化日期
 * @param {any} obj - 要反序列化的对象
 * @returns {any} 反序列化后的对象
 */
function deserialize(obj) {
  return JSON.parse(JSON.stringify(obj), (key, value) => {
    if (value && typeof value === 'object' && value.__type === 'Date') {
      return new Date(value.value)
    }
    return value
  })
}

/**
 * 从 localStorage 加载数据
 * @returns {{ tasks: Object[], workers: Object[] } | null} 加载的数据，失败返回null
 */
export function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (data.version !== STORAGE_VERSION) {
      console.warn('Storage version mismatch, ignoring stored data')
      return null
    }
    return {
      tasks: deserialize(data.tasks),
      workers: deserialize(data.workers),
    }
  } catch (e) {
    console.error('Failed to load from localStorage:', e)
    return null
  }
}

/**
 * 保存数据到 localStorage
 * @param {Object[]} tasks - 任务数组
 * @param {Object[]} workers - 工人数组
 * @throws {Error} QuotaExceededError 时抛出
 */
export function saveToStorage(tasks, workers) {
  const data = {
    version: STORAGE_VERSION,
    tasks: serialize(tasks),
    workers: serialize(workers),
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

/**
 * 创建防抖函数
 * @param {Function} fn - 要防抖的函数
 * @param {number} delay - 延迟毫秒数
 * @returns {Function} 防抖后的函数
 */
export function debounce(fn, delay) {
  let timer = null
  return function (...args) {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      fn.apply(this, args)
    }, delay)
  }
}

/**
 * 导出声誉数据为 JSON 字符串
 * @param {Object[]} tasks - 任务数组
 * @param {Object[]} workers - 工人数组
 * @returns {string} JSON 字符串
 */
export function exportToJSON(tasks, workers) {
  const data = {
    version: STORAGE_VERSION,
    tasks: serialize(tasks),
    workers: serialize(workers),
    exportedAt: new Date().toISOString(),
  }
  return JSON.stringify(data, null, 2)
}

/**
 * 从 JSON 字符串导入数据
 * @param {string} jsonStr - JSON 字符串
 * @returns {{ tasks: Object[], workers: Object[] } | null} 解析后的数据，失败返回null
 */
export function importFromJSON(jsonStr) {
  try {
    const data = JSON.parse(jsonStr)
    if (!data.tasks || !Array.isArray(data.tasks)) {
      throw new Error('Invalid data format')
    }
    return {
      tasks: deserialize(data.tasks),
      workers: deserialize(data.workers || []),
    }
  } catch (e) {
    console.error('Failed to import from JSON:', e)
    return null
  }
}

/**
 * 清除 localStorage 中的数据
 */
export function clearStorage() {
  localStorage.removeItem(STORAGE_KEY)
}
