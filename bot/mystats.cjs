'use strict'

const fs = require('node:fs')
const path = require('node:path')

let filePath = ''
let store = { panel: null }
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
  filePath = path.join(dir, 'mystats.json')
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    if (raw && typeof raw === 'object') store = { panel: raw.panel && typeof raw.panel === 'object' ? raw.panel : null }
  } catch {}
  dirty = true
  flush()
  timer = setInterval(flush, 15_000)
  if (timer.unref) timer.unref()
}

function getPanel() {
  return store.panel ? { ...store.panel } : null
}

function setPanel(panel) {
  store.panel = panel && panel.channelId ? { channelId: String(panel.channelId), messageId: String(panel.messageId || '') } : null
  dirty = true
  flush()
}

module.exports = { init, flush, getPanel, setPanel }
