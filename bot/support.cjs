'use strict'

const fs = require('node:fs')
const path = require('node:path')

const MAX_RECORDS = 3000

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
  filePath = path.join(dataDir, 'support.json')
  imageDir = path.join(dataDir, 'support')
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

function add({ guildId, userId, username, displayName, type, title, text, buffer, ext }) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const file = buffer?.length ? `${id}.${String(ext || 'png').replace(/[^a-z0-9]/gi, '') || 'png'}` : ''
  if (file) {
    try {
      fs.writeFileSync(path.join(imageDir, file), buffer)
    } catch {}
  }
  const record = {
    id,
    guildId: String(guildId || ''),
    userId: String(userId || ''),
    username: String(username || '').slice(0, 120),
    displayName: String(displayName || '').slice(0, 120),
    type: type === 'idea' ? 'idea' : 'bug',
    title: String(title || '').slice(0, 200),
    text: String(text || '').slice(0, 2000),
    file,
    createdAt: new Date().toISOString(),
    status: 'new'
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

function setStatus(id, status) {
  const record = store.records.find(item => item.id === String(id))
  if (!record) return false
  record.status = status === 'resolved' ? 'resolved' : 'new'
  dirty = true
  flush()
  return true
}

function remove(id) {
  const index = store.records.findIndex(item => item.id === String(id))
  if (index === -1) return false
  const [record] = store.records.splice(index, 1)
  if (record.file) {
    try {
      fs.unlinkSync(path.join(imageDir, record.file))
    } catch {}
  }
  dirty = true
  flush()
  return true
}

function image(id) {
  const record = store.records.find(item => item.id === String(id))
  if (!record?.file) return null
  try {
    return { buffer: fs.readFileSync(path.join(imageDir, record.file)), mime: 'image/png' }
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

module.exports = { init, flush, add, list, setStatus, remove, image, getPanel, setPanel }
