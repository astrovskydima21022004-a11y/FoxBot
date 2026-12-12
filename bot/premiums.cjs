'use strict'

const fs = require('node:fs')
const path = require('node:path')

const DEFAULT_CONFIG = {
  rates: {},
  hireRate: 0,
  reportRate: 0,
  voiceTiers: [
    { hours: 10, amount: 0 },
    { hours: 20, amount: 0 }
  ]
}

let filePath = ''
let store = { panel: null, config: JSON.parse(JSON.stringify(DEFAULT_CONFIG)), adjustments: {} }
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

function num(value, fallback = 0, max = 1_000_000_000) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed < 0) return fallback
  return Math.min(max, Math.round(parsed))
}

function normalizeConfig(input) {
  const raw = input && typeof input === 'object' ? input : {}
  const rates = {}
  if (raw.rates && typeof raw.rates === 'object') {
    for (const [key, value] of Object.entries(raw.rates)) {
      rates[String(key)] = num(value, 0)
    }
  }
  const tiers = (Array.isArray(raw.voiceTiers) ? raw.voiceTiers : DEFAULT_CONFIG.voiceTiers)
    .map(tier => ({ hours: num(tier?.hours, 0, 500), amount: num(tier?.amount, 0) }))
    .filter(tier => tier.hours > 0)
    .slice(0, 10)
    .sort((a, b) => a.hours - b.hours)
  return {
    rates,
    hireRate: num(raw.hireRate, 0),
    reportRate: num(raw.reportRate, 0),
    voiceTiers: tiers.length ? tiers : DEFAULT_CONFIG.voiceTiers.map(tier => ({ ...tier }))
  }
}

function init(dir) {
  if (initialized) return
  initialized = true
  filePath = path.join(dir, 'premiums.json')
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    if (raw && typeof raw === 'object') {
      store = {
        panel: raw.panel && typeof raw.panel === 'object' ? raw.panel : null,
        config: normalizeConfig(raw.config),
        adjustments: raw.adjustments && typeof raw.adjustments === 'object' ? raw.adjustments : {}
      }
    }
  } catch {}
  dirty = true
  flush()
  timer = setInterval(flush, 15_000)
  if (timer.unref) timer.unref()
}

function getConfig() {
  return JSON.parse(JSON.stringify(store.config))
}

function saveConfig(patch) {
  const raw = patch && typeof patch === 'object' ? patch : {}
  store.config = normalizeConfig({
    ...store.config,
    ...raw,
    rates: { ...store.config.rates, ...(raw.rates || {}) }
  })
  dirty = true
  flush()
  return getConfig()
}

function getPanel() {
  return store.panel ? { ...store.panel } : null
}

function setPanel(panel) {
  store.panel = panel && panel.channelId ? { channelId: String(panel.channelId), messageId: String(panel.messageId || '') } : null
  dirty = true
  flush()
}

function getAdjustment(guildId, weekKey, userId) {
  const guild = store.adjustments[String(guildId)] || {}
  const week = guild[String(weekKey)] || {}
  return week[String(userId)] || { removed: {}, counts: {} }
}

function setAdjustment({ guildId, weekKey, userId, itemId, removed, count }) {
  const gid = String(guildId || '')
  const week = String(weekKey || '')
  const uid = String(userId || '')
  const id = String(itemId || '')
  if (!gid || !week || !uid || !id) return false
  store.adjustments[gid] = store.adjustments[gid] || {}
  store.adjustments[gid][week] = store.adjustments[gid][week] || {}
  const entry = store.adjustments[gid][week][uid] || { removed: {}, counts: {} }
  if (typeof removed === 'boolean') {
    if (removed) entry.removed[id] = true
    else delete entry.removed[id]
  }
  if (count !== undefined) {
    const value = Math.max(0, Math.round(Number(count) || 0))
    entry.counts[id] = value
  }
  store.adjustments[gid][week][uid] = entry
  dirty = true
  flush()
  return true
}

module.exports = { init, flush, getConfig, saveConfig, getPanel, setPanel, getAdjustment, setAdjustment }
