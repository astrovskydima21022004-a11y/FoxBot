'use strict'

const http = require('node:http')
const crypto = require('node:crypto')

const MAX_BODY = 30 * 1024 * 1024

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body)
  })
  res.end(body)
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', chunk => {
      size += chunk.length
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('Слишком большой запрос'), { statusCode: 413 }))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (!chunks.length) return resolve({})
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        reject(Object.assign(new Error('Некорректный JSON'), { statusCode: 400 }))
      }
    })
    req.on('error', reject)
  })
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a))
  const right = Buffer.from(String(b))
  if (left.length !== right.length) return false
  return crypto.timingSafeEqual(left, right)
}

function normalizeResult(value) {
  if (value && typeof value === 'object' && 'ok' in value) return value
  return { ok: true }
}

function startApiServer({ bot, apiKey, port, host = '0.0.0.0' }) {
  const key = String(apiKey || '').trim()
  if (!key) console.warn('[FoxBot] PANEL_API_KEY не задан — API будет отвечать 503')

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', 'http://localhost')
    const pathname = url.pathname

    if (req.method === 'GET' && pathname === '/health') {
      return sendJson(res, 200, { ok: true })
    }

    if (!key) {
      return sendJson(res, 503, { ok: false, error: 'PANEL_API_KEY не задан на сервере' })
    }

    if (!safeEqual(req.headers['x-api-key'] || '', key)) {
      return sendJson(res, 401, { ok: false, error: 'Неверный ключ API' })
    }

    try {
      const dmImage = pathname.match(/^\/api\/applications\/dm-image\/([^/]+)$/)
      if (req.method === 'GET' && dmImage) {
        return sendJson(res, 200, bot.getDmImage(decodeURIComponent(dmImage[1])))
      }

      if (req.method === 'GET' && pathname === '/api/state') {        const light = url.searchParams.get('light') === '1'
        return sendJson(res, 200, light ? bot.getLightState() : bot.getState())
      }

      if (req.method === 'GET' && pathname === '/api/logs') {
        return sendJson(res, 200, { ok: true, logs: bot.getLogs() })
      }

      if (req.method === 'GET' && pathname === '/api/stats') {
        return sendJson(res, 200, bot.getStats())
      }

      if (req.method === 'GET' && pathname === '/api/hires') {
        return sendJson(res, 200, bot.getHires())
      }

      if (req.method === 'GET' && pathname === '/api/hires/config') {
        return sendJson(res, 200, { ok: true, config: bot.getHireConfig() })
      }

      if (req.method === 'GET' && pathname === '/api/departments/config') {
        return sendJson(res, 200, bot.getDepartmentConfig())
      }

      if (req.method === 'GET' && pathname === '/api/promotions') {
        return sendJson(res, 200, bot.getPromotions())
      }

      if (req.method === 'GET' && pathname === '/api/antileak') {
        return sendJson(res, 200, bot.getAntiLeak())
      }

      if (req.method === 'GET' && pathname === '/api/activity') {
        return sendJson(res, 200, bot.getActivity())
      }

      const activityImage = pathname.match(/^\/api\/activity\/([^/]+)\/image$/)
      if (req.method === 'GET' && activityImage) {
        return sendJson(res, 200, bot.getActivityImage(decodeURIComponent(activityImage[1])))
      }

      const hireImage = pathname.match(/^\/api\/hires\/([^/]+)\/image$/)
      if (req.method === 'GET' && hireImage) {
        return sendJson(res, 200, bot.getHireImage(decodeURIComponent(hireImage[1])))
      }

      const reportImage = pathname.match(/^\/api\/reports\/([^/]+)\/image$/)
      if (req.method === 'GET' && reportImage) {
        return sendJson(res, 200, await bot.getReportImage(decodeURIComponent(reportImage[1]), String(url.searchParams.get('kind') || 'p')))
      }

      const hireDelete = pathname.match(/^\/api\/hires\/([^/]+)\/delete$/)
      if (req.method === 'POST' && hireDelete) {
        return sendJson(res, 200, normalizeResult(bot.deleteHire(decodeURIComponent(hireDelete[1]))))
      }

      if (req.method === 'GET' && pathname === '/api/premiums') {
        return sendJson(res, 200, bot.getPremiums(Number(url.searchParams.get('week') || 0)))
      }

      if (req.method === 'GET' && pathname === '/api/design') {
        return sendJson(res, 200, bot.getDesign())
      }

      if (req.method === 'GET' && pathname === '/api/support') {
        return sendJson(res, 200, bot.getSupport())
      }

      const supportImage = pathname.match(/^\/api\/support\/([^/]+)\/image$/)
      if (req.method === 'GET' && supportImage) {
        return sendJson(res, 200, bot.getSupportImage(decodeURIComponent(supportImage[1])))
      }

      const body = req.method === 'POST' ? await readBody(req) : {}

      if (req.method === 'POST' && pathname === '/api/design') {
        return sendJson(res, 200, normalizeResult(bot.saveDesign(body)))
      }

      if (req.method === 'POST' && pathname === '/api/support/panel/publish') {
        return sendJson(res, 200, normalizeResult(await bot.publishSupportPanel()))
      }

      const supportStatus = pathname.match(/^\/api\/support\/([^/]+)\/status$/)
      if (req.method === 'POST' && supportStatus) {
        return sendJson(res, 200, normalizeResult(bot.setSupportStatus(decodeURIComponent(supportStatus[1]), body.status)))
      }

      const supportDelete = pathname.match(/^\/api\/support\/([^/]+)\/delete$/)
      if (req.method === 'POST' && supportDelete) {
        return sendJson(res, 200, normalizeResult(bot.deleteSupport(decodeURIComponent(supportDelete[1]))))
      }

      const promoShot = pathname.match(/^\/api\/promotions\/([^/]+)\/screenshot$/)
      if (req.method === 'GET' && promoShot) {
        return sendJson(res, 200, bot.getPromotionScreenshot(decodeURIComponent(promoShot[1])))
      }

      if (req.method === 'POST' && pathname === '/api/bot/restart') {
        await bot.restartBot()
        return sendJson(res, 200, { ok: true })
      }

      if (req.method === 'POST' && pathname === '/api/bot/refresh') {
        await bot.refreshMembers()
        return sendJson(res, 200, { ok: true })
      }

      if (req.method === 'POST' && pathname === '/api/guilds/select') {
        bot.selectGuild(String(body.guildId || ''))
        await bot.refreshMembers()
        return sendJson(res, 200, { ok: true })
      }

      if (req.method === 'POST' && pathname === '/api/roles/toggle') {
        await bot.toggleRole(body)
        return sendJson(res, 200, { ok: true })
      }

      if (req.method === 'POST' && pathname === '/api/applications/config') {
        return sendJson(res, 200, normalizeResult(await bot.saveApplicationConfig(body)))
      }

      if (req.method === 'POST' && pathname === '/api/panels/applications/publish') {
        return sendJson(res, 200, normalizeResult(await bot.publishApplicationPanel()))
      }

      if (req.method === 'POST' && pathname === '/api/panels/reports/publish') {
        return sendJson(res, 200, normalizeResult(await bot.publishReportPanel()))
      }

      if (req.method === 'POST' && pathname === '/api/reports/digest') {
        return sendJson(res, 200, normalizeResult(await bot.sendReportDigest()))
      }

      if (req.method === 'POST' && pathname === '/api/announcement/send') {
        return sendJson(res, 200, normalizeResult(await bot.sendAnnouncement({
          channelId: body.channelId,
          text: body.text,
          imageUrls: body.imageUrls,
          mode: body.mode,
          title: body.title,
          color: body.color,
          roleIds: body.roleIds
        })))
      }

      if (req.method === 'POST' && pathname === '/api/hires/send') {
        return sendJson(res, 200, normalizeResult(await bot.submitHire({
          recruiterId: body.recruiterId,
          recruiterNick: body.recruiterNick,
          hireeNick: body.hireeNick,
          image: body.image,
          extras: body.extras
        })))
      }

      if (req.method === 'POST' && pathname === '/api/hires/config') {
        return sendJson(res, 200, normalizeResult(await bot.saveHireConfig(body)))
      }

      if (req.method === 'POST' && pathname === '/api/hires/panel/publish') {
        return sendJson(res, 200, normalizeResult(await bot.publishHirePanel()))
      }

      if (req.method === 'POST' && pathname === '/api/departments/config') {
        return sendJson(res, 200, normalizeResult(await bot.saveDepartmentConfig(body)))
      }

      if (req.method === 'POST' && pathname === '/api/departments/panel/publish') {
        return sendJson(res, 200, normalizeResult(await bot.publishDepartmentPanel()))
      }

      if (req.method === 'POST' && pathname === '/api/promotions/panel/publish') {
        return sendJson(res, 200, normalizeResult(await bot.publishPromotionPanel()))
      }

      const promoDecision = pathname.match(/^\/api\/promotions\/([^/]+)\/decision$/)
      if (req.method === 'POST' && promoDecision) {
        return sendJson(
          res,
          200,
          normalizeResult(bot.decidePromotion(decodeURIComponent(promoDecision[1]), body.decision))
        )
      }

      if (req.method === 'POST' && pathname === '/api/antileak/config') {
        return sendJson(res, 200, normalizeResult(bot.saveAntiLeak(body)))
      }

      if (req.method === 'POST' && pathname === '/api/antileak/clear') {
        return sendJson(res, 200, normalizeResult(bot.clearAntiLeakWarnings()))
      }

      const reportDelete = pathname.match(/^\/api\/reports\/([^/]+)\/delete$/)
      if (req.method === 'POST' && reportDelete) {
        return sendJson(res, 200, normalizeResult(bot.deleteReport(decodeURIComponent(reportDelete[1]))))
      }

      const reportEvent = pathname.match(/^\/api\/reports\/([^/]+)\/event$/)
      if (req.method === 'POST' && reportEvent) {
        return sendJson(res, 200, normalizeResult(await bot.setReportEvent(decodeURIComponent(reportEvent[1]), body.eventKey)))
      }

      const reportWeek = pathname.match(/^\/api\/reports\/([^/]+)\/week$/)
      if (req.method === 'POST' && reportWeek) {
        return sendJson(res, 200, normalizeResult(bot.setReportWeek(decodeURIComponent(reportWeek[1]), body.weekStart)))
      }

      if (req.method === 'POST' && pathname === '/api/reports/week') {
        return sendJson(res, 200, normalizeResult(bot.setReportsWeek(body.ids, body.weekStart)))
      }

      if (req.method === 'POST' && pathname === '/api/mystats/panel/publish') {
        return sendJson(res, 200, normalizeResult(await bot.publishMyStatsPanel()))
      }

      if (req.method === 'POST' && pathname === '/api/activity/panel/publish') {
        return sendJson(res, 200, normalizeResult(await bot.publishActivityPanel()))
      }

      if (req.method === 'POST' && pathname === '/api/premiums/config') {
        return sendJson(res, 200, normalizeResult(bot.savePremiumConfig(body)))
      }

      if (req.method === 'POST' && pathname === '/api/premiums/adjust') {
        return sendJson(res, 200, normalizeResult(bot.setPremiumAdjustment(body)))
      }

      if (req.method === 'POST' && pathname === '/api/premiums/panel/publish') {
        return sendJson(res, 200, normalizeResult(await bot.publishPremiumPanel()))
      }

      if (req.method === 'POST' && pathname === '/api/premiums/pay') {
        return sendJson(res, 200, normalizeResult(await bot.payPremium(body.userId, Number(body.weekOffset) || 0)))
      }

      const activityDelete = pathname.match(/^\/api\/activity\/([^/]+)\/delete$/)
      if (req.method === 'POST' && activityDelete) {
        return sendJson(res, 200, normalizeResult(bot.deleteActivity(decodeURIComponent(activityDelete[1]))))
      }

      const appMatch = pathname.match(/^\/api\/applications\/([^/]+)\/(approve|reject)$/)
      if (req.method === 'POST' && appMatch) {
        const id = decodeURIComponent(appMatch[1])
        const approve = appMatch[2] === 'approve'
        return sendJson(res, 200, normalizeResult(await bot.reviewApplication(id, approve, 'Панель FoxBot')))
      }

      return sendJson(res, 404, { ok: false, error: 'Не найдено' })
    } catch (error) {
      const status = Number(error?.statusCode) || 500
      const message = status >= 500 ? 'Внутренняя ошибка сервера' : String(error?.message || error)
      if (status >= 500) console.error('[FoxBot] API error:', error)
      return sendJson(res, status, { ok: false, error: message })
    }
  })

  server.listen(port, host, () => {
    console.log(`[FoxBot] API слушает http://${host}:${port}`)
  })

  return server
}

module.exports = { startApiServer }
