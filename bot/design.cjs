'use strict'

const fs = require('node:fs')
const path = require('node:path')

const PANELS = ['apply', 'reports', 'departments', 'hires', 'promotions', 'mystats', 'activity', 'premium']

let filePath = ''
let store = { panels: {} }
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

function normalize(input) {
  const raw = input && typeof input === 'object' ? input : {}
  const panels = {}
  for (const id of PANELS) {
    const item = raw[id] || {}
    const color = String(item.color || '').trim()
    panels[id] = {
      color: /^#?[0-9a-f]{6}$/i.test(color) ? (color.startsWith('#') ? color : `#${color}`).toLowerCase() : '',
      style: ['primary', 'secondary', 'success', 'danger', 'keep'].includes(item.style) ? item.style : 'keep'
    }
  }
  return { panels }
}

function init(dir) {
  if (initialized) return
  initialized = true
  filePath = path.join(dir, 'design.json')
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    if (raw && typeof raw === 'object') store = normalize(raw)
  } catch {}
  dirty = true
  flush()
  timer = setInterval(flush, 15_000)
  if (timer.unref) timer.unref()
}

function getConfig() {
  return JSON.parse(JSON.stringify(normalize(store)))
}

function saveConfig(input) {
  store = normalize(input && input.panels ? input : { panels: input || {} })
  dirty = true
  flush()
  return getConfig()
}

function getPanel(id) {
  return getConfig().panels[id] || { color: '', style: 'keep' }
}

module.exports = { init, flush, getConfig, saveConfig, getPanel, PANELS }
