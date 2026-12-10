'use strict'

const MAX = 600
const entries = []
const colors = {
  reset: '\x1b[0m',
  gray: '\x1b[90m',
  cyan: '\x1b[36m',
  yellow: '\x1b[33m',
  red: '\x1b[31m'
}

function fmtTime(date = new Date()) {
  const p = n => String(n).padStart(2, '0')
  return `${p(date.getHours())}:${p(date.getMinutes())}:${p(date.getSeconds())}`
}

function log(level, category, message, details) {
  const entry = { at: new Date().toISOString(), level, category, message: String(message) }
  if (details !== undefined) {
    try {
      entry.details = JSON.parse(JSON.stringify(details))
    } catch {
      entry.details = String(details)
    }
  }
  entries.push(entry)
  if (entries.length > MAX) entries.splice(0, entries.length - MAX)

  const label =
    (level === 'error' ? colors.red : level === 'warn' ? colors.yellow : colors.cyan) +
    `[${String(level).toUpperCase()}]` +
    colors.reset
  const head = colors.gray + fmtTime() + colors.reset + ' ' + label + ` [${category}]`
  const suffix = entry.details ? ` ${JSON.stringify(entry.details)}` : ''
  const line = `${head} ${entry.message}${suffix}`
  if (level === 'error') console.error(line)
  else if (level === 'warn') console.warn(line)
  else console.log(line)
}

function getLogs() {
  return entries.slice()
}

function clearLogs() {
  entries.length = 0
}

module.exports = { log, getLogs, clearLogs }