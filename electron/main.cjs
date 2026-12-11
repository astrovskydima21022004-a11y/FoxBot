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
  sendAnnouncement,
  submitHire,
  getHires,
  getHireConfig,
  saveHireConfig,
  publishHirePanel,
  getDepartmentConfig,
  saveDepartmentConfig,
  publishDepartmentPanel,
  publishPromotionPanel,
  getPromotions,
  getPromotionScreenshot,
  decidePromotion,
  getAntiLeak,
  saveAntiLeak,
  clearAntiLeakWarnings,
  getStats,
  isRunning
} = require('./bot.cjs')

const DEV_URL = process.env.FOXBOT_DEV_URL || ''
const isDev = Boolean(DEV_URL)

const APP_ICON = app.isPackaged
  ? path.join(process.resourcesPath, 'icon.ico')
  : path.join(__dirname, '..', 'build', 'icon.ico')

let mainWindow = null
let splashWindow = null
let lastState = null
let remoteTimer = null

function createSplash() {
  splashWindow = new BrowserWindow({
    width: 480,
    height: 330,
    frame: false,
    resizable: false,
    movable: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    backgroundColor: '#0b0a10',
    webPreferences: { contextIsolation: true, nodeIntegration: false }
  })
  const logoPath = app.isPackaged
    ? path.join(process.resourcesPath, 'icon.png')
    : path.join(__dirname, '..', 'build', 'icon.png')
  let logoData = ''
  try {
    logoData = fs.readFileSync(logoPath).toString('base64')
  } catch {}
  const logoTag = logoData
    ? `<img class="logo" src="data:image/png;base64,${logoData}" alt="FoxBot" />`
    : `<div class="logo-fallback">F</div>`
  const html = `<!doctype html>
<html><head><meta charset="utf-8"><style>
html,body{margin:0;height:100%;background:#0b0a10;color:#e9e6ef;font-family:'Segoe UI',system-ui,sans-serif;overflow:hidden}
.wrap{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;border:1px solid rgba(255,255,255,.08);border-radius:20px;background:radial-gradient(130% 120% at 50% 0%,rgba(255,48,82,.22),transparent 62%),#0b0a10;position:relative}
.wrap:before{content:'';position:absolute;inset:0;border-radius:20px;background:linear-gradient(160deg,rgba(255,255,255,.05),transparent 40%);pointer-events:none}
.logo{width:112px;height:112px;border-radius:26px;object-fit:cover;box-shadow:0 24px 60px rgba(255,48,82,.35),0 0 0 1px rgba(255,255,255,.08);animation:pop .65s cubic-bezier(.2,.9,.2,1) both}
.logo-fallback{width:112px;height:112px;border-radius:26px;display:grid;place-items:center;background:linear-gradient(145deg,#ff3052,#ff7a9c);box-shadow:0 24px 60px rgba(255,48,82,.38);font-weight:800;font-size:52px;color:#fff;animation:pop .65s cubic-bezier(.2,.9,.2,1) both}
.name{font-size:19px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#fff;opacity:.95}
.sub{font-size:11px;color:rgba(255,255,255,.4);letter-spacing:.06em}
.bar{width:240px;height:4px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden;position:relative}
.bar:after{content:'';position:absolute;inset:0;width:42%;border-radius:99px;background:linear-gradient(90deg,#ff3052,#ff9ab0);animation:run 1.2s cubic-bezier(.4,0,.2,1) infinite}
@keyframes run{0%{transform:translateX(-120%)}100%{transform:translateX(320%)}}
@keyframes pop{from{transform:scale(.72);opacity:0}to{transform:scale(1);opacity:1}}
</style></head>
<body><div class="wrap">
${logoTag}
<div class="name">FoxBot</div>
<div class="sub">Discord-панель управления</div>
<div class="bar"></div>
<div class="sub">Запускаю приложение…</div>
</div></body></html>`
  splashWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
  splashWindow.once('ready-to-show', () => {
    if (splashWindow) splashWindow.show()
  })
  splashWindow.on('closed', () => {
    splashWindow = null
  })
}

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

function remoteConfigFile() {
  return path.join(app.getPath('userData'), 'remote-config.bin')
}

function readRemoteConfig() {
  try {
    if (!fs.existsSync(remoteConfigFile())) return null
    const data = fs.readFileSync(remoteConfigFile())
    const text = safeStorage.isEncryptionAvailable()
      ? safeStorage.decryptString(data)
      : Buffer.from(data).toString('utf8')
    const parsed = JSON.parse(text)
    const url = String(parsed.url || '').trim().replace(/\/+$/, '')
    const key = String(parsed.key || '').trim()
    if (!url || !key) return null
    return { url, key }
  } catch {
    return null
  }
}

function writeRemoteConfig(config) {
  try {
    const text = JSON.stringify({
      url: String(config.url || '').trim().replace(/\/+$/, ''),
      key: String(config.key || '').trim()
    })
    const data = safeStorage.isEncryptionAvailable()
      ? safeStorage.encryptString(text)
      : Buffer.from(text, 'utf8')
    fs.writeFileSync(remoteConfigFile(), data)
    return true
  } catch {
    return false
  }
}

function clearRemoteConfig() {
  try {
    if (fs.existsSync(remoteConfigFile())) fs.unlinkSync(remoteConfigFile())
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
  const remote = Boolean(readRemoteConfig())
  return {
    configured: Boolean(readToken()) || remote,
    remote,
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
  return { ...emptyState(message), configured: Boolean(readToken()) || Boolean(readRemoteConfig()) }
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

async function remoteRequest(pathname, { method = 'POST', body } = {}) {
  const config = readRemoteConfig()
  if (!config) throw new Error('Сервер не настроен')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 12000)
  try {
    const response = await fetch(`${config.url}${pathname}`, {
      method,
      headers: {
        'content-type': 'application/json',
        'x-api-key': config.key
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal
    })
    const text = await response.text()
    let data = null
    try {
      data = text ? JSON.parse(text) : null
    } catch {
      data = null
    }
    if (!response.ok) throw new Error(data?.error || `HTTP ${response.status}`)
    return data ?? { ok: true }
  } catch (error) {
    if (error?.name === 'AbortError') throw new Error('Сервер не отвечает')
    throw error
  } finally {
    clearTimeout(timer)
  }
}

function startRemotePolling() {
  stopRemotePolling()
  if (!readRemoteConfig()) return
  const tick = async () => {
    try {
      const state = await remoteRequest('/api/state', { method: 'GET' })
      emitState({ ...state, remote: true, configured: true })
    } catch (error) {
      emitState({ ...emptyState(String(error?.message || error)), remote: true, configured: true })
    }
  }
  tick()
  remoteTimer = setInterval(tick, 3000)
  if (remoteTimer.unref) remoteTimer.unref()
}

function stopRemotePolling() {
  if (remoteTimer) clearInterval(remoteTimer)
  remoteTimer = null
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

  mainWindow.once('ready-to-show', () => {
    setTimeout(() => {
      if (splashWindow) {
        splashWindow.close()
        splashWindow = null
      }
      if (mainWindow) mainWindow.show()
    }, 600)
  })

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
  createSplash()
  createWindow()
  setTimeout(() => {
    if (readRemoteConfig()) startRemotePolling()
    else if (readToken()) launchBot()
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

ipcMain.handle('remote:config:get', () => {
  const config = readRemoteConfig()
  return config ? { url: config.url, hasKey: true } : null
})

ipcMain.handle('remote:config:save', async (_event, payload) => {
  const url = String(payload?.url || '').trim().replace(/\/+$/, '')
  const key = String(payload?.key || '').trim()
  if (!/^https?:\/\//i.test(url) || key.length < 8) {
    return { ok: false, error: 'Укажите адрес сервера (http/https) и ключ API.' }
  }
  try {
    await stopBot()
  } catch {}
  stopRemotePolling()
  if (!writeRemoteConfig({ url, key })) {
    return { ok: false, error: 'Не удалось сохранить настройки.' }
  }
  emitState({ ...emptyState(), remote: true, configured: true, starting: true })
  startRemotePolling()
  return { ok: true }
})

ipcMain.handle('remote:config:clear', async () => {
  stopRemotePolling()
  clearRemoteConfig()
  emitState(emptyState())
  return true
})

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
  if (readRemoteConfig()) {
    try {
      await remoteRequest('/api/bot/restart')
    } catch (error) {
      send('bot:error', String(error?.message || error))
    }
    return true
  }
  if (!isRunning()) await launchBot()
  return true
})

ipcMain.handle('bot:stop', async () => {
  if (readRemoteConfig()) return true
  try {
    await stopBot()
  } catch {}
  emitState(emptyState())
  return true
})

ipcMain.handle('bot:refresh', async () => {
  if (readRemoteConfig()) {
    try {
      await remoteRequest('/api/bot/refresh')
    } catch (error) {
      send('bot:error', String(error?.message || error))
    }
    return true
  }
  try {
    await refreshMembers()
  } catch (error) {
    send('bot:error', friendly(String(error?.message || error)))
  }
  return true
})

ipcMain.handle('bot:guild:select', async (_event, guildId) => {
  if (readRemoteConfig()) {
    try {
      await remoteRequest('/api/guilds/select', { body: { guildId: String(guildId || '') } })
    } catch (error) {
      send('bot:error', String(error?.message || error))
    }
    return true
  }
  try {
    selectGuild(String(guildId || ''))
    await refreshMembers()
  } catch (error) {
    send('bot:error', friendly(String(error?.message || error)))
  }
  return true
})

ipcMain.handle('bot:role:toggle', async (_event, payload) => {
  if (readRemoteConfig()) {
    try {
      await remoteRequest('/api/roles/toggle', { body: payload })
    } catch (error) {
      send('bot:error', String(error?.message || error))
    }
    return true
  }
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

ipcMain.handle('apps:approve', async (_event, id) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest(`/api/applications/${encodeURIComponent(String(id))}/approve`)
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return reviewApplication(String(id), true, 'Панель FoxBot')
})

ipcMain.handle('apps:reject', async (_event, id) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest(`/api/applications/${encodeURIComponent(String(id))}/reject`)
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return reviewApplication(String(id), false, 'Панель FoxBot')
})

ipcMain.handle('apps:save-config', async (_event, config) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/applications/config', { body: config })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return saveApplicationConfig(config)
})

ipcMain.handle('apps:publish-panel', async () => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/panels/applications/publish')
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return publishApplicationPanel()
})

ipcMain.handle('reports:publish-panel', async () => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/panels/reports/publish')
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return publishReportPanel()
})

ipcMain.handle('reports:send-digest', async () => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/reports/digest')
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return sendReportDigest()
})

ipcMain.handle('ann:send', async (_event, payload) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/announcement/send', { body: payload })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return sendAnnouncement(payload)
})

ipcMain.handle('stats:get', async () => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/stats', { method: 'GET' })
    } catch (error) {
      return { ok: false, error: String(error?.message || error), users: [], activeVoice: 0, updatedAt: Date.now() }
    }
  }
  return getStats()
})

ipcMain.handle('hires:get', async () => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/hires', { method: 'GET' })
    } catch (error) {
      return { ok: false, error: String(error?.message || error), entries: [], stats: [] }
    }
  }
  return getHires()
})

ipcMain.handle('hires:send', async (_event, payload) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/hires/send', { body: payload })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return submitHire(payload)
})

ipcMain.handle('hires:config:get', async () => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/hires/config', { method: 'GET' })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return { ok: true, config: getHireConfig() }
})

ipcMain.handle('hires:config:save', async (_event, payload) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/hires/config', { body: payload })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return saveHireConfig(payload)
})

ipcMain.handle('hires:panel:publish', async () => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/hires/panel/publish')
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return publishHirePanel()
})

ipcMain.handle('departments:config:get', async () => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/departments/config', { method: 'GET' })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return getDepartmentConfig()
})

ipcMain.handle('departments:config:save', async (_event, payload) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/departments/config', { body: payload })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return saveDepartmentConfig(payload)
})

ipcMain.handle('departments:panel:publish', async () => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/departments/panel/publish')
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return publishDepartmentPanel()
})

ipcMain.handle('promotions:get', async () => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/promotions', { method: 'GET' })
    } catch (error) {
      return { ok: false, error: String(error?.message || error), entries: [], summaries: {} }
    }
  }
  return getPromotions()
})

ipcMain.handle('promotions:panel:publish', async () => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/promotions/panel/publish')
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return publishPromotionPanel()
})

ipcMain.handle('promotions:screenshot', async (_event, id) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest(`/api/promotions/${encodeURIComponent(String(id))}/screenshot`, { method: 'GET' })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return getPromotionScreenshot(id)
})

ipcMain.handle('promotions:decide', async (_event, id, decision) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest(`/api/promotions/${encodeURIComponent(String(id))}/decision`, {
        body: { decision: String(decision || '') }
      })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return decidePromotion(id, decision)
})

ipcMain.handle('antileak:get', async () => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/antileak', { method: 'GET' })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return getAntiLeak()
})

ipcMain.handle('antileak:config:save', async (_event, config) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/antileak/config', { body: config || {} })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return saveAntiLeak(config)
})

ipcMain.handle('antileak:clear', async () => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/antileak/clear')
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return clearAntiLeakWarnings()
})

ipcMain.handle('app:open-external', async (_event, url) => {
  if (/^https?:\/\//i.test(String(url || ''))) await shell.openExternal(String(url))
  return true
})

ipcMain.handle('app:restart-bot', async () => {
  if (readRemoteConfig()) {
    try {
      await remoteRequest('/api/bot/restart')
    } catch (error) {
      send('bot:error', String(error?.message || error))
    }
    return true
  }
  try {
    await restartBot()
  } catch (error) {
    emitState(failureState(error))
  }
  return true
})
