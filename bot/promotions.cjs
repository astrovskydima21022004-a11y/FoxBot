'use strict'

const fs = require('node:fs')
const path = require('node:path')

const MAX_ENTRIES = 2000

let filePath = ''
let store = { channelId: '', panel: null, entries: [] }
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

function init(dir) {
  if (initialized) return
  initialized = true
  filePath = path.join(dir, 'promotions.json')
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    if (raw && typeof raw === 'object') {
      store = {
        channelId: String(raw.channelId || ''),
        panel: raw.panel && typeof raw.panel === 'object' ? raw.panel : null,
        entries: Array.isArray(raw.entries) ? raw.entries : []
      }
    }
  } catch {}
  dirty = true
  flush()
  timer = setInterval(flush, 15_000)
  if (timer.unref) timer.unref()
}

function add(entry) {
  const record = {
    id: String(entry.id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`),
    guildId: String(entry.guildId || ''),
    userId: String(entry.userId || ''),
    username: String(entry.username || '').slice(0, 120),
    nick: String(entry.nick || '').slice(0, 120),
    position: String(entry.position || '').slice(0, 120),
    days: String(entry.days || '').slice(0, 40),
    screenshotUrl: String(entry.screenshotUrl || ''),
    screenshotData: String(entry.screenshotData || ''),
    status: 'pending',
    createdAt: String(entry.createdAt || new Date().toISOString()),
    channelId: String(entry.channelId || ''),
    messageId: String(entry.messageId || '')
  }
  store.entries.push(record)
  if (store.entries.length > MAX_ENTRIES) store.entries.splice(0, store.entries.length - MAX_ENTRIES)
  dirty = true
  flush()
  return record
}

function list(guildId) {
  return store.entries
    .filter(item => !guildId || item.guildId === String(guildId))
    .slice()
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
}

function setStatus(id, status) {
  const entry = store.entries.find(item => item.id === id)
  if (!entry) return null
  entry.status = status === 'approved' || status === 'rejected' ? status : 'pending'
  dirty = true
  flush()
  return entry
}

function getChannelId() {
  return store.channelId || ''
}

function setChannelId(channelId) {
  store.channelId = String(channelId || '')
  dirty = true
  flush()
}

function getPanel() {
  return store.panel || null
}

function setPanel(panel) {
  store.panel = panel && panel.channelId ? { channelId: String(panel.channelId), messageId: String(panel.messageId || '') } : null
  dirty = true
  flush()
}

function getScreenshot(id) {
  const entry = store.entries.find(item => item.id === String(id))
  return entry?.screenshotData || ''
}

module.exports = { init, add, list, setStatus, getChannelId, setChannelId, getPanel, setPanel, getScreenshot, flush }
