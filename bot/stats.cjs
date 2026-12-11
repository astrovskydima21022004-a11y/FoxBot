'use strict'

const fs = require('node:fs')
const path = require('node:path')

const TIME_ZONE = 'Europe/Moscow'
const FLUSH_MS = 15_000
const KEEP_DAYS = 400

let filePath = ''
let store = { users: {}, sessions: {} }
let dirty = false
let flushTimer = null
let initialized = false

function dateKey(value = Date.now()) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date)
  const pick = type => parts.find(part => part.type === type)?.value || ''
  return `${pick('year')}-${pick('month')}-${pick('day')}`
}

function sumDays(map, sinceKey) {
  if (!map || typeof map !== 'object') return 0
  let total = 0
  for (const [key, value] of Object.entries(map)) {
    if (key >= sinceKey) total += Number(value) || 0
  }
  return total
}

function ensureUser(userId, name) {
  const id = String(userId || '')
  if (!id) return null
  let user = store.users[id]
  if (!user || typeof user !== 'object') {
    user = { name: String(name || id), messages: { total: 0, days: {} }, voice: { total: 0, days: {} }, lastSeen: 0 }
    store.users[id] = user
  }
  if (!user.messages || typeof user.messages !== 'object') user.messages = { total: 0, days: {} }
  if (!user.messages.days || typeof user.messages.days !== 'object') user.messages.days = {}
  if (!user.voice || typeof user.voice !== 'object') user.voice = { total: 0, days: {} }
  if (!user.voice.days || typeof user.voice.days !== 'object') user.voice.days = {}
  const label = String(name || '').trim()
  if (label && user.name !== label) user.name = label
  return user
}

function prune() {
  const cutoff = dateKey(Date.now() - KEEP_DAYS * 86_400_000)
  let removed = 0
  for (const user of Object.values(store.users)) {
    for (const bucket of [user.messages?.days, user.voice?.days]) {
      if (!bucket || typeof bucket !== 'object') continue
      for (const key of Object.keys(bucket)) {
        if (key < cutoff) {
          delete bucket[key]
          removed++
        }
      }
    }
  }
  return removed
}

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
  filePath = path.join(dir, 'stats.json')
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    if (raw && typeof raw === 'object') {
      store.users = raw.users && typeof raw.users === 'object' ? raw.users : {}
    }
  } catch {}
  store.sessions = {}
  prune()
  dirty = true
  flush()
  flushTimer = setInterval(flush, FLUSH_MS)
  if (flushTimer.unref) flushTimer.unref()
}

function addMessage(userId, name) {
  const user = ensureUser(userId, name)
  if (!user) return
  const key = dateKey()
  user.messages.total = (Number(user.messages.total) || 0) + 1
  user.messages.days[key] = (Number(user.messages.days[key]) || 0) + 1
  user.lastSeen = Date.now()
  dirty = true
}

function voiceJoin(userId, name) {
  const id = String(userId || '')
  if (!id) return
  ensureUser(id, name)
  if (store.sessions[id]) return
  store.sessions[id] = { at: Date.now() }
  dirty = true
}

function voiceLeave(userId) {
  const id = String(userId || '')
  if (!id) return
  const session = store.sessions[id]
  if (!session) return
  delete store.sessions[id]
  const duration = Math.max(0, Date.now() - (Number(session.at) || Date.now()))
  dirty = true
  if (duration < 1000) return
  const user = ensureUser(id)
  if (!user) return
  const key = dateKey()
  user.voice.total = (Number(user.voice.total) || 0) + duration
  user.voice.days[key] = (Number(user.voice.days[key]) || 0) + duration
  user.lastSeen = Date.now()
}

function isInVoice(userId) {
  return Boolean(store.sessions[String(userId || '')])
}

function summarize() {
  const now = Date.now()
  const weekMs = now - 7 * 86_400_000
  const monthMs = now - 30 * 86_400_000
  const weekKey = dateKey(weekMs)
  const monthKey = dateKey(monthMs)
  const users = []
  for (const [userId, user] of Object.entries(store.users)) {
    if (!user || typeof user !== 'object') continue
    const session = store.sessions[userId]
    let activeAll = 0
    let activeWeek = 0
    let activeMonth = 0
    if (session) {
      const at = Number(session.at) || now
      activeAll = Math.max(0, now - at)
      activeWeek = Math.max(0, now - Math.max(at, weekMs))
      activeMonth = Math.max(0, now - Math.max(at, monthMs))
    }
    users.push({
      userId,
      name: String(user.name || userId),
      messages: {
        week: sumDays(user.messages?.days, weekKey),
        month: sumDays(user.messages?.days, monthKey),
        all: Number(user.messages?.total) || 0
      },
      voice: {
        week: sumDays(user.voice?.days, weekKey) + activeWeek,
        month: sumDays(user.voice?.days, monthKey) + activeMonth,
        all: (Number(user.voice?.total) || 0) + activeAll
      },
      lastSeen: Number(user.lastSeen) || 0
    })
  }
  users.sort((a, b) => b.messages.all - a.messages.all)
  const activeSessions = Object.entries(store.sessions).map(([userId, session]) => ({
    userId,
    at: Number(session?.at) || now
  }))
  return {
    users,
    activeVoice: activeSessions.length,
    activeSessions,
    updatedAt: now
  }
}

module.exports = { init, addMessage, voiceJoin, voiceLeave, isInVoice, summarize, flush, dateKey }
