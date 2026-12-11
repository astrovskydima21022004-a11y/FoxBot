const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

const root = path.join(__dirname, '..')
const exe = path.join(root, 'release', 'win-unpacked', 'FoxBot.exe')
const ico = path.join(root, 'build', 'icon.ico')

if (!fs.existsSync(exe)) {
  console.error('Не найден exe:', exe)
  process.exit(1)
}
if (!fs.existsSync(ico)) {
  console.error('Не найден icon.ico:', ico)
  process.exit(1)
}

function findRcedit() {
  const cacheRoot = path.join(process.env.LOCALAPPDATA || '', 'electron-builder', 'Cache', 'winCodeSign')
  if (fs.existsSync(cacheRoot)) {
    for (const dir of fs.readdirSync(cacheRoot)) {
      const candidate = path.join(cacheRoot, dir, 'rcedit-x64.exe')
      if (fs.existsSync(candidate)) return candidate
    }
  }
  return null
}

const rcedit = findRcedit()
if (!rcedit) {
  console.error('rcedit-x64.exe не найден в кэше electron-builder')
  process.exit(1)
}

execFileSync(rcedit, [exe, '--set-icon', ico], { stdio: 'inherit' })
console.log('Иконка встроена:', exe)
