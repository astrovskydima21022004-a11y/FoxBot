'use strict'

const fs = require('node:fs')
const path = require('node:path')

const MAX_HIRES = 5000

let filePath = ''
let imageDir = ''
let store = { hires: [], meta: {} }
let dirty = false
let flushTimer = null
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
  filePath = path.join(dir, 'hires.json')
  imageDir = path.join(dir, 'hires')
  try {
    fs.mkdirSync(imageDir, { recursive: true })
  } catch {}
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    if (raw && typeof raw === 'object') {
      store.hires = Array.isArray(raw.hires) ? raw.hires : []
      store.meta = raw.meta && typeof raw.meta === 'object' ? raw.meta : {}
    }
  } catch {}
  dirty = true
  flush()
  flushTimer = setInterval(flush, 15_000)
  if (flushTimer.unref) flushTimer.unref()
}

function addHire(entry, imageBuffer = null) {
  const record = {
    id: String(entry.id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`),
    guildId: String(entry.guildId || ''),
    recruiterId: String(entry.recruiterId || ''),
    recruiterNick: String(entry.recruiterNick || '').slice(0, 100),
    hireeNick: String(entry.hireeNick || '').slice(0, 100),
    createdAt: String(entry.createdAt || new Date().toISOString()),
    channelId: String(entry.channelId || ''),
    messageId: String(entry.messageId || ''),
    screenshotUrl: String(entry.screenshotUrl || ''),
    file: ''
  }
  if (imageBuffer?.length) {
    try {
      record.file = `${record.id}.png`
      fs.writeFileSync(path.join(imageDir, record.file), imageBuffer)
    } catch {
      record.file = ''
    }
  }
  store.hires.push(record)
  if (store.hires.length > MAX_HIRES) store.hires.splice(0, store.hires.length - MAX_HIRES)
  dirty = true
  flush()
  return record
}

function listHires(guildId) {
  return store.hires
    .filter(item => !guildId || item.guildId === String(guildId))
    .slice()
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
}

function stats(guildId) {
  const now = Date.now()
  const weekMs = now - 7 * 86_400_000
  const monthMs = now - 30 * 86_400_000
  const map = new Map()
  for (const item of store.hires) {
    if (guildId && item.guildId !== String(guildId)) continue
    const key = item.recruiterId || item.recruiterNick
    if (!key) continue
    const time = new Date(item.createdAt).getTime()
    if (!map.has(key)) {
      map.set(key, {
        userId: item.recruiterId,
        name: item.recruiterNick || item.recruiterId,
        week: 0,
        month: 0,
        all: 0,
        lastAt: item.createdAt
      })
    }
    const row = map.get(key)
    row.all += 1
    if (time >= monthMs) row.month += 1
    if (time >= weekMs) row.week += 1
    if (String(item.createdAt) > String(row.lastAt)) {
      row.lastAt = item.createdAt
      if (item.recruiterNick) row.name = item.recruiterNick
    }
  }
  return [...map.values()].sort((a, b) => b.all - a.all)
}

function daily(guildId, dateKey) {
  return store.hires.filter(item => {
    if (guildId && item.guildId !== String(guildId)) return false
    const date = new Date(item.createdAt)
    if (Number.isNaN(date.getTime())) return false
    return date.toISOString().slice(0, 10) === dateKey
  })
}

function getMeta() {
  return { ...store.meta }
}

function setMeta(patch) {
  store.meta = { ...store.meta, ...patch }
  dirty = true
  flush()
}

function image(id) {
  const record = store.hires.find(item => item.id === String(id))
  if (!record) return null
  const file = record.file || ''
  if (!file) return null
  try {
    return { buffer: fs.readFileSync(path.join(imageDir, file)), mime: 'image/png' }
  } catch {
    return null
  }
}

function removeHire(id) {
  const index = store.hires.findIndex(item => item.id === String(id))
  if (index === -1) return false
  const [record] = store.hires.splice(index, 1)
  if (record.file) {
    try {
      fs.unlinkSync(path.join(imageDir, record.file))
    } catch {}
  }
  dirty = true
  flush()
  return true
}

module.exports = { init, addHire, listHires, stats, daily, getMeta, setMeta, flush, image, removeHire }
