const fs = require('node:fs')
const path = require('node:path')

let source = null

function setDataDir(value) {
  if (typeof value === 'function') {
    source = value
  } else if (value) {
    const dir = String(value)
    source = () => dir
  } else {
    source = null
  }
}

function getDataDir() {
  if (!source) {
    throw new Error('Data directory is not configured. Call setDataDir() before using the bot.')
  }
  const dir = path.resolve(String(source()))
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

module.exports = { setDataDir, getDataDir }