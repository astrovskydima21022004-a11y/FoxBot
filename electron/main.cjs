const { app, BrowserWindow, ipcMain, safeStorage, shell } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const {
  startBot,
  stopBot,
  restartBot,
  toggleRole,
  selectGuild,
  refreshMembers,
  reviewApplication,
  saveApplicationConfig,
  publishApplicationPanel,
  publishReportPanel,
  sendReportDigest,
  isRunning
} = require('./bot.cjs')

const DEV_URL = process.env.FOXBOT_DEV_URL || ''
const isDev = Boolean(DEV_URL)

const APP_ICON = app.isPackaged
  ? path.join(process.resourcesPath, 'icon.ico')
  : path.join(__dirname, '..', 'build', 'icon.ico')

let mainWindow = null
let lastState = null

function tokenFile() {
  return path.join(app.getPath('userData'), 'bot-token.bin')
}

function readToken() {
  try {
    if (!fs.existsSync(tokenFile())) return ''
    const data = fs.readFileSync(tokenFile())
    if (safeStorage.isEncryptionAvailable()) {
      return safeStorage.decryptString(data).trim()
    }
    return Buffer.from(data).toString('utf8').trim()
  } catch {
    return ''
  }
}

function writeToken(token) {
  try {
    const data = safeStorage.isEncryptionAvailable()
      ? safeStorage.encryptString(token.trim())
      : Buffer.from(token.trim(), 'utf8')
    fs.writeFileSync(tokenFile(), data)
    return true
  } catch {
    return false
  }
}

function clearToken() {
  try {
    if (fs.existsSync(tokenFile())) fs.unlinkSync(tokenFile())
  } catch {}
}

function send(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload)
  }
}

function emitState(state) {
  lastState = state
  send('bot:state', state)
}

async function launchBot() {
  const token = readToken()
  if (!token) return emitState(emptyState('Токен не сохранён'))
  try {
    await startBot(token, emitState)
  } catch (error) {
    emitState(failureState(error))
  }
}

function emptyState(error = '') {
  return {
    configured: Boolean(readToken()),
    running: false,
    ready: false,
    starting: false,
    error,
    bot: null,
    guilds: [],
    guildId: null,
    guild: null
  }
}

function failureState(error) {
  const message = friendly(String(error?.message || error || 'Ошибка подключения'))
  return { ...emptyState(message), configured: Boolean(readToken()) }
}

function friendly(message) {
  if (/invalid token|401|unauthorized|token/i.test(message)) {
    return 'Неверный токен бота. Проверьте токен и попробуйте снова.'
  }
  if (/intent/i.test(message)) {
    return 'Включите Server Members Intent во вкладке «Бот» в Developer Portal.'
  }
  if (/permission|403|missing access/i.test(message)) {
    return 'У бота нет нужных прав или его роль ниже управляемой роли.'
  }
  return message.length > 280 ? `${message.slice(0, 280)}…` : message
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 1040,
    minHeight: 680,
    backgroundColor: '#09080d',
    show: false,
    frame: false,
    thickFrame: true,
    autoHideMenuBar: true,
    title: 'FoxBot',
    icon: APP_ICON,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  mainWindow.once('ready-to-show', () => mainWindow.show())

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })

  if (isDev) {
    mainWindow.loadURL(DEV_URL)
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

app.whenReady().then(() => {
  app.setAppUserModelId('ru.foxbot.launcher')
  createWindow()
  setTimeout(() => {
    if (readToken()) launchBot()
  }, 800)

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', async () => {
  try {
    if (isRunning()) await stopBot()
  } catch {}
  if (process.platform !== 'darwin') app.quit()
})

ipcMain.handle('bot:status', async () => lastState || emptyState())

ipcMain.handle('bot:token:has', () => Boolean(readToken()))

ipcMain.handle('bot:token:save', async (_event, token) => {
  const value = String(token || '').trim()
  if (value.length < 20) {
    emitState({ ...emptyState(), configured: Boolean(readToken()), error: 'Токен слишком короткий. Скопируйте полный токен бота.' })
    return false
  }
  try {
    await stopBot()
  } catch {}
  const saved = writeToken(value)
  if (!saved) {
    emitState({ ...emptyState(), error: 'Не удалось сохранить токен на диск.' })
    return false
  }
  await launchBot()
  return true
})

ipcMain.handle('bot:token:clear', async () => {
  try {
    await stopBot()
  } catch {}
  clearToken()
  emitState(emptyState())
  return true
})

ipcMain.handle('bot:start', async () => {
  if (!isRunning()) await launchBot()
  return true
})

ipcMain.handle('bot:stop', async () => {
  try {
    await stopBot()
  } catch {}
  emitState(emptyState())
  return true
})

ipcMain.handle('bot:refresh', async () => {
  try {
    await refreshMembers()
  } catch (error) {
    send('bot:error', friendly(String(error?.message || error)))
  }
  return true
})

ipcMain.handle('bot:guild:select', async (_event, guildId) => {
  try {
    selectGuild(String(guildId || ''))
    await refreshMembers()
  } catch (error) {
    send('bot:error', friendly(String(error?.message || error)))
  }
  return true
})

ipcMain.handle('bot:role:toggle', async (_event, payload) => {
  try {
    await toggleRole(payload)
  } catch (error) {
    send('bot:error', friendly(String(error?.message || error)))
  }
  return true
})

ipcMain.handle('win:minimize', () => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.minimize()
  return true
})

ipcMain.handle('win:toggle-maximize', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return false
  if (mainWindow.isMaximized()) mainWindow.unmaximize()
  else mainWindow.maximize()
  return mainWindow.isMaximized()
})

ipcMain.handle('win:close', () => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.close()
  return true
})

ipcMain.handle('apps:approve', async (_event, id) => reviewApplication(String(id), true, 'Панель FoxBot'))

ipcMain.handle('apps:reject', async (_event, id) => reviewApplication(String(id), false, 'Панель FoxBot'))

ipcMain.handle('apps:save-config', async (_event, config) => saveApplicationConfig(config))

ipcMain.handle('apps:publish-panel', async () => publishApplicationPanel())

ipcMain.handle('reports:publish-panel', async () => publishReportPanel())

ipcMain.handle('reports:send-digest', async () => sendReportDigest())

ipcMain.handle('app:open-external', async (_event, url) => {
  if (/^https?:\/\//i.test(String(url || ''))) await shell.openExternal(String(url))
  return true
})

ipcMain.handle('app:restart-bot', async () => {
  try {
    await restartBot()
  } catch (error) {
    emitState(failureState(error))
  }
  return true
})
