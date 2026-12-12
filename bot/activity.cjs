'use strict'

const fs = require('node:fs')
const path = require('node:path')

const MAX_RECORDS = 5000

let filePath = ''
let imageDir = ''
let store = { panel: null, records: [] }
let dirty = false
let timer = null
let initialized = false

function flush() {
  if (!dirty || !filePath) return
  dirty = false
  try {
    const tmp = `${filePath}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(store))
    fs.renameSync(tmp, filePath)
  } catch {
    dirty = true
  }
}

function init(dataDir) {
  if (initialized) return
  initialized = true
  filePath = path.join(dataDir, 'activity.json')
  imageDir = path.join(dataDir, 'activity')
  try {
    fs.mkdirSync(imageDir, { recursive: true })
  } catch {}
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    if (raw && typeof raw === 'object') {
      store = {
        panel: raw.panel && typeof raw.panel === 'object' ? raw.panel : null,
        records: Array.isArray(raw.records) ? raw.records : []
      }
    }
  } catch {}
  dirty = true
  flush()
  timer = setInterval(flush, 15_000)
  if (timer.unref) timer.unref()
}

function add({ guildId, userId, username, displayName, key, label, buffer, ext }) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const extension = String(ext || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png'
  const file = `${id}.${extension}`
  fs.writeFileSync(path.join(imageDir, file), buffer)
  const record = {
    id,
    guildId: String(guildId || ''),
    userId: String(userId || ''),
    username: String(username || '').slice(0, 120),
    displayName: String(displayName || '').slice(0, 120),
    key: String(key || ''),
    label: String(label || '').slice(0, 120),
    file,
    mime: extension === 'jpg' || extension === 'jpeg' ? 'image/jpeg' : `image/${extension}`,
    size: buffer.length,
    createdAt: new Date().toISOString()
  }
  store.records.push(record)
  if (store.records.length > MAX_RECORDS) store.records.splice(0, store.records.length - MAX_RECORDS)
  dirty = true
  flush()
  return record
}

function list(guildId) {
  return store.records
    .filter(item => !guildId || item.guildId === String(guildId))
    .slice()
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
}

function userCounts(guildId, userId) {
  const result = { week: {}, month: {}, all: {} }
  const now = Date.now()
  const weekMs = now - 7 * 86_400_000
  const monthMs = now - 30 * 86_400_000
  for (const item of store.records) {
    if (String(item.guildId) !== String(guildId) || String(item.userId) !== String(userId)) continue
    const time = new Date(item.createdAt).getTime()
    if (Number.isNaN(time)) continue
    for (const period of ['week', 'month', 'all']) {
      if (period === 'week' && time < weekMs) continue
      if (period === 'month' && time < monthMs) continue
      result[period][item.key] = (Number(result[period][item.key]) || 0) + 1
    }
  }
  return result
}

function resolveFile(record) {
  if (!record) return ''
  if (record.file) return record.file
  try {
    const name = fs.readdirSync(imageDir).find(item => item.startsWith(`${record.id}.`))
    if (name) {
      record.file = name
      dirty = true
      flush()
      return name
    }
  } catch {}
  return ''
}

function remove(id) {
  const index = store.records.findIndex(item => item.id === String(id))
  if (index === -1) return false
  const [record] = store.records.splice(index, 1)
  const file = resolveFile(record)
  if (file) {
    try {
      fs.unlinkSync(path.join(imageDir, file))
    } catch {}
  }
  dirty = true
  flush()
  return true
}

function image(id) {
  const record = store.records.find(item => item.id === String(id))
  if (!record) return null
  const file = resolveFile(record)
  if (!file) return null
  try {
    const buffer = fs.readFileSync(path.join(imageDir, file))
    return { buffer, mime: record.mime || 'image/png' }
  } catch {
    return null
  }
}

function getPanel() {
  return store.panel ? { ...store.panel } : null
}

function setPanel(panel) {
  store.panel = panel && panel.channelId ? { channelId: String(panel.channelId), messageId: String(panel.messageId || '') } : null
  dirty = true
  flush()
}

module.exports = { init, flush, add, list, userCounts, remove, image, getPanel, setPanel }
