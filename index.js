'use strict'

if (process.versions.electron) {
  require('./electron/main.cjs')
} else {
  runHeadless()
}

function runHeadless() {
  const fs = require('node:fs')
  const path = require('node:path')

  function loadEnvFile(file) {
    try {
      if (!fs.existsSync(file)) return
      const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/)
      for (const rawLine of lines) {
        const line = rawLine.trim()
        if (!line || line.startsWith('#')) continue
        const eq = line.indexOf('=')
        if (eq <= 0) continue
        const key = line.slice(0, eq).trim()
        let value = line.slice(eq + 1).trim()
        if (
          (value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))
        ) {
          value = value.slice(1, -1)
        }
        if (!(key in process.env)) process.env[key] = value
      }
    } catch (error) {
      console.warn('[FoxBot] Не удалось прочитать .env:', error.message)
    }
  }

  loadEnvFile(path.join(__dirname, '.env'))

  const { setDataDir } = require('./bot/data-dir.cjs')
  const bot = require('./bot/bot.cjs')
  const { startApiServer } = require('./bot/api.cjs')

  const apiPort = Number(process.env.PORT || process.env.API_PORT || 3000)
  const apiServer = startApiServer({ bot, apiKey: process.env.PANEL_API_KEY, port: apiPort })

  const token = String(
    process.env.DISCORD_TOKEN ||
      process.env.DISCORD_BOT_TOKEN ||
      process.env.BOT_TOKEN ||
      ''
  ).trim()

  if (!token) {
    console.error(
      '[FoxBot] Не задан токен. Укажите DISCORD_BOT_TOKEN (Bothost) или DISCORD_TOKEN ' +
        'в переменных окружения хостинга либо в файле .env рядом с index.js.'
    )
    return
  }

  const dataDir = process.env.DATA_DIR || path.join(__dirname, 'data')
  setDataDir(dataDir)
  console.log(`[FoxBot] Каталог данных: ${path.resolve(dataDir)}`)

  let lastError = ''
  let lastStarting = false
  let lastReady = false

  function onState(state) {
    if (state.error && state.error !== lastError) {
      lastError = state.error
      console.error('[FoxBot] Ошибка:', state.error)
    }
    if (!state.error) lastError = ''

    if (state.starting && !lastStarting) {
      console.log('[FoxBot] Подключение к Discord…')
    }
    lastStarting = Boolean(state.starting)

    if (state.ready && !lastReady) {
      const name = state.bot ? `${state.bot.name} (${state.bot.id})` : 'бот'
      console.log(`[FoxBot] Запущен: ${name}. Серверов: ${state.guilds.length}`)
    }
    lastReady = Boolean(state.ready)
  }

  let stopping = false

  async function shutdown(signal) {
    if (stopping) return
    stopping = true
    console.log(`[FoxBot] Получен ${signal}, останавливаюсь…`)
    try {
      await bot.stopBot()
    } catch (error) {
      console.error('[FoxBot] Ошибка при остановке:', error)
    }
    try {
      apiServer.close()
    } catch {}
    process.exit(0)
  }

  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))

  process.on('unhandledRejection', reason => {
    console.error('[FoxBot] Необработанная ошибка:', reason)
  })

  process.on('uncaughtException', error => {
    console.error('[FoxBot] Критическая ошибка:', error)
  })

  setInterval(() => {
    const used = Math.round(process.memoryUsage().rss / 1024 / 1024)
    console.log(`[FoxBot] Память процесса: ${used} МБ`)
  }, 15 * 60 * 1000).unref()

  bot
    .startBot(token, onState)
    .then(async () => {
      await bot.waitReady(15000)
      console.log('[FoxBot] Готов принимать команды и взаимодействия.')
    })
    .catch(error => {
      const message = String(error?.message || error || 'Не удалось запустить бота')
      console.error('[FoxBot] Запуск не удался:', message)
    })
}