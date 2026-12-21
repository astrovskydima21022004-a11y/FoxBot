const { app, BrowserWindow, dialog, ipcMain, safeStorage, shell } = require('electron')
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
  getDmImage,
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
  deleteReport,
  publishMyStatsPanel,
  publishActivityPanel,
  getActivity,
  deleteActivity,
  getActivityImage,
  getHireImage,
  getReportImage,
  setReportEvent,
  setReportWeek,
  setReportsWeek,
  deleteHire,
  publishPremiumPanel,
  getPremiums,
  savePremiumConfig,
  setPremiumAdjustment,
  payPremium,
  getDesign,
  saveDesign,
  getSupport,
  getSupportImage,
  setSupportStatus,
  deleteSupport,
  publishSupportPanel,
  getStats,
  isRunning
} = require('./bot.cjs')

const DEV_URL = process.env.FOXBOT_DEV_URL || ''
const isDev = Boolean(DEV_URL)

process.on('unhandledRejection', reason => {
  console.error('[FoxBot] Необработанная ошибка:', reason)
})
process.on('uncaughtException', error => {
  console.error('[FoxBot] Критическая ошибка:', error)
})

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
    if (!response.ok) {
      if (response.status === 429) throw new Error('Слишком частые запросы к серверу — подождите минуту или нажмите «Переподключиться»')
      throw new Error(data?.error || `HTTP ${response.status}`)
    }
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
  let busy = false
  let fullLoaded = false
  let backoffUntil = 0
  const tick = async () => {
    if (busy) return
    if (Date.now() < backoffUntil) return
    if (mainWindow && !mainWindow.isDestroyed() && (mainWindow.isMinimized() || !mainWindow.isVisible())) return
    busy = true
    try {
      const light = fullLoaded
      const state = await remoteRequest(light ? '/api/state?light=1' : '/api/state', { method: 'GET' })
      if (light) {
        const previous = lastState || {}
        emitState({
          ...previous,
          ...state,
          guild: state.guild ? { ...(previous.guild || {}), ...state.guild } : state.guild,
          remote: true,
          configured: true
        })
      } else {
        emitState({ ...state, remote: true, configured: true })
        fullLoaded = true
      }
    } catch (error) {
      const message = String(error?.message || error)
      if (/\b429\b|Слишком частые запросы/.test(message)) {
        backoffUntil = Date.now() + 60_000
        if (lastState?.ready) return
      }
      emitState({ ...emptyState(message), remote: true, configured: true })
    } finally {
      busy = false
    }
  }
  tick()
  remoteTimer = setInterval(tick, 15000)
  if (remoteTimer.unref) remoteTimer.unref()
  if (mainWindow && !mainWindow.isDestroyed()) {
    const wake = () => {
      backoffUntil = 0
      tick()
    }
    mainWindow.on('restore', wake)
    mainWindow.on('show', wake)
    mainWindow.on('focus', wake)
  }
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

ipcMain.handle('bot:status', async () => {
  if (readRemoteConfig()) {
    try {
      const fresh = await remoteRequest('/api/state', { method: 'GET' })
      if (fresh && typeof fresh === 'object') {
        emitState({ ...fresh, remote: true, configured: true })
        return lastState
      }
    } catch {}
  }
  return lastState || emptyState()
})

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

ipcMain.handle('reports:delete', async (_event, id) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest(`/api/reports/${encodeURIComponent(String(id))}/delete`)
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return deleteReport(id)
})

const REPORT_SETTINGS_FILE = () => path.join(app.getPath('userData'), 'report-settings.json')

function readReportSettings() {
  try {
    return JSON.parse(fs.readFileSync(REPORT_SETTINGS_FILE(), 'utf8'))
  } catch {
    return {}
  }
}

function saveReportSettings(patch) {
  const next = { ...readReportSettings(), ...(patch || {}) }
  try {
    fs.writeFileSync(REPORT_SETTINGS_FILE(), JSON.stringify(next), 'utf8')
  } catch {}
  return next
}

function safeFileName(value, fallback = 'файл') {
  const text = String(value || '')
    .replace(/[\\/:*?"<>|\r\n]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
  return text || fallback
}

function extensionFromUrl(url) {
  try {
    const pathname = new URL(url).pathname
    const match = /\.([a-zA-Z0-9]{2,5})$/.exec(pathname)
    if (match) return `.${match[1].toLowerCase()}`
  } catch {}
  return '.jpg'
}

async function downloadTo(folder, item, index, seen) {
  const url = String(item?.url || '')
  if (item?.reportId) {
    const key = `report:${item.reportId}:${item.kind}`
    if (seen.has(key)) return false
    seen.add(key)
    let dataUrl = ''
    if (readRemoteConfig()) {
      try {
        const remote = await remoteRequest(`/api/reports/${encodeURIComponent(item.reportId)}/image?kind=${item.kind || 'p'}`, { method: 'GET' })
        if (remote?.ok && remote.dataUrl) dataUrl = remote.dataUrl
      } catch {}
    } else {
      const local = await getReportImage(item.reportId, item.kind || 'p')
      if (local?.ok && local.dataUrl) dataUrl = local.dataUrl
    }
    const base64 = String(dataUrl).split(',')[1] || ''
    if (base64) {
      const buffer = Buffer.from(base64, 'base64')
      if (buffer.length) {
        const name = `${String(index).padStart(2, '0')} ${safeFileName(item?.name || 'скриншот', 'скриншот')}.png`
        fs.writeFileSync(path.join(folder, name), buffer)
        return true
      }
    }
  }
  if (item?.hireId) {
    const key = `hire:${item.hireId}`
    if (seen.has(key)) return false
    seen.add(key)
    let dataUrl = ''
    if (readRemoteConfig()) {
      try {
        const remote = await remoteRequest(`/api/hires/${encodeURIComponent(item.hireId)}/image`, { method: 'GET' })
        if (remote?.ok && remote.dataUrl) dataUrl = remote.dataUrl
      } catch {}
    } else {
      const local = getHireImage(item.hireId)
      if (local?.ok && local.dataUrl) dataUrl = local.dataUrl
    }
    const base64 = String(dataUrl).split(',')[1] || ''
    if (base64) {
      const buffer = Buffer.from(base64, 'base64')
      if (buffer.length) {
        const name = `${String(index).padStart(2, '0')} ${safeFileName(item?.name || 'принятие', 'принятие')}.png`
        fs.writeFileSync(path.join(folder, name), buffer)
        return true
      }
    }
  }
  if (!/^https?:\/\//i.test(url)) return false
  if (seen.has(url)) return false
  seen.add(url)
  const response = await fetch(url, {
    redirect: 'follow',
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8'
    }
  }).catch(() => null)
  if (!response || !response.ok) return false
  const buffer = Buffer.from(await response.arrayBuffer())
  if (!buffer.length) return false
  const name = `${String(index).padStart(2, '0')} ${safeFileName(item?.name || 'скриншот', 'скриншот')}${extensionFromUrl(url)}`
  fs.writeFileSync(path.join(folder, name), buffer)
  return true
}

ipcMain.handle('reports:root:get', async () => {
  const settings = readReportSettings()
  return { ok: true, root: String(settings.root || '') }
})

ipcMain.handle('reports:root:pick', async () => {
  const window = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0] || null
  const result = await dialog.showOpenDialog(window, {
    title: 'Папка для отчётов',
    properties: ['openDirectory', 'createDirectory']
  })
  if (result.canceled || !result.filePaths?.length) return { ok: false, error: 'Отменено' }
  const root = result.filePaths[0]
  saveReportSettings({ root })
  return { ok: true, root }
})

ipcMain.handle('reports:generate', async (_event, payload) => {
  try {
    const root = String(payload?.root || '').trim()
    if (!root) return { ok: false, error: 'Не выбрана папка для отчётов.' }
    const target = path.join(root, safeFileName(payload?.weekLabel || 'Отчет'))
    fs.mkdirSync(target, { recursive: true })
    let saved = 0
    let skipped = 0

    const groups = Array.isArray(payload?.groups) ? payload.groups : []
    for (const group of groups) {
      const items = Array.isArray(group?.items) ? group.items : []
      if (!items.length) continue
      const folder = path.join(target, safeFileName(group?.folder || group?.label || 'Событие'))
      fs.mkdirSync(folder, { recursive: true })
      if (group?.victory) {
        try {
          for (const name of fs.readdirSync(folder)) {
            if (!/-успех\.[a-z0-9]+$/i.test(name)) continue
            try {
              fs.unlinkSync(path.join(folder, name))
            } catch {}
          }
        } catch {}
      }
      const seen = new Set()
      let index = 0
      for (const item of items) {
        index += 1
        if (await downloadTo(folder, item, index, seen)) saved += 1
        else skipped += 1
      }
    }

    const hiresItems = Array.isArray(payload?.hiresItems) ? payload.hiresItems : []
    if (payload?.hiresFolder && hiresItems.length) {
      const folder = path.join(target, safeFileName(payload.hiresFolder))
      fs.mkdirSync(folder, { recursive: true })
      const seen = new Set()
      let index = 0
      for (const item of hiresItems) {
        index += 1
        if (await downloadTo(folder, item, index, seen)) saved += 1
        else skipped += 1
      }
    }

    return { ok: true, path: target, saved, skipped }
  } catch (error) {
    return { ok: false, error: String(error?.message || error) }
  }
})

ipcMain.handle('reports:open-path', async (_event, targetPath) => {
  const target = String(targetPath || '')
  if (!target) return { ok: false, error: 'Путь не указан' }
  const error = await shell.openPath(target)
  return error ? { ok: false, error } : { ok: true }
})

ipcMain.handle('mystats:panel:publish', async () => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/mystats/panel/publish')
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return publishMyStatsPanel()
})

ipcMain.handle('activity:get', async () => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/activity', { method: 'GET' })
    } catch (error) {
      return { ok: false, error: String(error?.message || error), records: [] }
    }
  }
  return getActivity()
})

ipcMain.handle('activity:image', async (_event, id) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest(`/api/activity/${encodeURIComponent(String(id))}/image`, { method: 'GET' })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return getActivityImage(id)
})

ipcMain.handle('reports:set-event', async (_event, id, eventKey) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest(`/api/reports/${encodeURIComponent(String(id))}/event`, { body: { eventKey } })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return setReportEvent(id, eventKey)
})

ipcMain.handle('hires:delete', async (_event, id) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest(`/api/hires/${encodeURIComponent(String(id))}/delete`)
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return deleteHire(id)
})

ipcMain.handle('hires:image', async (_event, id) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest(`/api/hires/${encodeURIComponent(String(id))}/image`, { method: 'GET' })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return getHireImage(id)
})

ipcMain.handle('reports:set-week', async (_event, id, weekStart) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest(`/api/reports/${encodeURIComponent(String(id))}/week`, {
        body: { weekStart: String(weekStart || '') }
      })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return setReportWeek(id, weekStart)
})

ipcMain.handle('reports:set-week-batch', async (_event, ids, weekStart) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/reports/week', {
        body: { ids: Array.isArray(ids) ? ids : [], weekStart: String(weekStart || '') }
      })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return setReportsWeek(ids, weekStart)
})

ipcMain.handle('applications:dm-image', async (_event, file) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest(`/api/applications/dm-image/${encodeURIComponent(String(file))}`, { method: 'GET' })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return getDmImage(file)
})

ipcMain.handle('support:get', async () => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/support', { method: 'GET' })
    } catch (error) {
      return { ok: false, error: String(error?.message || error), records: [] }
    }
  }
  return getSupport()
})

ipcMain.handle('support:image', async (_event, id) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest(`/api/support/${encodeURIComponent(String(id))}/image`, { method: 'GET' })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return getSupportImage(id)
})

ipcMain.handle('support:status', async (_event, id, status) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest(`/api/support/${encodeURIComponent(String(id))}/status`, {
        body: { status: String(status || 'new') }
      })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return setSupportStatus(id, status)
})

ipcMain.handle('support:delete', async (_event, id) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest(`/api/support/${encodeURIComponent(String(id))}/delete`)
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return deleteSupport(id)
})

ipcMain.handle('support:panel:publish', async () => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/support/panel/publish')
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return publishSupportPanel()
})

ipcMain.handle('design:get', async () => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/design', { method: 'GET' })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return getDesign()
})

ipcMain.handle('design:save', async (_event, config) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/design', { body: config || {} })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return saveDesign(config)
})

ipcMain.handle('activity:delete', async (_event, id) => {  if (readRemoteConfig()) {
    try {
      return await remoteRequest(`/api/activity/${encodeURIComponent(String(id))}/delete`)
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return deleteActivity(id)
})

ipcMain.handle('activity:panel:publish', async () => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/activity/panel/publish')
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return publishActivityPanel()
})

ipcMain.handle('premiums:get', async (_event, week = 0) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest(`/api/premiums?week=${Number(week) || 0}`, { method: 'GET' })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return getPremiums(Number(week) || 0)
})

ipcMain.handle('premiums:config:save', async (_event, config) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/premiums/config', { body: config || {} })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return savePremiumConfig(config)
})

ipcMain.handle('premiums:adjust', async (_event, payload) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/premiums/adjust', { body: payload || {} })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return setPremiumAdjustment(payload || {})
})

ipcMain.handle('premiums:panel:publish', async () => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/premiums/panel/publish')
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return publishPremiumPanel()
})

ipcMain.handle('premiums:pay', async (_event, payload) => {
  if (readRemoteConfig()) {
    try {
      return await remoteRequest('/api/premiums/pay', { body: payload || {} })
    } catch (error) {
      return { ok: false, error: String(error?.message || error) }
    }
  }
  return payPremium(payload?.userId, Number(payload?.weekOffset) || 0)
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
