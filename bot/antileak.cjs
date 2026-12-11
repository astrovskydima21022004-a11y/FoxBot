'use strict'

const fs = require('node:fs')
const path = require('node:path')

const MAX_ACTIONS = 400
const MAX_WARNINGS = 50

const DEFAULT_CONFIG = {
  enabled: true,
  windowSec: 120,
  cooldownSec: 900,
  stripRoles: true,
  kick: true,
  protectChannels: true,
  thresholds: {
    channelDelete: 2,
    roleDelete: 3,
    roleRemove: 3,
    ban: 3,
    kick: 3,
    bulkDelete: 3
  },
  whitelistUserIds: [],
  whitelistRoleIds: []
}

const TYPE_LABELS = {
  channelDelete: 'удаление каналов',
  roleDelete: 'удаление ролей',
  roleRemove: 'снятие ролей с участников',
  ban: 'баны',
  kick: 'кики',
  bulkDelete: 'массовое удаление сообщений'
}

let filePath = ''
let store = { config: JSON.parse(JSON.stringify(DEFAULT_CONFIG)), actions: [], warnings: [], cooldown: {} }
let dirty = false
let timer = null
let initialized = false

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function clamp(value, min, max, fallback) {
  const number = Math.round(Number(value))
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, number))
}

function idList(input) {
  return Array.isArray(input)
    ? input.map(item => String(item || '').trim()).filter(Boolean).slice(0, 100)
    : []
}

function normalizeConfig(input) {
  const raw = input && typeof input === 'object' ? input : {}
  const thresholds = raw.thresholds && typeof raw.thresholds === 'object' ? raw.thresholds : {}
  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : DEFAULT_CONFIG.enabled,
    windowSec: clamp(raw.windowSec, 60, 3600, DEFAULT_CONFIG.windowSec),
    cooldownSec: clamp(raw.cooldownSec, 60, 86400, DEFAULT_CONFIG.cooldownSec),
    stripRoles: typeof raw.stripRoles === 'boolean' ? raw.stripRoles : DEFAULT_CONFIG.stripRoles,
    kick: typeof raw.kick === 'boolean' ? raw.kick : DEFAULT_CONFIG.kick,
    protectChannels: typeof raw.protectChannels === 'boolean' ? raw.protectChannels : DEFAULT_CONFIG.protectChannels,
    thresholds: {
      channelDelete: clamp(thresholds.channelDelete, 2, 100, DEFAULT_CONFIG.thresholds.channelDelete),
      roleDelete: clamp(thresholds.roleDelete, 2, 100, DEFAULT_CONFIG.thresholds.roleDelete),
      roleRemove: clamp(thresholds.roleRemove, 2, 100, DEFAULT_CONFIG.thresholds.roleRemove),
      ban: clamp(thresholds.ban, 2, 100, DEFAULT_CONFIG.thresholds.ban),
      kick: clamp(thresholds.kick, 2, 100, DEFAULT_CONFIG.thresholds.kick),
      bulkDelete: clamp(thresholds.bulkDelete, 2, 100, DEFAULT_CONFIG.thresholds.bulkDelete)
    },
    whitelistUserIds: idList(raw.whitelistUserIds),
    whitelistRoleIds: idList(raw.whitelistRoleIds)
  }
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
  filePath = path.join(dir, 'antileak.json')
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    if (raw && typeof raw === 'object') {
      store = {
        config: normalizeConfig({ ...DEFAULT_CONFIG, ...(raw.config || {}), thresholds: { ...DEFAULT_CONFIG.thresholds, ...(raw.config?.thresholds || {}) } }),
        actions: Array.isArray(raw.actions) ? raw.actions : [],
        warnings: Array.isArray(raw.warnings) ? raw.warnings : [],
        cooldown: raw.cooldown && typeof raw.cooldown === 'object' ? raw.cooldown : {}
      }
    }
  } catch {}
  dirty = true
  flush()
  timer = setInterval(flush, 15_000)
  if (timer.unref) timer.unref()
}

function getConfig() {
  return clone(store.config)
}

function saveConfig(patch) {
  const raw = patch && typeof patch === 'object' ? patch : {}
  store.config = normalizeConfig({
    ...store.config,
    ...raw,
    thresholds: { ...store.config.thresholds, ...(raw.thresholds || {}) }
  })
  dirty = true
  flush()
  return getConfig()
}

function pruneActions(now) {
  const minAt = now - store.config.windowSec * 1000
  store.actions = store.actions.filter(action => Number(action.at) >= minAt)
  const cooldownMs = store.config.cooldownSec * 1000
  store.cooldown = Object.fromEntries(
    Object.entries(store.cooldown).filter(([, at]) => now - Number(at) < cooldownMs)
  )
}

function record(type, { guildId, actorId, actorName } = {}) {
  const config = store.config
  if (!config.enabled) return { triggered: false }
  if (!actorId) return { triggered: false }
  const threshold = Number(config.thresholds[type] || 0)
  if (!threshold) return { triggered: false }

  const now = Date.now()
  pruneActions(now)

  store.actions.push({
    type,
    guildId: String(guildId || ''),
    actorId: String(actorId),
    actorName: String(actorName || ''),
    at: now
  })
  if (store.actions.length > MAX_ACTIONS) {
    store.actions.splice(0, store.actions.length - MAX_ACTIONS)
  }
  dirty = true

  if (store.cooldown[actorId]) {
    return { triggered: false }
  }

  const count = store.actions.filter(action => action.actorId === String(actorId) && action.type === type).length
  if (count < threshold) {
    return { triggered: false, count, threshold }
  }

  store.cooldown[actorId] = now
  const warning = {
    id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
    guildId: String(guildId || ''),
    actorId: String(actorId),
    actorName: String(actorName || actorId),
    type,
    typeLabel: TYPE_LABELS[type] || type,
    count,
    windowSec: config.windowSec,
    stripRoles: config.stripRoles,
    kick: config.kick,
    at: new Date(now).toISOString(),
    seen: false
  }
  store.warnings.push(warning)
  if (store.warnings.length > MAX_WARNINGS) {
    store.warnings.splice(0, store.warnings.length - MAX_WARNINGS)
  }
  flush()
  return { triggered: true, warning, count, threshold }
}

function warnings() {
  return store.warnings
    .filter(warning => !warning.seen)
    .slice(-20)
    .reverse()
    .map(clone)
}

function allWarnings() {
  return store.warnings.slice().reverse().map(clone)
}

function markSeen(id) {
  const target = String(id || '')
  if (!target) return
  const warning = store.warnings.find(item => item.id === target)
  if (warning) {
    warning.seen = true
    dirty = true
    flush()
  }
}

function clearWarnings() {
  for (const warning of store.warnings) warning.seen = true
  dirty = true
  flush()
}

module.exports = { init, flush, getConfig, saveConfig, record, warnings, allWarnings, markSeen, clearWarnings }
