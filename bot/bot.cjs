const {
  Client,
  GatewayIntentBits,
  Events,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  StringSelectMenuBuilder,
  LabelBuilder,
  FileUploadBuilder,
  AttachmentBuilder,
  PermissionFlagsBits,
  AuditLogEvent,
  ChannelType
} = require('discord.js')
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const { getDataDir } = require('./data-dir.cjs')
const { log, getLogs, clearLogs } = require('./logger.cjs')
const stats = require('./stats.cjs')
const hires = require('./hires.cjs')
const departments = require('./departments.cjs')
const promotions = require('./promotions.cjs')
const antileak = require('./antileak.cjs')
const mystats = require('./mystats.cjs')
const activity = require('./activity.cjs')
const premiums = require('./premiums.cjs')
const design = require('./design.cjs')

let client = null
let emit = () => {}
let selectedGuildId = ''
let errorText = ''
let starting = false
const channelSnapshots = new Map()

const APPLICATION_STORE_FILE = () => path.join(getDataDir(), 'applications.json')
const DEFAULT_GUILD_ID = '1326558079747227738'
const DEFAULT_APPLICATION_QUESTIONS = [
  { id: 'name', label: 'Р’Р°С€Рµ Р¤РРћ (IC)', style: 'short', max: 100 },
  { id: 'age', label: 'Р’Р°С€ РІРѕР·СЂР°СЃС‚ (OOC)', style: 'short', max: 3 },
  { id: 'experience', label: 'Р Р°СЃСЃРєР°Р¶РёС‚Рµ Рѕ РІР°С€РµРј РѕРїС‹С‚Рµ РёРіСЂС‹ РЅР° RMRP', style: 'paragraph', max: 500 },
  { id: 'passport', label: 'РЎРµСЂРёСЏ Рё РЅРѕРјРµСЂ РїР°СЃРїРѕСЂС‚Р° (IC)', style: 'short', max: 100 },
  { id: 'family', label: 'Р‘С‹Р»Рё-Р»Рё СЂР°РЅРµРµ РІ РґСЂСѓРіРѕР№ СЃРµРјСЊРµ?', style: 'short', max: 200 }
]

function defaultQuestions() {
  return DEFAULT_APPLICATION_QUESTIONS.map(question => ({ ...question }))
}

function normalizeQuestions(input) {
  const list = Array.isArray(input) ? input : []
  const result = []
  const seen = new Set()
  for (const raw of list.slice(0, 10)) {
    const label = String(raw?.label || '').trim().slice(0, 45)
    if (!label) continue
    const style = raw?.style === 'paragraph' ? 'paragraph' : 'short'
    let id = String(raw?.id || crypto.randomUUID())
    if (seen.has(id)) id = crypto.randomUUID()
    seen.add(id)
    result.push({
      id,
      label,
      style,
      max: style === 'paragraph' ? 500 : 100
    })
  }
  return result
}

const DEFAULT_APPROVE_DM = {
  enabled: true,
  mode: 'text',
  title: 'Р—Р°СЏРІРєР° РѕРґРѕР±СЂРµРЅР°',
  color: '#35c26b',
  text: 'Р—РґСЂР°РІСЃС‚РІСѓР№С‚Рµ, {С„РёРѕ}!\n\nР’Р°С€Р° Р°РЅРєРµС‚Р° РЅР° СЃРµСЂРІРµСЂРµ В«{СЃРµСЂРІРµСЂ}В» РѕРґРѕР±СЂРµРЅР°. Р”РѕР±СЂРѕ РїРѕР¶Р°Р»РѕРІР°С‚СЊ!'
}

const PANEL_STYLES = {
  primary: ButtonStyle.Primary,
  secondary: ButtonStyle.Secondary,
  success: ButtonStyle.Success,
  danger: ButtonStyle.Danger
}

function applyPanelDesign(panelId, payload) {
  const config = design.getPanel(panelId)
  if (config.color) {
    for (const embed of payload.embeds || []) {
      try {
        embed.setColor(normalizeHexColor(config.color, 0xff3052))
      } catch {}
    }
  }
  const style = PANEL_STYLES[config.style]
  if (style) {
    for (const row of payload.components || []) {
      for (const component of row?.components || []) {
        if (component?.setStyle) component.setStyle(style)
      }
    }
  }
  return payload
}

function normalizeHexColor(value, fallback = 0x35c26b) {
  const match = /^#?([0-9a-f]{6})$/i.exec(String(value || ''))
  return match ? parseInt(match[1], 16) : fallback
}

function normalizeDmImages(input) {
  return (Array.isArray(input) ? input : [])
    .filter(item => item && typeof item.data === 'string' && item.data)
    .slice(0, 4)
    .map((item, index) => {
      const fallback = `image-${index + 1}.png`
      const name = String(item.name || fallback).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80)
      return {
        name: name || fallback,
        data: item.data.slice(0, 3_000_000)
      }
    })
}

function normalizeApproveDm(input) {
  const raw = input && typeof input === 'object' ? input : {}
  const color = String(raw.color || DEFAULT_APPROVE_DM.color).trim()
  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : DEFAULT_APPROVE_DM.enabled,
    mode: raw.mode === 'embed' ? 'embed' : 'text',
    title: String(raw.title ?? DEFAULT_APPROVE_DM.title).slice(0, 256),
    color: /^#?[0-9a-f]{6}$/i.test(color)
      ? (color.startsWith('#') ? color : `#${color}`).toLowerCase()
      : DEFAULT_APPROVE_DM.color,
    text: String(raw.text ?? DEFAULT_APPROVE_DM.text).slice(0, 4000),
    text2: String(raw.text2 ?? '').slice(0, 4000),
    images: normalizeDmImages(raw.images),
    images2: normalizeDmImages(raw.images2)
  }
}

const DEFAULT_APPLICATION_CONFIG = {
  applyChannelId: '1568994119899152485',
  reviewChannelId: '1568993198603243761',
  approveRoleIds: ['1340008633487851726', '1564712906061254790']
}

let storeCache = null
const applicationSessions = new Map()

const REPORT_CHANNEL_ID = '1569242704418709587'
const REPORT_ARCHIVE_CHANNEL_ID = '1580489296018800640'
const REPORT_STORE_FILE = () => path.join(getDataDir(), 'reports.json')
const REPORT_TIME_ZONE = 'Europe/Moscow'
const DIGEST_CHECK_MS = 30_000
let reportStoreCache = null
let digestTimer = null
let digestKickoff = null
let digestSending = false
let hireDigestSending = false

const REPORT_EVENTS = [
  {
    key: 'family_event',
    group: 'family',
    name: 'РџСЂРѕРІРµСЃС‚Рё РєСЂСѓРїРЅРѕРµ СЃРµРјРµР№РЅРѕРµ РјРµСЂРѕРїСЂРёСЏС‚РёРµ (Р“РњРџ, РџРѕС…РёС‰РµРЅРёРµ) РЅРµ РјРµРЅРµРµ 3-С… СЃРєСЂРёРЅС€РѕС‚РѕРІ, РЅР° РєРѕС‚РѕСЂС‹С… С‡РµС‚РєРѕ РІРёРґРЅРѕ РњРџ',
    label: 'РљСЂСѓРїРЅРѕРµ СЃРµРјРµР№РЅРѕРµ РјРµСЂРѕРїСЂРёСЏС‚РёРµ (Р“РњРџ / РџРѕС…РёС‰РµРЅРёРµ)'
  },
  { key: 'bizwar_win', group: 'family', name: 'РџРѕР±РµРґР° РІ Р±РёР·РІР°СЂРµ', label: 'РџРѕР±РµРґР° РІ Р±РёР·РІР°СЂРµ' },
  { key: 'dangerous_season_win', group: 'family', name: 'РџРѕР±РµРґР° РІ СЃРµР·РѕРЅРµ В«РћСЃРѕР±Рѕ РѕРїР°СЃРЅС‹РµВ»', label: 'РџРѕР±РµРґР° РІ СЃРµР·РѕРЅРµ В«РћСЃРѕР±Рѕ РѕРїР°СЃРЅС‹РµВ»' },
  {
    key: 'recruit_15',
    group: 'family',
    name: 'РџСЂРёРЅСЏС‚СЊ 15 РЅРѕРІС‹С… Р°РєС‚РёРІРЅС‹С… СѓС‡Р°СЃС‚РЅРёРєРѕРІ (СЃРєСЂРёРЅС€РѕС‚ РїСЂРёРЅСЏС‚РёСЏ РІ С‡Р°С‚Рµ)',
    label: 'РџСЂРёРЅСЏС‚СЊ 15 РЅРѕРІС‹С… Р°РєС‚РёРІРЅС‹С… СѓС‡Р°СЃС‚РЅРёРєРѕРІ'
  },
  { key: 'raid_success', group: 'family', name: 'РЈСЃРїРµС€РЅС‹Р№ РЅР°Р»С‘С‚', label: 'РЈСЃРїРµС€РЅС‹Р№ РЅР°Р»С‘С‚' },
  { key: 'raid_participation', group: 'family', name: 'РЈС‡Р°СЃС‚РёРµ РІ РЅР°Р»С‘С‚Рµ', label: 'РЈС‡Р°СЃС‚РёРµ РІ РЅР°Р»С‘С‚Рµ' },
  {
    key: 'online_20',
    group: 'family',
    name: 'РќР°С…РѕР¶РґРµРЅРёРµ 20+ РѕРЅР»Р°Р№РЅР° РІ СЃРµРјСЊРµ вЂ“ СЃРєСЂРёРЅРёРј РµР¶РµРґРЅРµРІРЅРѕ РµСЃР»Рё РµСЃС‚СЊ 20+ РѕРЅР»Р°Р№РЅР°',
    label: '20+ РѕРЅР»Р°Р№РЅР° РІ СЃРµРјСЊРµ'
  },
  { key: 'supply_participation', group: 'family', name: 'РЈС‡Р°СЃС‚РёРµ РІ РїРѕСЃС‚Р°РІРєРµ/РѕРіСЂР°Р±Р»РµРЅРёРё', label: 'РЈС‡Р°СЃС‚РёРµ РІ РїРѕСЃС‚Р°РІРєРµ/РѕРіСЂР°Р±Р»РµРЅРёРё' },
  {
    key: 'supply_success',
    group: 'family',
    name: 'РЈСЃРїРµС€РЅРѕРµ Р·Р°РІРµСЂС€РµРЅРёРµ РѕРіСЂР°Р±Р»РµРЅРёСЏ/РѕС‚Р±РёС‚РёСЏ РїРѕСЃС‚Р°РІРєРё (СЃРєСЂРёРЅ РјР°С‚РѕРІРѕР·РєРё РЅР° С‚РёС‚СѓР»СЊРЅРѕР№ С‚РµСЂСЂРёС‚РѕСЂРёРё(1 РІС‹РіСЂСѓР·РєР°))',
    label: 'РћРіСЂР°Р±Р»РµРЅРёРµ/РѕС‚Р±РёС‚РёРµ РїРѕСЃС‚Р°РІРєРё вЂ” СѓСЃРїРµС…'
  },
  { key: 'airdrop_war_participation', group: 'events', name: 'РЈС‡Р°СЃС‚РёРµ РІ РІРѕР№РЅРµ Р·Р° AIRDROP', label: 'РЈС‡Р°СЃС‚РёРµ РІ РІРѕР№РЅРµ Р·Р° AIRDROP' },
  {
    key: 'airdrop_war_success',
    group: 'events',
    name: 'РЈСЃРїРµС€РЅРѕРµ Р·Р°РІРµСЂС€РµРЅРёРµ РІРѕР№РЅС‹ Р·Р° AirDrop',
    label: 'РЈСЃРїРµС€РЅРѕРµ Р·Р°РІРµСЂС€РµРЅРёРµ РІРѕР№РЅС‹ Р·Р° AirDrop'
  },
  { key: 'kraz_war_participation', group: 'events', name: 'РЈС‡Р°СЃС‚РёРµ РІ РІРѕР№РЅРµ Р·Р° РљР РђР—', label: 'РЈС‡Р°СЃС‚РёРµ РІ РІРѕР№РЅРµ Р·Р° РљР РђР—' },
  { key: 'kraz_war_success', group: 'events', name: 'РЈСЃРїРµС€РЅРѕ РїСЂРёРІРµР·Р»Рё РљР РђР—', label: 'РЈСЃРїРµС€РЅРѕ РїСЂРёРІРµР·Р»Рё РљР РђР—' },
  { key: 'fsin_capture_participation', group: 'events', name: 'РЈС‡Р°СЃС‚РёРµ РІ Р·Р°С…РІР°С‚Рµ Р¤РЎРРќР°', label: 'РЈС‡Р°СЃС‚РёРµ РІ Р·Р°С…РІР°С‚Рµ Р¤РЎРРќР°' },
  { key: 'robbery_win', group: 'events', name: 'РџРѕР±РµРґР° РІ Р“СЂР°Р±РµР¶Р°С…', label: 'РџРѕР±РµРґР° РІ Р“СЂР°Р±РµР¶Р°С…' },
  { key: 'robbery_participation', group: 'events', name: 'РЈС‡Р°СЃС‚РёРµ РІ Р“СЂР°Р±РµР¶Р°С…', label: 'РЈС‡Р°СЃС‚РёРµ РІ Р“СЂР°Р±РµР¶Р°С…' },
  { key: 'enterprise_win', group: 'events', name: 'РџРѕР±РµРґР° РІ РїСЂРµРґРїСЂРёСЏС‚РёСЏС…', label: 'РџРѕР±РµРґР° РІ РїСЂРµРґРїСЂРёСЏС‚РёСЏС…' },
  { key: 'enterprise_participation', group: 'events', name: 'РЈС‡Р°СЃС‚РёРµ РІ РїСЂРµРґРїСЂРёСЏС‚РёСЏС…', label: 'РЈС‡Р°СЃС‚РёРµ РІ РїСЂРµРґРїСЂРёСЏС‚РёСЏС…' },
  { key: 'razboy_win', group: 'events', name: 'РџРѕР±РµРґР° РІ Р Р°Р·Р±РѕСЏС…', label: 'РџРѕР±РµРґР° РІ Р Р°Р·Р±РѕСЏС…' },
  { key: 'razboy_participation', group: 'events', name: 'РЈС‡Р°СЃС‚РёРµ РІ Р Р°Р·Р±РѕСЏС…', label: 'РЈС‡Р°СЃС‚РёРµ РІ Р Р°Р·Р±РѕСЏС…' },
  { key: 'capture_success', group: 'events', name: 'РџРѕР±РµРґР° РІ С‚РѕС‡РєР°С…', label: 'РџРѕР±РµРґР° РІ С‚РѕС‡РєР°С…' },
  { key: 'capture_participation', group: 'events', name: 'РЈС‡Р°СЃС‚РёРµ РІ С‚РѕС‡РєР°С…', label: 'РЈС‡Р°СЃС‚РёРµ РІ С‚РѕС‡РєР°С…' },
  { key: 'city_win', group: 'events', name: 'РџРѕР±РµРґР° РІ Р“РѕСЂРѕРґР°С…', label: 'РџРѕР±РµРґР° РІ Р“РѕСЂРѕРґР°С…' },
  { key: 'city_participation', group: 'events', name: 'РЈС‡Р°СЃС‚РёРµ РІ Р“РѕСЂРѕРґР°С…', label: 'РЈС‡Р°СЃС‚РёРµ РІ Р“РѕСЂРѕРґР°С…' }
]

const REPORT_POINTS = {
  family_event: 10,
  bizwar_win: 10,
  dangerous_season_win: 200,
  recruit_15: 10,
  raid_success: 5,
  raid_participation: 2,
  online_20: 10,
  supply_participation: 2,
  supply_success: 6,
  airdrop_war_participation: 3,
  airdrop_war_success: 6,
  kraz_war_participation: 3,
  kraz_war_success: 6,
  fsin_capture_participation: 50,
  robbery_participation: 2,
  robbery_win: 6,
  enterprise_participation: 2,
  enterprise_win: 6,
  razboy_participation: 2,
  razboy_win: 6,
  capture_success: 6,
  capture_participation: 2,
  city_win: 6,
  city_participation: 2
}

const SUCCESS_TO_PARTICIPATION = {
  capture_success: 'capture_participation',
  raid_success: 'raid_participation',
  supply_success: 'supply_participation',
  airdrop_war_success: 'airdrop_war_participation',
  kraz_war_success: 'kraz_war_participation',
  robbery_win: 'robbery_participation',
  enterprise_win: 'enterprise_participation',
  razboy_win: 'razboy_participation',
  city_win: 'city_participation'
}

const REPORT_EVENT_ALIASES = {
  atm_participation: 'robbery_participation',
  atm_success: 'robbery_win'
}

function canonicalReportKey(key) {
  const value = String(key || '')
  return REPORT_EVENT_ALIASES[value] || value
}

function reportLabel(report) {
  const key = canonicalReportKey(report?.eventKey)
  return REPORT_EVENTS.find(event => event.key === key)?.label || report?.eventName || key || 'РЎРѕР±С‹С‚РёРµ'
}

function reportPointsValue(report) {
  const key = canonicalReportKey(report?.eventKey)
  const base = Number(REPORT_POINTS[key] || 0)
  const pair = SUCCESS_TO_PARTICIPATION[key]
  if (pair && base && report?.successUrl) return base + Number(REPORT_POINTS[pair] || 0)
  return base
}

function buildPointsSummary(guildId) {
  const empty = {
    total: { week: 0, month: 0, all: 0 },
    events: [],
    users: []
  }
  if (!guildId) return empty
  const reports = reportsFor(guildId)
  const now = Date.now()
  const weekMs = now - 7 * 86_400_000
  const monthMs = now - 30 * 86_400_000
  const total = { week: 0, month: 0, all: 0 }
  const events = new Map()
  const users = new Map()

  for (const report of reports) {
    const points = reportPointsValue(report)
    if (!points) continue
    const time = new Date(report.createdAt).getTime()
    if (Number.isNaN(time)) continue
    const inWeek = time >= weekMs
    const inMonth = time >= monthMs

    total.week += inWeek ? points : 0
    total.month += inMonth ? points : 0
    total.all += points

    const eventKey = canonicalReportKey(report.eventKey)
    const eventEntry = events.get(eventKey) || {
      key: eventKey,
      label: reportLabel(report),
      points: { week: 0, month: 0, all: 0 },
      count: { week: 0, month: 0, all: 0 }
    }
    const userKey = report.userId || report.username || 'вЂ”'
    const userEntry = users.get(userKey) || {
      userId: report.userId || '',
      name: report.displayName || report.username || 'вЂ”',
      points: { week: 0, month: 0, all: 0 },
      count: { week: 0, month: 0, all: 0 }
    }

    for (const bucket of ['week', 'month', 'all']) {
      const include = bucket === 'all' || (bucket === 'week' && inWeek) || (bucket === 'month' && inMonth)
      if (!include) continue
      eventEntry.points[bucket] += points
      eventEntry.count[bucket] += 1
      userEntry.points[bucket] += points
      userEntry.count[bucket] += 1
    }

    events.set(eventKey, eventEntry)
    users.set(userKey, userEntry)
  }

  return {
    total,
    events: [...events.values()].sort((a, b) => b.points.all - a.points.all),
    users: [...users.values()].sort((a, b) => b.points.all - a.points.all)
  }
}

function emptyStore() {
  return { configs: {}, applications: {}, panels: {} }
}

function getStore() {
  if (storeCache) return storeCache
  try {
    if (fs.existsSync(APPLICATION_STORE_FILE())) {
      const parsed = JSON.parse(fs.readFileSync(APPLICATION_STORE_FILE(), 'utf8'))
      storeCache = {
        configs: parsed.configs || {},
        applications: parsed.applications || {},
        panels: parsed.panels || {}
      }
      return storeCache
    }
  } catch (error) {
    console.error('Failed to read applications:', error)
  }
  storeCache = emptyStore()
  return storeCache
}

function saveStore() {
  try {
    fs.writeFileSync(APPLICATION_STORE_FILE(), JSON.stringify(getStore(), null, 2), 'utf8')
  } catch (error) {
    console.error('Failed to save applications:', error)
  }
}

function emptyReportStore() {
  return { reports: {}, panels: {}, meta: { lastDigestDate: '' } }
}

function getReportStore() {
  if (reportStoreCache) return reportStoreCache
  try {
    if (fs.existsSync(REPORT_STORE_FILE())) {
      const parsed = JSON.parse(fs.readFileSync(REPORT_STORE_FILE(), 'utf8'))
      reportStoreCache = {
        reports: parsed.reports || {},
        panels: parsed.panels || {},
        meta: parsed.meta || { lastDigestDate: '' }
      }
      return reportStoreCache
    }
  } catch (error) {
    console.error('Failed to read reports:', error)
  }
  reportStoreCache = emptyReportStore()
  return reportStoreCache
}

function saveReportStore() {
  try {
    fs.writeFileSync(REPORT_STORE_FILE(), JSON.stringify(getReportStore(), null, 2), 'utf8')
  } catch (error) {
    console.error('Failed to save reports:', error)
  }
}

function reportsFor(guildId) {
  const list = getReportStore().reports[guildId] || []
  return [...list].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
}

function deleteReport(id) {
  const target = String(id || '')
  if (!target) return { ok: false, error: 'РћС‚С‡С‘С‚ РЅРµ СѓРєР°Р·Р°РЅ.' }
  const store = getReportStore()
  for (const [guildId, list] of Object.entries(store.reports)) {
    const index = Array.isArray(list) ? list.findIndex(item => item.id === target) : -1
    if (index === -1) continue
    list.splice(index, 1)
    saveReportStore()
    log('warn', 'report', 'РЈРґР°Р»С‘РЅ РѕС‚С‡С‘С‚ (РїРѕРІС‚РѕСЂ СЃРєСЂРёРЅС€РѕС‚Р°)', { guildId, reportId: target })
    push()
    return { ok: true }
  }
  return { ok: false, error: 'РћС‚С‡С‘С‚ РЅРµ РЅР°Р№РґРµРЅ.' }
}

function moscowParts(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return { dateKey: '', hour: 0, minute: 0 }
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: REPORT_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date)
  const pick = type => parts.find(part => part.type === type)?.value || ''
  return {
    dateKey: `${pick('year')}-${pick('month')}-${pick('day')}`,
    hour: Number(pick('hour')),
    minute: Number(pick('minute'))
  }
}

function formatReportDate(dateKey) {
  const [year, month, day] = String(dateKey || '').split('-')
  return year && month && day ? `${day}.${month}.${year}` : 'вЂ”'
}

function pluralReports(count) {
  const value = Math.abs(Number(count) || 0)
  const mod10 = value % 10
  const mod100 = value % 100
  if (mod10 === 1 && mod100 !== 11) return 'РѕС‚С‡С‘С‚'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'РѕС‚С‡С‘С‚Р°'
  return 'РѕС‚С‡С‘С‚РѕРІ'
}

function reportJumpUrl(guildId, report) {
  if (!guildId || !report?.channelId || !report?.messageId) return null
  return `https://discord.com/channels/${guildId}/${report.channelId}/${report.messageId}`
}

function dailyDigestReports(guildId, dateKey) {
  return reportsFor(guildId)
    .filter(report => moscowParts(report.createdAt).dateKey === dateKey)
    .reverse()
}

function buildDailyDigestEmbed(guild, dateKey) {
  const reports = dailyDigestReports(guild.id, dateKey)
  const authors = new Map()
  for (const report of reports) {
    const key = report.userId || report.username
    if (!authors.has(key)) {
      authors.set(key, { name: report.displayName || report.username, items: [] })
    }
    authors.get(key).items.push(report)
  }

  const dayName = new Intl.DateTimeFormat('ru-RU', {
    timeZone: REPORT_TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  }).format(new Date(`${dateKey}T12:00:00Z`))

  const embed = new EmbedBuilder()
    .setColor(reports.length ? 0x2ecc71 : 0x5865f2)
    .setTitle(`рџ“‹ РћС‚С‡С‘С‚С‹ РѕС‚ ${formatReportDate(dateKey)}`)
    .setDescription(`**${dayName}**\n\u200B`)
    .setFooter({ text: 'FoxBot вЂў РµР¶РµРґРЅРµРІРЅР°СЏ СЃРІРѕРґРєР° вЂў 23:30' })
    .setTimestamp()

  if (!reports.length) {
    return embed.addFields({ name: 'РЎРµРіРѕРґРЅСЏ РѕС‚С‡С‘С‚РѕРІ РЅРµ Р±С‹Р»Рѕ', value: 'РҐРѕСЂРѕС€РёР№ РґРµРЅСЊ вЂ” РјРѕР¶РЅРѕ РѕС‚РґС‹С…Р°С‚СЊ. рџ¦Љ', inline: false })
  }

  const bar = (count, max) => {
    const filled = Math.max(0, Math.min(10, Math.round((count / Math.max(1, max)) * 10)))
    return 'в–€'.repeat(filled) + 'в–‘'.repeat(10 - filled)
  }

  const summary = `**${reports.length}** ${pluralReports(reports.length)} В· **${authors.size}** ${authors.size === 1 ? 'Р°РІС‚РѕСЂ' : 'Р°РІС‚РѕСЂР°'}`
  embed.addFields({ name: 'рџ“Љ РС‚РѕРіРё РґРЅСЏ', value: summary, inline: true })
  embed.addFields({ name: 'РђРєС‚РёРІРЅРѕСЃС‚СЊ', value: `\`\`\`${bar(reports.length, reports.length)}\`\`\``, inline: true })

  const embedsList = [...authors.values()].slice(0, 25).map(author => {
    const lines = author.items.slice(0, 8).map(report => {
      const link = reportJumpUrl(guild.id, report)
      const base = `вЂў ${truncate(reportLabel(report), 70)} В· ${truncate(report.time, 20)}`
      return link ? `${base} В· [РѕС‚С‡С‘С‚](${link})` : base
    })
    if (author.items.length > 8) lines.push(`вЂ¦ Рё РµС‰С‘ ${author.items.length - 8}`)
    return {
      name: truncate(`рџ§‘вЂЌрџ’ј ${author.name} вЂ” ${author.items.length} ${pluralReports(author.items.length)}`, 256),
      value: truncate(lines.join('\n'), 1024),
      inline: false
    }
  })
  embed.addFields(embedsList)

  return embed
}

async function sendDailyDigest(guild, dateKey, { markAuto = false } = {}) {
  if (!guild || !dateKey) {
    return { ok: false, error: 'РќРµ СѓРґР°Р»РѕСЃСЊ РѕРїСЂРµРґРµР»РёС‚СЊ РґР°С‚Сѓ СЃРІРѕРґРєРё.' }
  }
  const channel =
    guild.channels.cache.get(REPORT_ARCHIVE_CHANNEL_ID) ||
    (await guild.channels.fetch(REPORT_ARCHIVE_CHANNEL_ID).catch(() => null))
  if (!channel || !channel.isTextBased?.()) {
    return { ok: false, error: 'РљР°РЅР°Р» В«РђСЂС…РёРІ РѕС‚С‡С‘С‚РѕРІВ» РЅРµ РЅР°Р№РґРµРЅ.' }
  }

  const reports = dailyDigestReports(guild.id, dateKey)
  const message = await channel.send({ embeds: [buildDailyDigestEmbed(guild, dateKey)] })
  if (markAuto) {
    const store = getReportStore()
    store.meta = store.meta || {}
    store.meta.lastAutoDigestDate = dateKey
    saveReportStore()
  }
  return { ok: true, dateKey, count: reports.length, messageId: message.id }
}

async function checkDailyDigest() {
  if (digestSending || !client?.isReady()) return
  const guild = currentGuild()
  if (!guild) return

  const now = moscowParts()
  if (!now.dateKey) return

  const store = getReportStore()
  store.meta = store.meta || {}
  if (!store.meta.lastAutoDigestDate) {
    store.meta.lastAutoDigestDate = moscowParts(Date.now() - 86_400_000).dateKey
    saveReportStore()
  }

  const yesterdayKey = moscowParts(Date.now() - 86_400_000).dateKey
  const shouldCatchUp = store.meta.lastAutoDigestDate < yesterdayKey
  const shouldSendToday =
    now.hour === 23 && now.minute >= 30 && now.minute < 35 && store.meta.lastAutoDigestDate < now.dateKey
  if (!shouldCatchUp && !shouldSendToday) return

  digestSending = true
  try {
    if (shouldCatchUp) {
      const result = await sendDailyDigest(guild, yesterdayKey, { markAuto: true })
      if (!result.ok) console.error('Daily digest failed:', result.error)
    }
    if (shouldSendToday) {
      const result = await sendDailyDigest(guild, now.dateKey, { markAuto: true })
      if (!result.ok) console.error('Daily digest failed:', result.error)
    }
  } finally {
    digestSending = false
  }
}

function startDigestScheduler() {
  stopDigestScheduler()
  const tick = () => {
    checkDailyDigest().catch(error => console.error('Daily digest check failed:', error))
    checkHireDigest().catch(error => console.error('Hire digest check failed:', error))
  }
  digestTimer = setInterval(tick, DIGEST_CHECK_MS)
  digestKickoff = setTimeout(tick, 5_000)
}

function stopDigestScheduler() {
  if (digestTimer) {
    clearInterval(digestTimer)
    digestTimer = null
  }
  if (digestKickoff) {
    clearTimeout(digestKickoff)
    digestKickoff = null
  }
}

async function sendReportDigest() {
  const guild = currentGuild()
  if (!guild) return { ok: false, error: 'РЎРµСЂРІРµСЂ РЅРµ РІС‹Р±СЂР°РЅ.' }
  const { dateKey } = moscowParts()
  if (!dateKey) return { ok: false, error: 'РќРµ СѓРґР°Р»РѕСЃСЊ РѕРїСЂРµРґРµР»РёС‚СЊ РґР°С‚Сѓ.' }
  try {
    const result = await sendDailyDigest(guild, dateKey)
    if (result.ok) push()
    return result
  } catch (error) {
    return { ok: false, error: friendly(error?.message || error) }
  }
}

function findTextChannel(guild, pattern) {
  return [...guild.channels.cache.values()].find(
    channel => channel.isTextBased?.() && pattern.test(channel.name)
  )
}

function defaultConfigFor(guild) {
  const preset = guild.id === DEFAULT_GUILD_ID ? DEFAULT_APPLICATION_CONFIG : null
  const config = {
    applyChannelId: preset?.applyChannelId || '',
    reviewChannelId: preset?.reviewChannelId || '',
    approveRoleIds: preset ? [...preset.approveRoleIds] : [],
    approveDm: normalizeApproveDm(null),
    questions: defaultQuestions()
  }
  if (!config.applyChannelId) {
    const channel = findTextChannel(guild, /РІСЃС‚СѓРї|Р·Р°СЏРІРє|РЅР°Р±РѕСЂ/i)
    if (channel) config.applyChannelId = channel.id
  }
  if (!config.reviewChannelId) {
    const channel = findTextChannel(guild, /Р°РЅРєРµС‚|РєР°РЅРґРёРґР°С‚/i)
    if (channel) config.reviewChannelId = channel.id
  }
  return config
}

function getConfig(guild) {
  const store = getStore()
  let config = store.configs[guild.id]
  let changed = false

  if (!config) {
    config = defaultConfigFor(guild)
    store.configs[guild.id] = config
    changed = true
  }

  if (!Array.isArray(config.questions) || !config.questions.length) {
    config.questions = defaultQuestions()
    changed = true
  }

  if (!config.approveDm || typeof config.approveDm !== 'object') {
    config.approveDm = normalizeApproveDm(null)
    changed = true
  }

  if (changed) saveStore()
  return config
}

function applicationsFor(guildId) {
  const list = getStore().applications[guildId] || []
  return [...list].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
}

function currentGuild() {
  if (!client || !selectedGuildId) return null
  return client.guilds.cache.get(selectedGuildId) || null
}

function applicationStatusLabel(status) {
  if (status === 'approved') return 'РћРґРѕР±СЂРµРЅР°'
  if (status === 'rejected') return 'РћС‚РєР»РѕРЅРµРЅР°'
  return 'РќР° СЂР°СЃСЃРјРѕС‚СЂРµРЅРёРё'
}

function applicationStatusColor(status) {
  if (status === 'approved') return 0x34d399
  if (status === 'rejected') return 0xf43f5e
  return 0x2ecc71
}

function truncate(value, max = 1024) {
  const text = String(value || 'вЂ”')
  return text.length > max ? `${text.slice(0, max - 1)}вЂ¦` : text
}

async function auditAuthor(guild, type, targetId, extraCheck) {
  if (!guild) return null
  try {
    const logs = await guild.fetchAuditLogs({ type, limit: 3 })
    for (const entry of logs.entries.values()) {
      if (entry.createdTimestamp && Date.now() - entry.createdTimestamp > 20_000) continue
      if (targetId && String(entry.targetId) !== String(targetId)) continue
      if (extraCheck && !extraCheck(entry)) continue
      const executor = entry.executor
      if (!executor || executor.bot && executor.id === client?.user?.id) return null
      return { id: executor.id, name: executor.tag || executor.username || executor.id }
    }
    return null
  } catch {
    return null
  }
}

function snapshotChannel(channel) {
  if (!channel || !channel.guild) return null
  if ([ChannelType.PublicThread, ChannelType.PrivateThread, ChannelType.AnnouncementThread].includes(channel.type)) return null
  return {
    name: channel.name,
    type: channel.type,
    parentId: channel.parentId || null,
    position: typeof channel.rawPosition === 'number' ? channel.rawPosition : 0,
    topic: channel.topic || '',
    nsfw: Boolean(channel.nsfw),
    rateLimitPerUser: Number(channel.rateLimitPerUser) || 0,
    bitrate: Number(channel.bitrate) || 0,
    userLimit: Number(channel.userLimit) || 0,
    permissionOverwrites: [...(channel.permissionOverwrites?.cache?.values?.() || [])].map(overwrite => ({
      id: overwrite.id,
      type: overwrite.type,
      allow: String(overwrite.allow?.bitfield ?? 0),
      deny: String(overwrite.deny?.bitfield ?? 0)
    }))
  }
}

async function restoreChannel(guild, snapshot) {
  if (!guild || !snapshot) return null
  const payload = {
    name: snapshot.name,
    type: snapshot.type,
    position: snapshot.position || 0,
    reason: 'РђРЅС‚РёСЃР»РёРІ: РІРѕСЃСЃС‚Р°РЅРѕРІР»РµРЅРёРµ РєР°РЅР°Р»Р°'
  }
  if (snapshot.parentId) payload.parent = snapshot.parentId
  if (
    snapshot.type === ChannelType.GuildText ||
    snapshot.type === ChannelType.GuildAnnouncement ||
    snapshot.type === ChannelType.GuildForum
  ) {
    if (snapshot.topic) payload.topic = snapshot.topic
    payload.nsfw = Boolean(snapshot.nsfw)
    if (snapshot.rateLimitPerUser) payload.rateLimitPerUser = snapshot.rateLimitPerUser
  }
  if (snapshot.type === ChannelType.GuildVoice || snapshot.type === ChannelType.GuildStageVoice) {
    if (snapshot.bitrate) payload.bitrate = snapshot.bitrate
    if (snapshot.userLimit) payload.userLimit = snapshot.userLimit
  }
  if (snapshot.permissionOverwrites?.length) {
    payload.permissionOverwrites = snapshot.permissionOverwrites.map(item => ({
      id: item.id,
      type: item.type,
      allow: BigInt(item.allow || '0'),
      deny: BigInt(item.deny || '0')
    }))
  }
  try {
    return await guild.channels.create(payload)
  } catch (error) {
    try {
      delete payload.parent
      return await guild.channels.create(payload)
    } catch {
      log('error', 'security', `РђРЅС‚РёСЃР»РёРІ: РЅРµ СѓРґР°Р»РѕСЃСЊ РІРѕСЃСЃС‚Р°РЅРѕРІРёС‚СЊ РєР°РЅР°Р» #${snapshot.name} вЂ” ${friendly(error?.message || error)}`)
      return null
    }
  }
}

function isExemptActor(guild, actor, config) {
  if (!guild || !actor?.id) return true
  if (guild.ownerId && String(actor.id) === String(guild.ownerId)) return true
  if (config.whitelistUserIds?.includes(String(actor.id))) return true
  const member = guild.members.cache.get(actor.id)
  if (member) {
    if (member.user?.bot) return true
    for (const role of member.roles.cache.values()) {
      if (config.whitelistRoleIds?.includes(role.id)) return true
    }
  }
  return false
}

async function securityWatch(type, guild, actor) {
  if (!guild || !actor?.id) return
  const config = antileak.getConfig()
  if (!config.enabled) return
  if (isExemptActor(guild, actor, config)) return
  const member = guild.members.cache.get(actor.id)

  const result = antileak.record(type, { guildId: guild.id, actorId: actor.id, actorName: actor.name })
  if (!result?.triggered) return
  const warning = result.warning
  log('error', 'security', `РђРЅС‚РёСЃР»РёРІ: ${warning.actorName} вЂ” ${warning.typeLabel} (${warning.count} Р·Р° ${Math.round(warning.windowSec / 60)} РјРёРЅ)`, {
    guildId: guild.id,
    actorId: warning.actorId,
    actor: warning.actorName,
    type: warning.type,
    count: warning.count
  })

  const target = member || (await guild.members.fetch(actor.id).catch(() => null))
  if (!target) {
    log('warn', 'security', `РђРЅС‚РёСЃР»РёРІ: СѓС‡Р°СЃС‚РЅРёРє ${warning.actorName} РЅРµ РЅР°Р№РґРµРЅ вЂ” РґРµР№СЃС‚РІРёРµ РЅРµ РІС‹РїРѕР»РЅРµРЅРѕ`, { actorId: warning.actorId })
    push()
    return
  }

  if (warning.stripRoles) {
    try {
      const removable = [...target.roles.cache.values()].filter(role => role.id !== guild.id && !role.managed)
      if (removable.length) {
        await target.roles.remove(removable, 'РђРЅС‚РёСЃР»РёРІ: РїРѕРґРѕР·СЂРёС‚РµР»СЊРЅР°СЏ Р°РєС‚РёРІРЅРѕСЃС‚СЊ')
        log('warn', 'security', `РђРЅС‚РёСЃР»РёРІ: ${warning.actorName} вЂ” СЃРЅСЏС‚Рѕ СЂРѕР»РµР№: ${removable.length}`, { actorId: warning.actorId })
      }
    } catch (error) {
      log('error', 'security', `РђРЅС‚РёСЃР»РёРІ: РЅРµ СѓРґР°Р»РѕСЃСЊ СЃРЅСЏС‚СЊ СЂРѕР»Рё Сѓ ${warning.actorName} вЂ” ${friendly(error?.message || error)}`, { actorId: warning.actorId })
    }
  }

  if (warning.kick) {
    try {
      await target.kick('РђРЅС‚РёСЃР»РёРІ: РїРѕРґРѕР·СЂРёС‚РµР»СЊРЅР°СЏ Р°РєС‚РёРІРЅРѕСЃС‚СЊ')
      log('warn', 'security', `РђРЅС‚РёСЃР»РёРІ: ${warning.actorName} РєРёРєРЅСѓС‚`, { actorId: warning.actorId })
    } catch (error) {
      log('error', 'security', `РђРЅС‚РёСЃР»РёРІ: РЅРµ СѓРґР°Р»РѕСЃСЊ РєРёРєРЅСѓС‚СЊ ${warning.actorName} вЂ” ${friendly(error?.message || error)}`, { actorId: warning.actorId })
    }
  }

  push()
}

function isRunning() {
  return client !== null
}

function friendly(message) {
  const text = String(message || 'РћС€РёР±РєР° Discord')
  if (/invalid token|401|unauthorized|token/i.test(text)) return 'РќРµРІРµСЂРЅС‹Р№ С‚РѕРєРµРЅ Р±РѕС‚Р°. РџСЂРѕРІРµСЂСЊС‚Рµ С‚РѕРєРµРЅ Рё РїРѕРїСЂРѕР±СѓР№С‚Рµ СЃРЅРѕРІР°.'
  if (/intent/i.test(text)) return 'Р’РєР»СЋС‡РёС‚Рµ Server Members Intent РІРѕ РІРєР»Р°РґРєРµ В«Р‘РѕС‚В» РІ Developer Portal.'
  if (/permission|403|missing access/i.test(text)) return 'РЈ Р±РѕС‚Р° РЅРµС‚ РЅСѓР¶РЅС‹С… РїСЂР°РІ РёР»Рё РµРіРѕ СЂРѕР»СЊ РЅРёР¶Рµ СѓРїСЂР°РІР»СЏРµРјРѕР№ СЂРѕР»Рё.'
  return text.length > 280 ? `${text.slice(0, 280)}вЂ¦` : text
}

function roleColor(role) {
  if (!role || !role.color) return '#ff7a00'
  return `#${role.color.toString(16).padStart(6, '0')}`
}

function buildState() {
  if (!client) {
    return {
      configured: true,
      running: false,
      ready: false,
      starting,
      error: errorText,
      bot: null,
      guilds: [],
      guildId: null,
      guild: null,
      applications: [],
      applicationConfig: null,
      reports: [],
      warnings: antileak.warnings(),
      logs: getLogs()
    }
  }

  if (selectedGuildId === '' && client.guilds.cache.size) {
    const first = client.guilds.cache.first()
    if (first) selectedGuildId = first.id
  }

  const guilds = [...client.guilds.cache.values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(guild => ({
      id: guild.id,
      name: guild.name,
      icon: guild.iconURL({ size: 128 }) || null,
      members: guild.memberCount
    }))

  const guild = selectedGuildId ? client.guilds.cache.get(selectedGuildId) : null
  let guildData = null

  if (guild) {
    const roles = [...guild.roles.cache.values()]
      .filter(role => role.id !== guild.id)
      .sort((a, b) => b.position - a.position)
      .map(role => ({
        id: role.id,
        name: role.name,
        color: roleColor(role),
        position: role.position,
        managed: role.managed
      }))

    const channels = [...guild.channels.cache.values()]
      .sort((a, b) => a.rawPosition - b.rawPosition)
      .map(channel => ({
        id: channel.id,
        name: channel.name,
        type: channel.type === 2 ? 'voice' : channel.type === 4 ? 'category' : 'text',
        categoryId: channel.parentId || null,
        category: channel.parent ? channel.parent.name : null
      }))

    const members = [...(guild.members.cache?.values() || [])]
      .sort((a, b) => (a.displayName || '').localeCompare(b.displayName || ''))
      .slice(0, 1000)
      .map(member => ({
        id: member.id,
        username: member.user?.username || '',
        displayName: member.displayName || member.user?.username || '',
        avatar: member.user?.displayAvatarURL({ size: 128 }) || null,
        isBot: Boolean(member.user?.bot),
        joinedAt: member.joinedAt ? member.joinedAt.toISOString() : null,
        roles: [...member.roles.cache.keys()]
      }))

    guildData = {
      id: guild.id,
      name: guild.name,
      icon: guild.iconURL({ size: 256 }) || null,
      description: guild.description || null,
      memberCount: guild.memberCount,
      cachedMembers: guild.members.cache?.size || 0,
      ownerId: guild.ownerId,
      botRolePosition: guild.members.me?.roles.highest.position || 0,
      createdAt: guild.createdAt ? guild.createdAt.toISOString() : null,
      roles,
      channels,
      members
    }
  }

  const me = client.user
  return {
    configured: true,
    running: true,
    ready: client.isReady(),
    starting,
    error: errorText,
    bot: me
      ? {
          id: me.id,
          name: me.username,
          discriminator: me.discriminator,
          avatar: me.displayAvatarURL({ size: 128 })
        }
      : null,
    guilds,
    guildId: selectedGuildId || null,
    guild: guildData,
    applications: guild ? applicationsFor(guild.id) : [],
    applicationConfig: guild ? getConfig(guild) : null,
    reports: guild ? reportsFor(guild.id) : [],
    warnings: antileak.warnings(),
    logs: getLogs()
  }
}

function buildLightState() {
  if (!client) {
    return {
      configured: true,
      running: false,
      ready: false,
      starting,
      error: errorText,
      bot: null,
      guilds: [],
      guildId: null,
      guild: null,
      warnings: antileak.warnings()
    }
  }
  if (selectedGuildId === '' && client.guilds.cache.size) {
    const first = client.guilds.cache.first()
    if (first) selectedGuildId = first.id
  }
  const guilds = [...client.guilds.cache.values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(guild => ({
      id: guild.id,
      name: guild.name,
      icon: guild.iconURL({ size: 128 }) || null,
      members: guild.memberCount
    }))
  const guild = selectedGuildId ? client.guilds.cache.get(selectedGuildId) : null
  const me = client.user
  return {
    configured: true,
    running: true,
    ready: client.isReady(),
    starting,
    error: errorText,
    bot: me
      ? {
          id: me.id,
          name: me.username,
          discriminator: me.discriminator,
          avatar: me.displayAvatarURL({ size: 128 })
        }
      : null,
    guilds,
    guildId: selectedGuildId || null,
    guild: guild
      ? {
          id: guild.id,
          name: guild.name,
          icon: guild.iconURL({ size: 256 }) || null,
          description: guild.description || null,
          memberCount: guild.memberCount,
          cachedMembers: guild.members.cache?.size || 0,
          ownerId: guild.ownerId,
          botRolePosition: guild.members.me?.roles.highest.position || 0,
          createdAt: guild.createdAt ? guild.createdAt.toISOString() : null
        }
      : null,
    warnings: antileak.warnings()
  }
}

function push() {
  try {
    emit(buildState())
  } catch {}
}

async function teardown() {
  stopDigestScheduler()
  stats.flush()
  hires.flush()
  departments.flush()
  promotions.flush()
  antileak.flush()
  mystats.flush()
  activity.flush()
  premiums.flush()
  design.flush()
  channelSnapshots.clear()
  const old = client
  client = null
  if (old) {
    try { await old.destroy() } catch {}
  }
}

async function startBot(token, onState) {
  emit = onState
  errorText = ''
  starting = true
  push()

  try {
    await teardown()
    stats.init(getDataDir())
    hires.init(getDataDir())
    departments.init(getDataDir())
    promotions.init(getDataDir())
    antileak.init(getDataDir())
    mystats.init(getDataDir())
    activity.init(getDataDir())
    premiums.init(getDataDir())
    design.init(getDataDir())
    client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates
      ]
    })

    const on = (event, handler) =>
      client.on(event, (...args) => {
        try {
          const result = handler(...args)
          if (result && typeof result.catch === 'function') {
            result.catch(error => log('error', 'discord', friendly(error?.message || error)))
          }
        } catch (error) {
          log('error', 'discord', friendly(error?.message || error))
        }
      })

    on(Events.ClientReady, readyClient => {
      log('info', 'discord', `Р‘РѕС‚ Р·Р°РїСѓС‰РµРЅ: ${readyClient.user?.tag || readyClient.user?.username}`)
      try {
        for (const guild of readyClient.guilds.cache.values()) {
          for (const state of guild.voiceStates.cache.values()) {
            if (state.channelId && state.id) {
              stats.voiceJoin(state.id, state.member?.user?.tag || state.id)
            }
          }
          for (const channel of guild.channels.cache.values()) {
            const snapshot = snapshotChannel(channel)
            if (snapshot) channelSnapshots.set(channel.id, snapshot)
          }
        }
      } catch {}
    })
    on(Events.Error, err => {
      const message = friendly(err?.message || err)
      errorText = message
      log('error', 'discord', message)
    })
    on(Events.GuildCreate, guild => {
      log('info', 'guild', `Р‘РѕС‚ РґРѕР±Р°РІР»РµРЅ РЅР° СЃРµСЂРІРµСЂ В«${guild.name}В» (${guild.id})`)
      push()
    })
    on(Events.GuildDelete, guild => {
      log('warn', 'guild', `Р‘РѕС‚ СѓРґР°Р»С‘РЅ СЃ СЃРµСЂРІРµСЂР° В«${guild.name}В» (${guild.id})`)
      push()
    })
    on(Events.GuildCreate, () => push())
    on(Events.GuildMemberAdd, () => push())
    on(Events.GuildMemberRemove, () => push())
    on(Events.GuildMemberUpdate, () => push())
    on(Events.GuildUpdate, () => push())

    on(Events.MessageCreate, message => {
      if (!message.guild || message.system) return
      if (message.author?.bot && message.author.id === client.user?.id) return
      const author = message.author?.tag || '?'
      const channel = message.channel?.name || '<РєР°РЅР°Р»>'
      const content = (message.content || '').replace(/\s+/g, ' ').trim().slice(0, 200)
      log('info', 'message', `РЎРѕРѕР±С‰РµРЅРёРµ РѕС‚ ${author} РІ #${channel}${content ? `: ${content}` : ''}`, {
        channelId: message.channelId,
        messageId: message.id,
        attachments: message.attachments?.size || 0,
        embeds: message.embeds?.length || 0
      })
      if (message.author?.id) {
        stats.addMessage(message.author.id, message.author.tag || message.author.username || message.author.id)
      }
    })
    on(Events.MessageUpdate, (oldMessage, newMessage) => {
      if (!newMessage?.guild || newMessage.system) return
      if (newMessage.author?.bot) return
      const was = (oldMessage?.content || '').replace(/\s+/g, ' ').trim().slice(0, 200)
      const now = (newMessage.content || '').replace(/\s+/g, ' ').trim().slice(0, 200)
      if (was === now) return
      const author = newMessage.author?.tag || '?'
      const channel = newMessage.channel?.name || '<РєР°РЅР°Р»>'
      log('info', 'message', `${author} РѕС‚СЂРµРґР°РєС‚РёСЂРѕРІР°Р» СЃРѕРѕР±С‰РµРЅРёРµ РІ #${channel}`, {
        channelId: newMessage.channelId,
        messageId: newMessage.id,
        from: was,
        to: now,
        channel: newMessage.channel?.name
      })
    })
    on(Events.MessageDelete, async message => {
      if (!message?.guild) return
      const author = message.author?.tag || message.author?.username || '?'
      const channel = message.channel?.name || '<РєР°РЅР°Р»>'
      const content = (message.content || '').replace(/\s+/g, ' ').trim().slice(0, 200)
      const actor = message.author?.id
        ? await auditAuthor(message.guild, AuditLogEvent.MessageDelete, message.author.id, entry =>
            !entry.extra?.channel?.id || entry.extra.channel.id === message.channelId
          )
        : null
      log('warn', 'message', `РЈРґР°Р»РµРЅРѕ СЃРѕРѕР±С‰РµРЅРёРµ РѕС‚ ${author} РІ #${channel}${content ? `: ${content}` : ''}${actor ? ` В· СѓРґР°Р»РёР»: ${actor.name}` : ''}`, {
        channelId: message.channelId,
        messageId: message.id,
        channel: message.channel?.name,
        actor: actor?.name,
        actorId: actor?.id
      })
    })
    on(Events.MessageBulkDelete, async messages => {
      const first = messages.first()
      const channel = first?.channel?.name || '<РєР°РЅР°Р»>'
      const actor = first?.guild && first?.channelId
        ? await auditAuthor(first.guild, AuditLogEvent.MessageBulkDelete, first.channelId)
        : null
      log('warn', 'message', `РњР°СЃСЃРѕРІРѕРµ СѓРґР°Р»РµРЅРёРµ: ${messages.size} СЃРѕРѕР±С‰РµРЅРёР№ РІ #${channel}${actor ? ` В· СѓРґР°Р»РёР»: ${actor.name}` : ''}`, {
        channel: messages.first()?.channel?.name,
        channelId: messages.first()?.channelId,
        count: messages.size
      })
      void securityWatch('bulkDelete', first?.guild, actor)
    })
    on(Events.VoiceStateUpdate, async (oldState, newState) => {
      const user = newState.member?.user?.tag || oldState.member?.user?.tag || newState.id || '?'
      const userId = newState.id || oldState.id || '?'
      const oldChannel = oldState.channel
      const newChannel = newState.channel
      const guild = newState.guild || oldState.guild
      const at = (channel, name) => ({ userId, channelId: channel?.id, channel: channel?.name })

      if (!oldChannel && newChannel) {
        log('info', 'voice', `${user} Р·Р°С€С‘Р» РІ РіРѕР»РѕСЃРѕРІРѕР№ РєР°РЅР°Р» #${newChannel.name}`, at(newChannel))
        stats.voiceJoin(userId, user)
      } else if (oldChannel && !newChannel) {
        const actor = await auditAuthor(guild, AuditLogEvent.MemberDisconnect, userId)
        log('info', 'voice', `${user} РІС‹С€РµР» РёР· РіРѕР»РѕСЃРѕРІРѕРіРѕ РєР°РЅР°Р»Р° #${oldChannel.name}${actor ? ` В· РѕС‚РєР»СЋС‡РёР»: ${actor.name}` : ''}`, {
          ...at(oldChannel),
          actor: actor?.name,
          actorId: actor?.id
        })
        stats.voiceLeave(userId)
      } else if (oldChannel && newChannel && oldChannel.id !== newChannel.id) {
        const actor = await auditAuthor(guild, AuditLogEvent.MemberMove, userId)
        log('info', 'voice', `${user} РїРµСЂРµС€С‘Р» РёР· #${oldChannel.name} РІ #${newChannel.name}${actor ? ` В· РїРµСЂРµРјРµСЃС‚РёР»: ${actor.name}` : ''}`, {
          ...at(newChannel),
          actor: actor?.name,
          actorId: actor?.id
        })
      }

      if (newChannel && newState.streaming !== oldState.streaming) {
        log('info', 'voice', newState.streaming ? `${user} РЅР°С‡Р°Р» СЃС‚СЂРёРј РІ #${newChannel.name}` : `${user} Р·Р°РєРѕРЅС‡РёР» СЃС‚СЂРёРј РІ #${newChannel.name}`, at(newChannel))
      }
      if (newChannel && newState.selfVideo !== oldState.selfVideo) {
        log('info', 'voice', newState.selfVideo ? `${user} РІРєР»СЋС‡РёР» РєР°РјРµСЂСѓ РІ #${newChannel.name}` : `${user} РІС‹РєР»СЋС‡РёР» РєР°РјРµСЂСѓ РІ #${newChannel.name}`, at(newChannel))
      }
      if (newChannel && newState.selfMute !== oldState.selfMute) {
        log('info', 'voice', newState.selfMute ? `${user} Р·Р°РіР»СѓС€РёР» РјРёРєСЂРѕС„РѕРЅ РІ #${newChannel.name}` : `${user} РІРєР»СЋС‡РёР» РјРёРєСЂРѕС„РѕРЅ РІ #${newChannel.name}`, at(newChannel))
      }
      if (newChannel && newState.selfDeaf !== oldState.selfDeaf) {
        log('info', 'voice', newState.selfDeaf ? `${user} РѕС‚РєР»СЋС‡РёР» Р·РІСѓРє РІ #${newChannel.name}` : `${user} РІРєР»СЋС‡РёР» Р·РІСѓРє РІ #${newChannel.name}`, at(newChannel))
      }
      if (newChannel && newState.mute !== oldState.mute) {
        const actor = await auditAuthor(guild, AuditLogEvent.MemberMute, userId)
        log('warn', 'voice', `${user} ${newState.mute ? 'Р·Р°РіР»СѓС€РµРЅ' : 'СЂР°Р·РіР»СѓС€РµРЅ'} Р°РґРјРёРЅРѕРј РІ #${newChannel.name}${actor ? ` В· ${actor.name}` : ''}`, {
          ...at(newChannel),
          actor: actor?.name,
          actorId: actor?.id
        })
      }
      if (newChannel && newState.deaf !== oldState.deaf) {
        const actor = await auditAuthor(guild, AuditLogEvent.MemberDeafen, userId)
        log('warn', 'voice', `${user} ${newState.deaf ? 'РѕС‚РєР»СЋС‡С‘РЅ РѕС‚ Р·РІСѓРєР°' : 'РїРѕРґРєР»СЋС‡С‘РЅ Рє Р·РІСѓРєСѓ'} Р°РґРјРёРЅРѕРј РІ #${newChannel.name}${actor ? ` В· ${actor.name}` : ''}`, {
          ...at(newChannel),
          actor: actor?.name,
          actorId: actor?.id
        })
      }
    })
    on(Events.ChannelCreate, async channel => {
      if (!channel.guild) return
      const actor = await auditAuthor(channel.guild, AuditLogEvent.ChannelCreate, channel.id)
      const snapshot = snapshotChannel(channel)
      if (snapshot) channelSnapshots.set(channel.id, snapshot)
      log('info', 'channel', `РЎРѕР·РґР°РЅ РєР°РЅР°Р» #${channel.name}${actor ? ` В· СЃРѕР·РґР°Р»: ${actor.name}` : ''}`, {
        channelId: channel.id,
        type: channel.type,
        actor: actor?.name,
        actorId: actor?.id
      })
    })
    on(Events.ChannelDelete, async channel => {
      if (!channel.guild) return
      const actor = await auditAuthor(channel.guild, AuditLogEvent.ChannelDelete, channel.id)
      log('warn', 'channel', `РЈРґР°Р»С‘РЅ РєР°РЅР°Р» #${channel.name}${actor ? ` В· СѓРґР°Р»РёР»: ${actor.name}` : ''}`, {
        channelId: channel.id,
        type: channel.type,
        actor: actor?.name,
        actorId: actor?.id
      })
      void securityWatch('channelDelete', channel.guild, actor)

      const config = antileak.getConfig()
      const snapshot = channelSnapshots.get(channel.id) || snapshotChannel(channel)
      channelSnapshots.delete(channel.id)
      if (config.protectChannels && actor && !isExemptActor(channel.guild, actor, config) && snapshot) {
        const restored = await restoreChannel(channel.guild, snapshot)
        if (restored) {
          const restoredSnapshot = snapshotChannel(restored)
          if (restoredSnapshot) channelSnapshots.set(restored.id, restoredSnapshot)
          log('warn', 'security', `РђРЅС‚РёСЃР»РёРІ: РєР°РЅР°Р» #${snapshot.name} РІРѕСЃСЃС‚Р°РЅРѕРІР»РµРЅ`, {
            oldId: channel.id,
            newId: restored.id,
            actor: actor.name,
            actorId: actor.id
          })
        }
      }
    })
    on(Events.ChannelUpdate, async (oldChannel, newChannel) => {
      if (!newChannel?.guild || !oldChannel) return
      const snapshot = snapshotChannel(newChannel)
      if (snapshot) channelSnapshots.set(newChannel.id, snapshot)
      if (oldChannel.name !== newChannel.name) {
        const actor = await auditAuthor(newChannel.guild, AuditLogEvent.ChannelUpdate, newChannel.id)
        log('info', 'channel', `РљР°РЅР°Р» #${oldChannel.name} РїРµСЂРµРёРјРµРЅРѕРІР°РЅ РІ #${newChannel.name}${actor ? ` В· РёР·РјРµРЅРёР»: ${actor.name}` : ''}`, {
          channelId: newChannel.id,
          type: newChannel.type,
          actor: actor?.name,
          actorId: actor?.id
        })
      }
    })
    on(Events.ThreadCreate, thread => {
      if (!thread?.guild) return
      log('info', 'channel', `РЎРѕР·РґР°РЅР° РІРµС‚РєР° В«${thread.name}В»`, { channelId: thread.id, type: thread.type })
    })
    on(Events.ThreadDelete, thread => {
      if (!thread?.guild) return
      log('warn', 'channel', `РЈРґР°Р»РµРЅР° РІРµС‚РєР° В«${thread.name}В»`, { channelId: thread.id, type: thread.type })
    })
    on(Events.ThreadUpdate, (oldThread, newThread) => {
      if (!newThread?.guild || !oldThread) return
      if (oldThread.name !== newThread.name) {
        log('info', 'channel', `Р’РµС‚РєР° В«${oldThread.name}В» РїРµСЂРµРёРјРµРЅРѕРІР°РЅР° РІ В«${newThread.name}В»`, { channelId: newThread.id })
      }
    })
    on(Events.GuildMemberAdd, member => {
      log('info', 'member', `РџСЂРёСЃРѕРµРґРёРЅРёР»СЃСЏ: ${member.user?.tag || member.id}`, { memberId: member.id, guildId: member.guild.id })
      push()
    })
    on(Events.GuildMemberRemove, async member => {
      const kicker = await auditAuthor(member.guild, AuditLogEvent.MemberKick, member.id)
      if (kicker) {
        log('warn', 'member', `РљРёРєРЅСѓС‚: ${member.user?.tag || member.id} В· РјРѕРґРµСЂР°С‚РѕСЂ: ${kicker.name}`, {
          memberId: member.id,
          guildId: member.guild.id,
          actor: kicker.name,
          actorId: kicker.id
        })
        void securityWatch('kick', member.guild, kicker)
      } else {
        log('warn', 'member', `РџРѕРєРёРЅСѓР» СЃРµСЂРІРµСЂ: ${member.user?.tag || member.id}`, { memberId: member.id, guildId: member.guild.id })
      }
      push()
    })
    on(Events.GuildMemberUpdate, async (oldMember, newMember) => {
      if (!oldMember || !newMember) return
      const user = newMember.user?.tag || newMember.id
      if (oldMember.nickname !== newMember.nickname) {
        const actor = await auditAuthor(newMember.guild, AuditLogEvent.MemberUpdate, newMember.id)
        log('info', 'member', `РЎРјРµРЅРёР» РЅРёРє: ${user}${actor ? ` В· РёР·РјРµРЅРёР»: ${actor.name}` : ''}`, {
          memberId: newMember.id,
          from: oldMember.nickname || '<Р±РµР· РЅРёРєР°>',
          to: newMember.nickname || '<Р±РµР· РЅРёРєР°>',
          actor: actor?.name,
          actorId: actor?.id
        })
      }
      const oldIds = new Set(oldMember.roles?.cache?.keys?.() ?? [])
      const newIds = new Set(newMember.roles?.cache?.keys?.() ?? [])
      const added = [...newIds].filter(id => !oldIds.has(id) && id !== newMember.guild?.id)
      const removed = [...oldIds].filter(id => !newIds.has(id) && id !== newMember.guild?.id)
      const roleActor = added.length || removed.length
        ? await auditAuthor(newMember.guild, AuditLogEvent.MemberRoleUpdate, newMember.id)
        : null
      const actorSuffix = roleActor ? ` В· РёР·РјРµРЅРёР»: ${roleActor.name}` : ''
      if (roleActor && removed.length) {
        for (let index = 0; index < removed.length; index += 1) {
          void securityWatch('roleRemove', newMember.guild, roleActor)
        }
      }
      for (const roleId of added) {
        const role = newMember.guild?.roles?.cache?.get(roleId)
        log('info', 'role', `${user} РїРѕР»СѓС‡РёР» СЂРѕР»СЊ В«${role?.name || roleId}В»${actorSuffix}`, {
          memberId: newMember.id,
          roleId,
          guildId: newMember.guild?.id,
          actor: roleActor?.name,
          actorId: roleActor?.id
        })
      }
      for (const roleId of removed) {
        const role = oldMember.guild?.roles?.cache?.get(roleId)
        log('warn', 'role', `${user} Р»РёС€РёР»СЃСЏ СЂРѕР»Рё В«${role?.name || roleId}В»${actorSuffix}`, {
          memberId: newMember.id,
          roleId,
          guildId: newMember.guild?.id,
          actor: roleActor?.name,
          actorId: roleActor?.id
        })
      }
      push()
    })
    on(Events.GuildRoleCreate, async role => {
      const actor = await auditAuthor(role.guild, AuditLogEvent.RoleCreate, role.id)
      log('info', 'role', `РЎРѕР·РґР°РЅР° СЂРѕР»СЊ В«${role.name}В»${actor ? ` В· СЃРѕР·РґР°Р»: ${actor.name}` : ''}`, {
        roleId: role.id,
        actor: actor?.name,
        actorId: actor?.id
      })
    })
    on(Events.GuildRoleDelete, async role => {
      const actor = await auditAuthor(role.guild, AuditLogEvent.RoleDelete, role.id)
      log('warn', 'role', `РЈРґР°Р»РµРЅР° СЂРѕР»СЊ В«${role.name}В»${actor ? ` В· СѓРґР°Р»РёР»: ${actor.name}` : ''}`, {
        roleId: role.id,
        actor: actor?.name,
        actorId: actor?.id
      })
      void securityWatch('roleDelete', role.guild, actor)
    })
    on(Events.GuildRoleUpdate, async (oldRole, newRole) => {
      if (!oldRole || !newRole || oldRole.name === newRole.name) return
      const actor = await auditAuthor(newRole.guild, AuditLogEvent.RoleUpdate, newRole.id)
      log('info', 'role', `Р РѕР»СЊ В«${oldRole.name}В» РїРµСЂРµРёРјРµРЅРѕРІР°РЅР° РІ В«${newRole.name}В»${actor ? ` В· РёР·РјРµРЅРёР»: ${actor.name}` : ''}`, {
        roleId: newRole.id,
        actor: actor?.name,
        actorId: actor?.id
      })
    })
    on(Events.GuildBanAdd, async ban => {
      const actor = await auditAuthor(ban.guild, AuditLogEvent.MemberBanAdd, ban.user?.id)
      log('warn', 'ban', `Р—Р°Р±Р°РЅРµРЅ: ${ban.user?.tag || ban.user?.id || '?'}${actor ? ` В· РјРѕРґРµСЂР°С‚РѕСЂ: ${actor.name}` : ''}`, {
        userId: ban.user?.id,
        actor: actor?.name,
        actorId: actor?.id
      })
      void securityWatch('ban', ban.guild, actor)
    })
    on(Events.GuildBanRemove, async ban => {
      const actor = await auditAuthor(ban.guild, AuditLogEvent.MemberBanRemove, ban.user?.id)
      log('info', 'ban', `Р Р°Р·Р±Р°РЅРµРЅ: ${ban.user?.tag || ban.user?.id || '?'}${actor ? ` В· РјРѕРґРµСЂР°С‚РѕСЂ: ${actor.name}` : ''}`, {
        userId: ban.user?.id,
        actor: actor?.name,
        actorId: actor?.id
      })
    })
    on(Events.MessageReactionAdd, (reaction, reactor) => {
      if (!reaction?.message?.guild) return
      if (reactor?.bot) return
      const author = reactor?.user?.tag || '?'
      const channel = reaction.message.channel?.name || '<РєР°РЅР°Р»>'
      const emoji = reaction.emoji?.name || reaction.emoji?.id || '?'
      log('info', 'message', `${author} РґРѕР±Р°РІРёР» СЂРµР°РєС†РёСЋ ${emoji} РІ #${channel}`, {
        channelId: reaction.message.channelId,
        messageId: reaction.message.id,
        emoji
      })
    })
    on(Events.MessageReactionRemove, (reaction, reactor) => {
      if (!reaction?.message?.guild) return
      if (reactor?.bot) return
      const author = reactor?.user?.tag || '?'
      const channel = reaction.message.channel?.name || '<РєР°РЅР°Р»>'
      const emoji = reaction.emoji?.name || reaction.emoji?.id || '?'
      log('info', 'message', `${author} СѓР±СЂР°Р» СЂРµР°РєС†РёСЋ ${emoji} РІ #${channel}`, {
        channelId: reaction.message.channelId,
        messageId: reaction.message.id,
        emoji
      })
    })
    on(Events.GuildUpdate, (oldGuild, newGuild) => {
      if (!oldGuild || !newGuild) return
      if (oldGuild.name !== newGuild.name) {
        log('info', 'guild', `РЎРµСЂРІРµСЂ РїРµСЂРµРёРјРµРЅРѕРІР°РЅ: В«${oldGuild.name}В» в†’ В«${newGuild.name}В»`, { guildId: newGuild.id })
      }
    })
    on(Events.GuildEmojiCreate, emoji => {
      log('info', 'role', `Р”РѕР±Р°РІР»РµРЅ СЌРјРѕРґР·Рё ${emoji.name}`, { emojiId: emoji.id })
    })
    on(Events.GuildEmojiDelete, emoji => {
      log('warn', 'role', `РЈРґР°Р»С‘РЅ СЌРјРѕРґР·Рё ${emoji.name}`, { emojiId: emoji.id })
    })
    on(Events.GuildEmojiUpdate, (oldEmoji, newEmoji) => {
      if (oldEmoji && newEmoji && oldEmoji.name !== newEmoji.name) {
        log('info', 'role', `Р­РјРѕРґР·Рё ${oldEmoji.name} РїРµСЂРµРёРјРµРЅРѕРІР°РЅ РІ ${newEmoji.name}`, { emojiId: newEmoji.id })
      }
    })

    on(Events.InteractionCreate, interaction => {
      handleInteraction(interaction).catch(async error => {
        console.error('Application interaction error:', error)
        log('error', 'interaction', String(error?.message || error))
        try {
          if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
            await interaction.reply({
              content: 'РќРµ СѓРґР°Р»РѕСЃСЊ РѕР±СЂР°Р±РѕС‚Р°С‚СЊ РґРµР№СЃС‚РІРёРµ. РџРѕРїСЂРѕР±СѓР№С‚Рµ РµС‰С‘ СЂР°Р·.',
              ephemeral: true
            })
          }
        } catch {}
      })
    })

    await client.login(token)
    errorText = ''
    starting = false
    push()
    await new Promise(resolve => setTimeout(resolve, 1200))
    if (client) {
      await client.guilds.fetch().catch(() => {})
      const guild = selectedGuildId ? client.guilds.cache.get(selectedGuildId) : null
      if (guild && guild.memberCount <= 1000) {
        await guild.members.fetch().catch(() => {})
      }
      if (guild) {
        await ensureApplyPanel(guild).catch(() => {})
        await ensureReportPanel(guild).catch(() => {})
        await ensureMyStatsPanel(guild).catch(() => {})
        await ensureActivityPanel(guild).catch(() => {})
        await ensurePremiumPanel(guild).catch(() => {})
        await syncDepartmentThreadsOwner(guild).catch(() => {})
      }
      startDigestScheduler()
      push()
    }
  } catch (error) {
    errorText = friendly(error?.message || error)
    starting = false
    await teardown()
    throw error
  } finally {
    starting = false
    push()
  }
}

async function stopBot() {
  await teardown()
  selectedGuildId = ''
  errorText = ''
  push()
}

async function restartBot() {
  await stopBot()
}

function selectGuild(id) {
  selectedGuildId = id
  push()
}

async function refreshMembers() {
  if (!client) return
  await client.guilds.fetch().catch(() => {})
  const guild = selectedGuildId ? client.guilds.cache.get(selectedGuildId) : null
  if (!guild) return push()
  await guild.members.fetch().catch(() => {})
  await guild.roles.fetch().catch(() => {})
  await guild.channels.fetch().catch(() => {})
  push()
}

async function toggleRole({ guildId, memberId, roleId, add }) {
  if (!client) throw new Error('Р‘РѕС‚ РЅРµ Р·Р°РїСѓС‰РµРЅ')
  const guild = client.guilds.cache.get(String(guildId)) || (await client.guilds.fetch(String(guildId)))
  if (!guild) throw new Error('РЎРµСЂРІРµСЂ РЅРµ РЅР°Р№РґРµРЅ')
  const member = guild.members.cache.get(String(memberId)) || (await guild.members.fetch(String(memberId)))
  if (!member) throw new Error('РЈС‡Р°СЃС‚РЅРёРє РЅРµ РЅР°Р№РґРµРЅ')
  const role = guild.roles.cache.get(String(roleId)) || (await guild.roles.fetch(String(roleId)))
  if (!role) throw new Error('Р РѕР»СЊ РЅРµ РЅР°Р№РґРµРЅР°')
  if (role.managed) throw new Error('Р­С‚РѕР№ СЂРѕР»СЊСЋ СѓРїСЂР°РІР»СЏРµС‚ РёРЅС‚РµРіСЂР°С†РёСЏ')
  if (add) await member.roles.add(role)
  else await member.roles.remove(role)
  log('info', 'role', `РЈС‡Р°СЃС‚РЅРёРєСѓ ${member.user?.tag || member.id} ${add ? 'РІС‹РґР°РЅР°' : 'СЃРЅСЏС‚Р°'} СЂРѕР»СЊ В«${role.name}В»`, { guildId: guild.id })
  push()
}

function applicationPanelEmbed() {
  return new EmbedBuilder()
    .setColor(0xff3052)
    .setTitle('РќР°Р±РѕСЂ РІ СЃРµРјСЊСЋ В«РњР°Р№СЃРєРёРµВ»')
    .setDescription(
      'РҐРѕС‡РµС€СЊ СЃС‚Р°С‚СЊ С‡Р°СЃС‚СЊСЋ СЃРµРјСЊРё? Р—Р°РїРѕР»РЅРё Р°РЅРєРµС‚Сѓ вЂ” СЂСѓРєРѕРІРѕРґСЃС‚РІРѕ СЂР°СЃСЃРјРѕС‚СЂРёС‚ РµС‘ Рё СЃРІСЏР¶РµС‚СЃСЏ СЃ С‚РѕР±РѕР№.\n\nРќР°Р¶РјРё РєРЅРѕРїРєСѓ РЅРёР¶Рµ, С‡С‚РѕР±С‹ РЅР°С‡Р°С‚СЊ.'
    )
    .setFooter({ text: 'FoxBot вЂў Р°РЅРєРµС‚С‹ РєР°РЅРґРёРґР°С‚РѕРІ' })
}

function applicationPanelRow() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('apply:start').setLabel('Р’СЃС‚СѓРїРёС‚СЊ Рє РЅР°Рј').setStyle(ButtonStyle.Primary)
  )
}

function reviewEmbed(application) {
  const embed = new EmbedBuilder()
    .setColor(applicationStatusColor(application.status))
    .setTitle('РђРЅРєРµС‚Р° РєР°РЅРґРёРґР°С‚Р°')
    .setDescription(`<@${application.userId}> В· **${application.displayName}**`)
    .addFields(
      application.answers.map((answer, index) => ({
        name: truncate(`${index + 1}. ${answer.label}`, 256),
        value: truncate(answer.value, 1024)
      }))
    )
    .addFields({
      name: 'РЎС‚Р°С‚СѓСЃ',
      value: applicationStatusLabel(application.status),
      inline: true
    })
    .setFooter({ text: `ID: ${application.id}` })
    .setTimestamp(new Date(application.createdAt))

  if (application.avatar) embed.setThumbnail(application.avatar)
  if (application.reviewedBy) {
    embed.addFields({
      name: 'Р Р°СЃСЃРјРѕС‚СЂРµР»',
      value: truncate(application.reviewedBy, 256),
      inline: true
    })
  }
  return embed
}

function reviewRow(application) {
  const disabled = application.status !== 'pending'
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`app:approve:${application.id}`)
      .setLabel('РћРґРѕР±СЂРёС‚СЊ')
      .setStyle(ButtonStyle.Success)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId(`app:reject:${application.id}`)
      .setLabel('РћС‚РєР»РѕРЅРёС‚СЊ')
      .setStyle(ButtonStyle.Danger)
      .setDisabled(disabled)
  )
}

async function ensureApplyPanel(guild, force = false) {
  const config = getConfig(guild)
  if (!config.applyChannelId) {
    return { ok: false, error: 'РќРµ РІС‹Р±СЂР°РЅ РєР°РЅР°Р» РґР»СЏ РєРЅРѕРїРєРё В«Р’СЃС‚СѓРїРёС‚СЊ Рє РЅР°РјВ».' }
  }

  const channel =
    guild.channels.cache.get(config.applyChannelId) ||
    (await guild.channels.fetch(config.applyChannelId).catch(() => null))
  if (!channel || !channel.isTextBased?.()) {
    return { ok: false, error: 'РљР°РЅР°Р» РґР»СЏ РєРЅРѕРїРєРё В«Р’СЃС‚СѓРїРёС‚СЊ Рє РЅР°РјВ» РЅРµ РЅР°Р№РґРµРЅ.' }
  }

  const store = getStore()
  const panel = store.panels[guild.id]
  if (panel && panel.channelId === channel.id) {
    const message = await channel.messages.fetch(panel.messageId).catch(() => null)
    if (message) {
      if (force) {
        await message.edit({ embeds: [applicationPanelEmbed()], components: [applicationPanelRow()] })
      }
      return { ok: true }
    }
  }

  const message = await channel.send({
    embeds: [applicationPanelEmbed()],
    components: [applicationPanelRow()]
  })
  store.panels[guild.id] = { channelId: channel.id, messageId: message.id }
  saveStore()
  return { ok: true }
}

async function sendReviewMessage(guild, application) {
  const config = getConfig(guild)
  const channelId = application.reviewChannelId || config.reviewChannelId
  if (!channelId) return null

  const channel =
    guild.channels.cache.get(channelId) || (await guild.channels.fetch(channelId).catch(() => null))
  if (!channel || !channel.isTextBased?.()) return null

  const message = await channel.send({
    embeds: [reviewEmbed(application)],
    components: [reviewRow(application)]
  })
  application.reviewChannelId = channel.id
  application.reviewMessageId = message.id
  saveStore()
  return message
}

async function updateReviewMessage(guild, application) {
  if (!application.reviewMessageId) return
  const channelId = application.reviewChannelId || getConfig(guild).reviewChannelId
  if (!channelId) return

  const channel =
    guild.channels.cache.get(channelId) || (await guild.channels.fetch(channelId).catch(() => null))
  if (!channel || !channel.isTextBased?.()) return

  const message = await channel.messages.fetch(application.reviewMessageId).catch(() => null)
  if (!message) return
  await message
    .edit({ embeds: [reviewEmbed(application)], components: [reviewRow(application)] })
    .catch(() => {})
}

const APPLICATION_STEP_SIZE = 5
const APPLICATION_SESSION_TTL = 20 * 60 * 1000

function pruneApplicationSessions() {
  const now = Date.now()
  for (const [id, session] of applicationSessions) {
    if (now - session.updatedAt > APPLICATION_SESSION_TTL) applicationSessions.delete(id)
  }
}

function questionsFor(guild) {
  const config = getConfig(guild)
  const questions = normalizeQuestions(config.questions || [])
  return questions.length ? questions : defaultQuestions()
}

function applicationStepCount(session) {
  return Math.max(1, Math.ceil(session.questions.length / APPLICATION_STEP_SIZE))
}

async function showApplicationModal(interaction, session) {
  const start = session.step * APPLICATION_STEP_SIZE
  const questions = session.questions.slice(start, start + APPLICATION_STEP_SIZE)
  const total = applicationStepCount(session)

  const modal = new ModalBuilder()
    .setCustomId(`apply:modal:${session.id}:${session.step}`)
    .setTitle(`РђРЅРєРµС‚Р° В· С€Р°Рі ${session.step + 1}/${total}`)

  for (const question of questions) {
    const input = new TextInputBuilder()
      .setCustomId(question.id)
      .setLabel(question.label.slice(0, 45))
      .setStyle(question.style === 'paragraph' ? TextInputStyle.Paragraph : TextInputStyle.Short)
      .setRequired(true)
      .setMaxLength(question.max || (question.style === 'paragraph' ? 500 : 100))
    modal.addComponents(new ActionRowBuilder().addComponents(input))
  }

  await interaction.showModal(modal)
}

async function startApplicationSession(interaction) {
  if (!interaction.guild) return
  pruneApplicationSessions()

  const questions = questionsFor(interaction.guild)
  if (!questions.length) {
    return interaction.reply({ content: 'Р’РѕРїСЂРѕСЃС‹ Р°РЅРєРµС‚С‹ РЅРµ РЅР°СЃС‚СЂРѕРµРЅС‹.', ephemeral: true })
  }

  const session = {
    id: crypto.randomUUID(),
    userId: interaction.user.id,
    guildId: interaction.guild.id,
    step: 0,
    answers: [],
    questions,
    updatedAt: Date.now()
  }

  applicationSessions.set(session.id, session)
  return showApplicationModal(interaction, session)
}

async function continueApplicationSession(interaction) {
  pruneApplicationSessions()
  const id = interaction.customId.split(':')[2]
  const session = applicationSessions.get(id)

  if (!session || session.userId !== interaction.user.id || session.guildId !== interaction.guild?.id) {
    return interaction.reply({
      content: 'Р¤РѕСЂРјР° СѓСЃС‚Р°СЂРµР»Р°. РќР°С‡РЅРёС‚Рµ Р·Р°РЅРѕРІРѕ РєРЅРѕРїРєРѕР№ В«Р’СЃС‚СѓРїРёС‚СЊ Рє РЅР°РјВ».',
      ephemeral: true
    })
  }

  if (session.step >= applicationStepCount(session)) {
    applicationSessions.delete(session.id)
    return interaction.reply({ content: 'Р¤РѕСЂРјР° СѓР¶Рµ Р·Р°РІРµСЂС€РµРЅР°. РќР°С‡РЅРёС‚Рµ Р·Р°РЅРѕРІРѕ.', ephemeral: true })
  }

  session.updatedAt = Date.now()
  return showApplicationModal(interaction, session)
}

async function handleApplicationSubmit(interaction) {
  if (!interaction.guild) return
  pruneApplicationSessions()

  const parts = interaction.customId.split(':')
  const session = applicationSessions.get(parts[2])
  if (!session || session.userId !== interaction.user.id || session.guildId !== interaction.guild.id) {
    return interaction.reply({
      content: 'Р¤РѕСЂРјР° СѓСЃС‚Р°СЂРµР»Р°. РќР°С‡РЅРёС‚Рµ Р·Р°РЅРѕРІРѕ РєРЅРѕРїРєРѕР№ В«Р’СЃС‚СѓРїРёС‚СЊ Рє РЅР°РјВ».',
      ephemeral: true
    })
  }

  const step = Number(parts[3])
  if (!Number.isInteger(step) || step !== session.step) {
    return interaction.reply({
      content: 'РЁР°Рі С„РѕСЂРјС‹ СѓСЃС‚Р°СЂРµР». РќР°С‡РЅРёС‚Рµ Р·Р°РЅРѕРІРѕ РєРЅРѕРїРєРѕР№ В«Р’СЃС‚СѓРїРёС‚СЊ Рє РЅР°РјВ».',
      ephemeral: true
    })
  }

  const start = step * APPLICATION_STEP_SIZE
  const questions = session.questions.slice(start, start + APPLICATION_STEP_SIZE)
  const answers = questions.map(question => ({
    label: question.label,
    value: interaction.fields.getTextInputValue(question.id).trim()
  }))

  await interaction.deferReply({ ephemeral: true })
  session.answers.push(...answers)
  session.updatedAt = Date.now()

  const total = applicationStepCount(session)
  if (step + 1 < total) {
    session.step = step + 1
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`apply:next:${session.id}`)
        .setLabel('РџСЂРѕРґРѕР»Р¶РёС‚СЊ')
        .setStyle(ButtonStyle.Primary)
    )
    return interaction.editReply({
      content: `РЁР°Рі ${step + 1} РёР· ${total} Р·Р°РїРѕР»РЅРµРЅ. РќР°Р¶РјРёС‚Рµ В«РџСЂРѕРґРѕР»Р¶РёС‚СЊВ», С‡С‚РѕР±С‹ РѕС‚РІРµС‚РёС‚СЊ РЅР° РѕСЃС‚Р°Р»СЊРЅС‹Рµ РІРѕРїСЂРѕСЃС‹.`,
      components: [row]
    })
  }

  applicationSessions.delete(session.id)
  return finalizeApplication(interaction, session)
}

async function finalizeApplication(interaction, session) {
  const guild = interaction.guild
  if (!guild) return interaction.editReply({ content: 'РЎРµСЂРІРµСЂ РЅРµ РЅР°Р№РґРµРЅ.' })

  const store = getStore()
  const list = store.applications[guild.id] || []
  if (list.some(application => application.userId === interaction.user.id && application.status === 'pending')) {
    return interaction.editReply({ content: 'РЈ РІР°СЃ СѓР¶Рµ РµСЃС‚СЊ Р°РЅРєРµС‚Р° РЅР° СЂР°СЃСЃРјРѕС‚СЂРµРЅРёРё. Р”РѕР¶РґРёС‚РµСЃСЊ СЂРµС€РµРЅРёСЏ.' })
  }

  const config = getConfig(guild)
  const application = {
    id: crypto.randomUUID(),
    guildId: guild.id,
    userId: interaction.user.id,
    username: interaction.user.username,
    displayName: interaction.member?.displayName || interaction.user.username,
    avatar: interaction.user.displayAvatarURL({ size: 128 }),
    answers: session.answers,
    status: 'pending',
    createdAt: new Date().toISOString(),
    reviewedAt: null,
    reviewedBy: null,
    reviewChannelId: config.reviewChannelId || null,
    reviewMessageId: null
  }

  list.push(application)
  store.applications[guild.id] = list
  saveStore()

  let sent = null
  try {
    sent = await sendReviewMessage(guild, application)
  } catch (error) {
    console.error('Failed to send application review:', error)
  }
  saveStore()
  push()

  if (!sent) {
    return interaction.editReply({
      content:
        'РђРЅРєРµС‚Р° СЃРѕС…СЂР°РЅРµРЅР°, РЅРѕ РѕС‚РїСЂР°РІРёС‚СЊ РµС‘ РІ РєР°РЅР°Р» РЅРµ СѓРґР°Р»РѕСЃСЊ. Р СѓРєРѕРІРѕРґСЃС‚РІРѕ СѓРІРёРґРёС‚ Р·Р°СЏРІРєСѓ РІ РїР°РЅРµР»Рё FoxBot.'
    })
  }

  return interaction.editReply({
    content: 'РђРЅРєРµС‚Р° РѕС‚РїСЂР°РІР»РµРЅР° РІ В«РђРЅРєРµС‚С‹ РєР°РЅРґРёРґР°С‚РѕРІВ». РћР¶РёРґР°Р№С‚Рµ СЂРµС€РµРЅРёСЏ.'
  })
}

async function handleReviewButton(interaction) {
  const allowed =
    interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ||
    interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)
  if (!allowed) {
    return interaction.reply({
      content: 'РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ РїСЂР°РІ РґР»СЏ СЂР°СЃСЃРјРѕС‚СЂРµРЅРёСЏ Р°РЅРєРµС‚.',
      ephemeral: true
    })
  }

  const approve = interaction.customId.startsWith('app:approve:')
  const id = interaction.customId.split(':')[2]
  await interaction.deferReply({ ephemeral: true })

  const result = await reviewApplication(id, approve, interaction.user.username)
  if (!result.ok) {
    return interaction.editReply({ content: result.error || 'РќРµ СѓРґР°Р»РѕСЃСЊ СЂР°СЃСЃРјРѕС‚СЂРµС‚СЊ Р°РЅРєРµС‚Сѓ.' })
  }

  return interaction.editReply({
    content: approve ? 'РђРЅРєРµС‚Р° РѕРґРѕР±СЂРµРЅР°, СЂРѕР»Рё РІС‹РґР°РЅС‹.' : 'РђРЅРєРµС‚Р° РѕС‚РєР»РѕРЅРµРЅР°.'
  })
}

async function reviewApplication(id, approve, reviewer = 'РџР°РЅРµР»СЊ FoxBot') {
  if (!client) return { ok: false, error: 'Р‘РѕС‚ РЅРµ Р·Р°РїСѓС‰РµРЅ.' }

  const store = getStore()
  let guild = null
  let application = null

  for (const [guildId, list] of Object.entries(store.applications)) {
    const found = list.find(item => item.id === id)
    if (found) {
      application = found
      guild = client.guilds.cache.get(guildId) || (await client.guilds.fetch(guildId).catch(() => null))
      break
    }
  }

  if (!application) return { ok: false, error: 'РђРЅРєРµС‚Р° РЅРµ РЅР°Р№РґРµРЅР°.' }
  if (!guild) return { ok: false, error: 'РЎРµСЂРІРµСЂ РЅРµ РЅР°Р№РґРµРЅ.' }
  if (application.status !== 'pending') return { ok: false, error: 'РђРЅРєРµС‚Р° СѓР¶Рµ СЂР°СЃСЃРјРѕС‚СЂРµРЅР°.' }

  if (approve) {
    const config = getConfig(guild)
    const roleIds = [...new Set((config.approveRoleIds || []).map(String))]
    if (!roleIds.length) {
      return { ok: false, error: 'Р’ РЅР°СЃС‚СЂРѕР№РєР°С… Р°РЅРєРµС‚ РЅРµ РІС‹Р±СЂР°РЅС‹ СЂРѕР»Рё РґР»СЏ РѕРґРѕР±СЂРµРЅРёСЏ.' }
    }

    const member = await guild.members.fetch(application.userId).catch(() => null)
    if (!member) return { ok: false, error: 'РљР°РЅРґРёРґР°С‚ РЅРµ РЅР°Р№РґРµРЅ РЅР° СЃРµСЂРІРµСЂРµ.' }

    const me = guild.members.me
    if (!me) return { ok: false, error: 'РќРµ СѓРґР°Р»РѕСЃСЊ РѕРїСЂРµРґРµР»РёС‚СЊ СЂРѕР»СЊ Р±РѕС‚Р°.' }

    const roles = roleIds.map(roleId => guild.roles.cache.get(roleId)).filter(Boolean)
    if (roles.length !== roleIds.length) {
      return { ok: false, error: 'РќРµРєРѕС‚РѕСЂС‹Рµ СЂРѕР»Рё РёР· РЅР°СЃС‚СЂРѕРµРє РЅРµ РЅР°Р№РґРµРЅС‹ РЅР° СЃРµСЂРІРµСЂРµ.' }
    }

    const blocked = roles.filter(role => role.managed || role.position >= me.roles.highest.position)
    if (blocked.length) {
      return {
        ok: false,
        error: `Р РѕР»СЊ FoxBot РЅРёР¶Рµ: ${blocked.map(role => role.name).join(', ')}. РџРѕРґРЅРёРјРёС‚Рµ СЂРѕР»СЊ Р±РѕС‚Р° РІС‹С€Рµ СЌС‚РёС… СЂРѕР»РµР№.`
      }
    }

    try {
      await member.roles.add(roles)
    } catch (error) {
      return { ok: false, error: friendly(error?.message || error) }
    }

    const answers = Array.isArray(application.answers) ? application.answers : []
    const pickAnswer = patterns =>
      answers.find(answer => patterns.some(pattern => pattern.test(String(answer?.label || ''))))
    const nickAnswer =
      pickAnswer([/С„РёРѕ|С„\.?\s*Рё\.?\s*Рѕ/i]) ||
      pickAnswer([/РЅРёРєРЅРµР№Рј|РёРіСЂРѕРІРѕР№\s+РЅРёРє/i]) ||
      pickAnswer([/РЅРёРє/i]) ||
      pickAnswer([/РёРјСЏ/i])
    const cleanNick = String(nickAnswer?.value || '').replace(/\s+/g, ' ').trim()
    if (cleanNick) {
      if (me.permissions.has(PermissionFlagsBits.ManageNicknames)) {
        const nickname = `[ 1 ] ${cleanNick}`.slice(0, 32)
        try {
          await member.setNickname(nickname)
          log('info', 'application', `РќРёРє РёР·РјРµРЅС‘РЅ: ${nickname}`, {
            memberId: member.id,
            guildId: guild.id
          })
        } catch (error) {
          log('warn', 'application', `РќРµ СѓРґР°Р»РѕСЃСЊ РёР·РјРµРЅРёС‚СЊ РЅРёРє ${application.username || application.userId}`, {
            error: String(error?.message || error),
            guildId: guild.id
          })
        }
      } else {
        log('warn', 'application', 'РќРµС‚ РїСЂР°РІР° В«РЈРїСЂР°РІР»СЏС‚СЊ РЅРёРєРЅРµР№РјР°РјРёВ» вЂ” РЅРёРє РЅРµ РёР·РјРµРЅС‘РЅ', { guildId: guild.id })
      }
    }

    const dm = normalizeApproveDm(config.approveDm)
    await sendApprovalDM(guild, member, application, cleanNick, dm)
  }

  application.status = approve ? 'approved' : 'rejected'
  application.reviewedAt = new Date().toISOString()
  application.reviewedBy = reviewer
  saveStore()
  log('info', 'application', `${approve ? 'РћРґРѕР±СЂРµРЅР°' : 'РћС‚РєР»РѕРЅРµРЅР°'} Р°РЅРєРµС‚Р° ${application.username || application.userId} (${id})`, { reviewer, guildId: application.guildId })
  await updateReviewMessage(guild, application).catch(() => {})
  push()

  return { ok: true }
}

async function handleInteraction(interaction) {
  if (!interaction.inGuild()) return

  const user = interaction.user?.tag || interaction.user?.username || '?'
  if (interaction.isButton()) {
    log('info', 'interaction', `РљРЅРѕРїРєР° (${user}): ${interaction.customId}`)
    if (interaction.customId === 'apply:start') return startApplicationSession(interaction)
    if (interaction.customId.startsWith('apply:next:')) return continueApplicationSession(interaction)
    if (interaction.customId === 'report:open') return openReportPicker(interaction)
    if (interaction.customId === 'hire:open') return showHireModal(interaction)
    if (interaction.customId.startsWith('dept:open:')) {
      return showDepartmentModal(interaction, String(interaction.customId).split(':')[2] || '')
    }
    if (interaction.customId.startsWith('dept:accept:')) return startDepartmentAccept(interaction)
    if (interaction.customId.startsWith('dept:reject:')) return rejectDepartment(interaction)
    if (interaction.customId === 'promo:open') return showPromotionModal(interaction)
    if (interaction.customId === 'mystats:open') return showMyStats(interaction)
    if (interaction.customId === 'activity:add') return showActivityPicker(interaction)
    if (interaction.customId === 'premium:calc') return showMyPremium(interaction)
    if (interaction.customId.startsWith('mystats:period:')) {
      return updateMyStats(interaction, interaction.customId.split(':')[2])
    }
    if (interaction.customId.startsWith('mystats:refresh:')) {
      return updateMyStats(interaction, interaction.customId.split(':')[2])
    }
    if (interaction.customId.startsWith('report:form:')) {
      const event = reportEventByKey(interaction.customId.split(':')[2])
      if (!event) {
        return interaction.reply({ content: 'РЎРѕР±С‹С‚РёРµ РЅРµ РЅР°Р№РґРµРЅРѕ. РџРѕРїСЂРѕР±СѓР№ РµС‰С‘ СЂР°Р·.', ephemeral: true })
      }
      return showReportModal(interaction, event)
    }
    if (interaction.customId.startsWith('app:approve:') || interaction.customId.startsWith('app:reject:')) {
      return handleReviewButton(interaction)
    }
  }

  if (interaction.isStringSelectMenu() && interaction.customId.startsWith('report:pick:')) {
    log('info', 'interaction', `Р’С‹Р±РѕСЂ СЃРѕР±С‹С‚РёСЏ (${user}): ${interaction.values?.[0] || ''}`)
    return handleReportSelect(interaction)
  }

  if (interaction.isStringSelectMenu() && interaction.customId === 'activity:pick') {
    log('info', 'interaction', `Р’С‹Р±РѕСЂ Р°РєС‚РёРІРЅРѕСЃС‚Рё (${user}): ${interaction.values?.[0] || ''}`)
    return showActivityModal(interaction, interaction.values?.[0] || '')
  }

  if (interaction.isStringSelectMenu() && interaction.customId.startsWith('dept:roles:')) {
    const [, , deptKey = '', applicantId = ''] = String(interaction.customId).split(':')
    return applyDepartmentRoles(interaction, deptKey, applicantId, interaction.values || [])
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('apply:modal:')) {
    log('info', 'interaction', `РћС‚РїСЂР°РІР»РµРЅР° Р°РЅРєРµС‚Р° (${user})`)
    return handleApplicationSubmit(interaction)
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('report:modal:')) {
    log('info', 'interaction', `РћС‚РїСЂР°РІР»РµРЅ РѕС‚С‡С‘С‚ (${user})`)
    return handleReportSubmit(interaction)
  }

  if (interaction.isModalSubmit() && interaction.customId === 'hire:modal') {
    log('info', 'interaction', `РљР°РґСЂРѕРІС‹Р№ Р°СѓРґРёС‚: РѕС‚С‡С‘С‚ (${user})`)
    return handleHireSubmit(interaction)
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('dept:modal:')) {
    log('info', 'interaction', `Р—Р°СЏРІРєР° РІ РѕС‚РґРµР» (${user})`)
    return handleDepartmentSubmit(interaction)
  }

  if (interaction.isModalSubmit() && interaction.customId === 'promo:modal') {
    log('info', 'interaction', `Р—Р°СЏРІРєР° РЅР° РїРѕРІС‹С€РµРЅРёРµ (${user})`)
    return handlePromotionSubmit(interaction)
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('activity:modal:')) {
    log('info', 'interaction', `РђРєС‚РёРІРЅРѕСЃС‚СЊ (${user}): ${interaction.customId.split(':')[2] || ''}`)
    return handleActivitySubmit(interaction)
  }
}

async function saveApplicationConfig(input) {
  const guild = currentGuild()
  if (!guild) return { ok: false, error: 'РЎРµСЂРІРµСЂ РЅРµ РІС‹Р±СЂР°РЅ.' }

  const applyChannelId = String(input?.applyChannelId || '')
  const reviewChannelId = String(input?.reviewChannelId || '')
  const approveRoleIds = [
    ...new Set((Array.isArray(input?.approveRoleIds) ? input.approveRoleIds : []).map(String))
  ]

  if (!applyChannelId || !reviewChannelId) {
    return { ok: false, error: 'Р’С‹Р±РµСЂРёС‚Рµ РѕР±Р° РєР°РЅР°Р»Р°.' }
  }

  for (const [label, channelId] of [
    ['РєРЅРѕРїРєРё', applyChannelId],
    ['Р°РЅРєРµС‚', reviewChannelId]
  ]) {
    const channel =
      guild.channels.cache.get(channelId) || (await guild.channels.fetch(channelId).catch(() => null))
    if (!channel || !channel.isTextBased?.()) {
      return { ok: false, error: `РљР°РЅР°Р» ${label} РЅРµ РЅР°Р№РґРµРЅ РёР»Рё РЅРµ СЏРІР»СЏРµС‚СЃСЏ С‚РµРєСЃС‚РѕРІС‹Рј.` }
    }
  }

  const validRoleIds = approveRoleIds.filter(roleId => guild.roles.cache.has(roleId))
  if (validRoleIds.length !== approveRoleIds.length) {
    return { ok: false, error: 'РќРµРєРѕС‚РѕСЂС‹Рµ РІС‹Р±СЂР°РЅРЅС‹Рµ СЂРѕР»Рё РЅРµ РЅР°Р№РґРµРЅС‹ РЅР° СЃРµСЂРІРµСЂРµ.' }
  }

  const questions = normalizeQuestions(input?.questions)
  if (!questions.length) {
    return { ok: false, error: 'Р”РѕР±Р°РІСЊС‚Рµ С…РѕС‚СЏ Р±С‹ РѕРґРёРЅ РІРѕРїСЂРѕСЃ Р°РЅРєРµС‚С‹.' }
  }

  const store = getStore()
  store.configs[guild.id] = {
    applyChannelId,
    reviewChannelId,
    approveRoleIds: validRoleIds,
    approveDm: normalizeApproveDm(input?.approveDm),
    questions
  }
  saveStore()
  push()
  return { ok: true }
}

function fillDmPlaceholders(text, { nick, guild }) {
  const name = String(nick || '').trim()
  return String(text || '')
    .replace(/\{С„РёРѕ\}/gi, name)
    .replace(/\{РЅРёРє(?:РЅРµР№Рј)?\}/gi, name)
    .replace(/\{СЃРµСЂРІРµСЂ\}/gi, guild?.name || '')
}

function splitDmText(text, size = 1900) {
  const value = String(text || '').trim() || 'РђРЅРєРµС‚Р° РѕРґРѕР±СЂРµРЅР°.'
  const chunks = []
  let rest = value
  while (rest.length > size) {
    let cut = rest.lastIndexOf('\n', size)
    if (cut < size * 0.5) cut = size
    chunks.push(rest.slice(0, cut))
    rest = rest.slice(cut).replace(/^\n/, '')
  }
  chunks.push(rest)
  return chunks
}

async function sendApprovalDM(guild, member, application, nick, dm) {
  if (!dm?.enabled) return
  const user = member?.user
  if (!user) return
  const text = fillDmPlaceholders(dm.text, { nick, guild })
  const text2 = fillDmPlaceholders(dm.text2 || '', { nick, guild }).trim()
  const buildFiles = list =>
    (list || []).map(
      (item, index) => new AttachmentBuilder(Buffer.from(item.data, 'base64'), { name: item.name || `image-${index + 1}.png` })
    )
  const files = buildFiles(dm.images)
  const files2 = buildFiles(dm.images2)
  try {
    if (dm.mode === 'embed') {
      const embed = new EmbedBuilder()
        .setColor(normalizeHexColor(dm.color))
        .setDescription(text || 'РђРЅРєРµС‚Р° РѕРґРѕР±СЂРµРЅР°.')
      if (dm.title) embed.setTitle(dm.title)
      if (files.length) embed.setImage(`attachment://${files[0].name}`)
      await user.send({ embeds: [embed], files })
      if (text2) {
        const embed2 = new EmbedBuilder()
          .setColor(normalizeHexColor(dm.color))
          .setDescription(text2)
        if (files2.length) embed2.setImage(`attachment://${files2[0].name}`)
        await user.send({ embeds: [embed2], files: files2 })
      }
    } else {
      const chunks = splitDmText(text)
      for (let index = 0; index < chunks.length; index += 1) {
        if (index === 0 && files.length) {
          await user.send({ content: chunks[index], files })
        } else {
          await user.send(chunks[index])
        }
      }
      if (text2) {
        const chunks2 = splitDmText(text2)
        for (let index = 0; index < chunks2.length; index += 1) {
          if (index === 0 && files2.length) {
            await user.send({ content: chunks2[index], files: files2 })
          } else {
            await user.send(chunks2[index])
          }
        }
      }
    }
    log('info', 'application', `РћС‚РїСЂР°РІР»РµРЅРѕ Р›РЎ: ${application.username || application.userId}`, {
      guildId: guild.id,
      memberId: member.id
    })
  } catch (error) {
    log('warn', 'application', `РќРµ СѓРґР°Р»РѕСЃСЊ РѕС‚РїСЂР°РІРёС‚СЊ Р›РЎ ${application.username || application.userId} вЂ” ${friendly(error?.message || error)}`, {
      guildId: guild.id
    })
  }
}

async function publishApplicationPanel() {
  const guild = currentGuild()
  if (!guild) return { ok: false, error: 'РЎРµСЂРІРµСЂ РЅРµ РІС‹Р±СЂР°РЅ.' }
  try {
    const result = await ensureApplyPanel(guild, true)
    if (result.ok) push()
    return result
  } catch (error) {
    return { ok: false, error: friendly(error?.message || error) }
  }
}

function reportEventByKey(key) {
  return REPORT_EVENTS.find(event => event.key === key) || null
}

function reportPanelEmbed() {
  return new EmbedBuilder()
    .setColor(0x2ecc71)
    .setTitle('РћС‚С‡С‘С‚С‹ Рѕ СЃРѕР±С‹С‚РёСЏС…')
    .setDescription(
      'Р’С‹Р±РµСЂРё СЃРѕР±С‹С‚РёРµ, СѓРєР°Р¶Рё РІСЂРµРјСЏ СЃ СЃРєСЂРёРЅС€РѕС‚Р° Рё РїСЂРёР»РѕР¶Рё СЃРєСЂРёРЅС€РѕС‚ СѓС‡Р°СЃС‚РёСЏ. РЎРєСЂРёРЅС€РѕС‚ СѓСЃРїРµС…Р° РЅСѓР¶РµРЅ С‚РѕР»СЊРєРѕ РµСЃР»Рё СѓС‡Р°СЃС‚РёРµ Р±С‹Р»Рѕ СѓСЃРїРµС€РЅС‹Рј вЂ” С„Р°Р№Р»С‹ РјРѕР¶РЅРѕ РїСЂРѕСЃС‚Рѕ РїРµСЂРµС‚Р°С‰РёС‚СЊ РІ С„РѕСЂРјСѓ.\n\nРќР°Р¶РјРё РєРЅРѕРїРєСѓ РЅРёР¶Рµ, С‡С‚РѕР±С‹ РѕСЃС‚Р°РІРёС‚СЊ РѕС‚С‡С‘С‚.'
    )
    .setFooter({ text: 'FoxBot вЂў Р°СЂС…РёРІ РѕС‚С‡С‘С‚РѕРІ' })
}

function reportPanelRow() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('report:open').setLabel('РћСЃС‚Р°РІРёС‚СЊ РѕС‚С‡С‘С‚').setStyle(ButtonStyle.Primary)
  )
}

async function ensureReportPanel(guild, force = false) {
  const channel =
    guild.channels.cache.get(REPORT_CHANNEL_ID) ||
    (await guild.channels.fetch(REPORT_CHANNEL_ID).catch(() => null))
  if (!channel || !channel.isTextBased?.()) {
    return { ok: false, error: 'РљР°РЅР°Р» В«РћС‚С‡С‘С‚С‹ Рѕ СЃРѕР±С‹С‚РёСЏС…В» РЅРµ РЅР°Р№РґРµРЅ.' }
  }

  const store = getReportStore()
  const panel = store.panels[guild.id]
  if (panel && panel.channelId === channel.id) {
    const message = await channel.messages.fetch(panel.messageId).catch(() => null)
    if (message) {
      if (force) {
        await message.edit(applyPanelDesign('reports', { embeds: [reportPanelEmbed()], components: [reportPanelRow()] }))
      }
      return { ok: true }
    }
  }

  const message = await channel.send({
    embeds: [reportPanelEmbed()],
    components: [reportPanelRow()]
  })
  store.panels[guild.id] = { channelId: channel.id, messageId: message.id }
  saveReportStore()
  return { ok: true }
}

function reportSelectRows(selectedKey = '') {
  return [
    ['family', 'РЎРµРјСЊСЏ, Р·Р°С…РІР°С‚С‹, РЅР°Р»С‘С‚С‹'],
    ['events', 'Р’РѕР№РЅС‹ Рё СЃРѕР±С‹С‚РёСЏ']
  ].map(([group, placeholder]) => {
    const options = REPORT_EVENTS.filter(event => event.group === group).map(event => ({
      label: event.label,
      value: event.key,
      default: event.key === selectedKey
    }))
    return new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`report:pick:${group}`)
        .setPlaceholder(placeholder)
        .addOptions(options)
    )
  })
}

async function openReportPicker(interaction) {
  await interaction.reply({
    content: 'Р’С‹Р±РµСЂРё СЃРѕР±С‹С‚РёРµ РёР· СЃРїРёСЃРєР°:',
    components: reportSelectRows(),
    ephemeral: true
  })
}

async function handleReportSelect(interaction) {
  const event = reportEventByKey(interaction.values[0])
  if (!event) {
    return interaction.update({ content: 'РЎРѕР±С‹С‚РёРµ РЅРµ РЅР°Р№РґРµРЅРѕ. РџРѕРїСЂРѕР±СѓР№ РµС‰С‘ СЂР°Р·.', components: [] })
  }

  const rows = reportSelectRows(event.key)
  rows.push(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`report:form:${event.key}`)
        .setLabel('Р—Р°РїРѕР»РЅРёС‚СЊ РѕС‚С‡С‘С‚')
        .setStyle(ButtonStyle.Primary)
    )
  )

  await interaction.update({
    content: `Р’С‹Р±СЂР°РЅРѕ: **${event.name}**`,
    components: rows
  })
}

async function showReportModal(interaction, event) {
  const modal = new ModalBuilder()
    .setCustomId(`report:modal:${event.key}`)
    .setTitle('РћС‚С‡С‘С‚ Рѕ СЃРѕР±С‹С‚РёРё')

  modal.addComponents(
    new LabelBuilder()
      .setLabel('РќР°РёРјРµРЅРѕРІР°РЅРёРµ СЃРѕР±С‹С‚РёСЏ')
      .setTextInputComponent(
        new TextInputBuilder()
          .setCustomId('event')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(200)
          .setValue(event.name)
      ),
    new LabelBuilder()
      .setLabel('Р’СЂРµРјСЏ РїРѕ СЃРєСЂРёРЅС€РѕС‚Сѓ (Р§Р§:РњРњ)')
      .setDescription('Р•РґРёРЅС‹Р№ С„РѕСЂРјР°С‚: 21:30')
      .setTextInputComponent(
        new TextInputBuilder()
          .setCustomId('time')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(5)
          .setPlaceholder('21:30')
      ),
    new LabelBuilder()
      .setLabel('РЎРєСЂРёРЅС€РѕС‚ СѓС‡Р°СЃС‚РёСЏ')
      .setDescription('РџРµСЂРµС‚Р°С‰Рё РёР·РѕР±СЂР°Р¶РµРЅРёРµ РІ СЌС‚Рѕ РїРѕР»Рµ')
      .setFileUploadComponent(
        new FileUploadBuilder()
          .setCustomId('participation')
          .setMinValues(1)
          .setMaxValues(1)
          .setRequired(true)
          .setFileTypes('image')
      ),
    new LabelBuilder()
      .setLabel('РЎРєСЂРёРЅС€РѕС‚ СѓСЃРїРµС€РЅРѕРіРѕ СѓС‡Р°СЃС‚РёСЏ')
      .setDescription('РќРµРѕР±СЏР·Р°С‚РµР»СЊРЅРѕ: РµСЃР»Рё СѓС‡Р°СЃС‚РёРµ Р±С‹Р»Рѕ РЅРµСѓСЃРїРµС€РЅС‹Рј')
      .setFileUploadComponent(
        new FileUploadBuilder()
          .setCustomId('success')
          .setMinValues(0)
          .setMaxValues(1)
          .setRequired(false)
          .setFileTypes('image')
      )
  )

  await interaction.showModal(modal)
}

async function downloadUploadedFile(attachment, name) {
  if (!attachment?.url) throw new Error('Р¤Р°Р№Р» РЅРµ РЅР°Р№РґРµРЅ.')
  const response = await fetch(attachment.url)
  if (!response.ok) throw new Error(`РќРµ СѓРґР°Р»РѕСЃСЊ СЃРєР°С‡Р°С‚СЊ С„Р°Р№Р» (${response.status}).`)
  const buffer = Buffer.from(await response.arrayBuffer())
  if (buffer.length > 24 * 1024 * 1024) throw new Error('Р¤Р°Р№Р» Р±РѕР»СЊС€Рµ 24 РњР‘.')
  return new AttachmentBuilder(buffer, { name })
}

async function sendReportToArchive(guild, report, files = []) {
  const channel =
    guild.channels.cache.get(REPORT_ARCHIVE_CHANNEL_ID) ||
    (await guild.channels.fetch(REPORT_ARCHIVE_CHANNEL_ID).catch(() => null))
  if (!channel || !channel.isTextBased?.()) return null

  let message = null
  if (files.length) {
    message = await channel.send({ files })
    const attachments = [...message.attachments.values()]
    const participation = attachments.find(item => item.name === files[0]?.name) || attachments[0]
    if (participation) report.participationUrl = participation.url
    if (files[1]) {
      const success = attachments.find(item => item.name === files[1].name) || attachments[1]
      if (success) report.successUrl = success.url
    }
  }

  const fields = [
    { name: '1. РќР°РёРјРµРЅРѕРІР°РЅРёРµ СЃРѕР±С‹С‚РёСЏ', value: truncate(reportLabel(report), 1024) },
    { name: '2. Р’СЂРµРјСЏ РїСЂРѕРІРµРґРµРЅРёСЏ', value: truncate(report.time, 1024) },
    {
      name: '3. РЎРєСЂРёРЅС€РѕС‚ СѓС‡Р°СЃС‚РёСЏ',
      value: report.participationUrl ? `[РћС‚РєСЂС‹С‚СЊ СЃРєСЂРёРЅС€РѕС‚](${report.participationUrl})` : 'РќРµ РїСЂРёР»РѕР¶РµРЅ'
    }
  ]
  if (report.successUrl) {
    fields.push({
      name: '4. РЎРєСЂРёРЅС€РѕС‚ СѓСЃРїРµС€РЅРѕРіРѕ СѓС‡Р°СЃС‚РёСЏ',
      value: `[РћС‚РєСЂС‹С‚СЊ СЃРєСЂРёРЅС€РѕС‚](${report.successUrl})`
    })
  }

  const embed = new EmbedBuilder()
    .setColor(0x2ecc71)
    .setTitle('РћС‚С‡С‘С‚ Рѕ СЃРѕР±С‹С‚РёРё')
    .setDescription(`<@${report.userId}> В· **${report.displayName}**`)
    .addFields(fields)
    .setFooter({ text: `ID: ${report.id}` })
    .setTimestamp(new Date(report.createdAt))

  if (message) {
    await message.edit({ embeds: [embed] })
  } else {
    message = await channel.send({ embeds: [embed] })
  }

  report.channelId = channel.id
  report.messageId = message.id
  saveReportStore()
  return message
}

function normalizeReportTime(value) {
  const text = String(value || '').trim()
  if (!text) return ''
  const match = /^(\d{1,2})\s*[:.\-\s]?\s*(\d{2})$/.exec(text) || /^(\d{1,2})$/.exec(text)
  if (!match) return ''
  const hours = Number(match[1])
  const minutes = match[2] !== undefined ? Number(match[2]) : 0
  if (!Number.isInteger(hours) || hours < 0 || hours > 23) return ''
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > 59) return ''
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

async function handleReportSubmit(interaction) {
  const key = interaction.customId.split(':')[2]
  const event = reportEventByKey(key)
  const eventName = interaction.fields.getTextInputValue('event').trim()
  const time = normalizeReportTime(interaction.fields.getTextInputValue('time'))
  if (!time) {
    return interaction.reply({
      content: 'РЈРєР°Р¶РёС‚Рµ РІСЂРµРјСЏ РІ С„РѕСЂРјР°С‚Рµ Р§Р§:РњРњ, РЅР°РїСЂРёРјРµСЂ 21:30.',
      ephemeral: true
    })
  }
  const participationFile = interaction.fields.getUploadedFiles('participation')?.first()
  const successFile = interaction.fields.getUploadedFiles('success')?.first()

  if (!participationFile) {
    return interaction.reply({
      content: 'РџСЂРёРєСЂРµРїРё СЃРєСЂРёРЅС€РѕС‚ СѓС‡Р°СЃС‚РёСЏ.',
      ephemeral: true
    })
  }

  if (
    !String(participationFile.contentType || '').startsWith('image/') ||
    (successFile && !String(successFile.contentType || '').startsWith('image/'))
  ) {
    return interaction.reply({
      content: 'РњРѕР¶РЅРѕ РїСЂРёРєСЂРµРїР»СЏС‚СЊ С‚РѕР»СЊРєРѕ РёР·РѕР±СЂР°Р¶РµРЅРёСЏ.',
      ephemeral: true
    })
  }

  await interaction.deferReply({ ephemeral: true })
  const guild = interaction.guild
  if (!guild) return interaction.editReply({ content: 'РЎРµСЂРІРµСЂ РЅРµ РЅР°Р№РґРµРЅ.' })

  const todayKey = moscowParts(new Date()).dateKey
  const eventKey = event?.key || key
  const duplicate = reportsFor(guild.id).find(report => {
    if (String(report.eventKey) !== String(eventKey)) return false
    if (moscowParts(report.createdAt).dateKey !== todayKey) return false
    return normalizeReportTime(report.time) === time
  })
  if (duplicate) {
    log('info', 'report', `РћС‚РєР»РѕРЅС‘РЅ РґСѓР±Р»СЊ: ${eventKey} ${time} В· ${interaction.user.tag || interaction.user.username}`, {
      guildId: guild.id,
      duplicateId: duplicate.id
    })
    return interaction.editReply({
      content: 'РћС‚С‡РµС‚ Рѕ РґР°РЅРЅРѕРј СЃРѕР±С‹С‚РёРё СѓР¶Рµ РѕС‚РїСЂР°РІР»РµРЅ. Р–РґРµРј РѕС‚ С‚РµР±СЏ РЅРѕРІС‹С… РѕС‚С‡РµС‚РѕРІ!'
    })
  }

  const report = {
    id: crypto.randomUUID(),
    guildId: guild.id,
    eventKey: event?.key || key,
    eventName: eventName || event?.name || 'РЎРѕР±С‹С‚РёРµ',
    time,
    participationUrl: participationFile.url,
    successUrl: successFile?.url || '',
    userId: interaction.user.id,
    username: interaction.user.username,
    displayName: interaction.member?.displayName || interaction.user.username,
    avatar: interaction.user.displayAvatarURL({ size: 128 }),
    createdAt: new Date().toISOString(),
    channelId: REPORT_ARCHIVE_CHANNEL_ID,
    messageId: null
  }

  const store = getReportStore()
  const list = store.reports[guild.id] || []
  list.push(report)
  store.reports[guild.id] = list
  saveReportStore()

  const extension = name => path.extname(name || '') || '.png'
  const files = []
  try {
    const downloads = [
      downloadUploadedFile(
        participationFile,
        `participation-${report.id.slice(0, 8)}${extension(participationFile.name)}`
      )
    ]
    if (successFile) {
      downloads.push(
        downloadUploadedFile(
          successFile,
          `success-${report.id.slice(0, 8)}${extension(successFile.name)}`
        )
      )
    }
    files.push(...(await Promise.all(downloads)))
  } catch (error) {
    console.error('Failed to copy report screenshots:', error)
  }

  let sent = null
  try {
    sent = await sendReportToArchive(guild, report, files)
  } catch (error) {
    console.error('Failed to send report:', error)
  }
  saveReportStore()
  push()

  if (!sent) {
    return interaction.editReply({
      content: 'РћС‚С‡С‘С‚ СЃРѕС…СЂР°РЅС‘РЅ, РЅРѕ РѕС‚РїСЂР°РІРёС‚СЊ РµРіРѕ РІ В«РђСЂС…РёРІ РѕС‚С‡С‘С‚РѕРІВ» РЅРµ СѓРґР°Р»РѕСЃСЊ. РџСЂРѕРІРµСЂСЊ РґРѕСЃС‚СѓРї Р±РѕС‚Р° Рє РєР°РЅР°Р»Сѓ.'
    })
  }

  return interaction.editReply({ content: 'РћС‚С‡С‘С‚ РѕС‚РїСЂР°РІР»РµРЅ РІ В«РђСЂС…РёРІ РѕС‚С‡С‘С‚РѕРІВ».' })
}

async function publishReportPanel() {
  const guild = currentGuild()
  if (!guild) return { ok: false, error: 'РЎРµСЂРІРµСЂ РЅРµ РІС‹Р±СЂР°РЅ.' }
  try {
    const result = await ensureReportPanel(guild, true)
    if (result.ok) push()
    return result
  } catch (error) {
    return { ok: false, error: friendly(error?.message || error) }
  }
}

async function sendAnnouncement({ channelId, text, imageUrls = [], mode = 'text', title = '', color, roleIds = [] } = {}) {
  if (!client?.isReady()) return { ok: false, error: 'Р‘РѕС‚ РЅРµ Р·Р°РїСѓС‰РµРЅ.' }
  const guild = currentGuild()
  if (!guild) return { ok: false, error: 'РЎРµСЂРІРµСЂ РЅРµ РІС‹Р±СЂР°РЅ.' }

  let channel = null
  if (channelId) {
    channel = guild.channels.cache.get(String(channelId)) ||
      (await guild.channels.fetch(String(channelId)).catch(() => null))
  }
  if (!channel) {
    channel = findTextChannel(guild, /РѕР±СЉСЏРІР»|РІР°Р¶РЅ|РЅРѕРІРѕСЃС‚|announce/i)
  }
  if (!channel || !channel.isTextBased?.()) {
    return { ok: false, error: 'РљР°РЅР°Р» РґР»СЏ РѕР±СЉСЏРІР»РµРЅРёР№ РЅРµ РЅР°Р№РґРµРЅ.' }
  }

  const content = String(text || '').trim()
  if (!content) return { ok: false, error: 'РўРµРєСЃС‚ РѕР±СЉСЏРІР»РµРЅРёСЏ РїСѓСЃС‚.' }
  const embedMode = String(mode) === 'embed'
  if (!embedMode && content.length > 2000) {
    return { ok: false, error: 'РЎР»РёС€РєРѕРј РґР»РёРЅРЅС‹Р№ С‚РµРєСЃС‚: РґР»СЏ РѕР±С‹С‡РЅРѕРіРѕ СЃРѕРѕР±С‰РµРЅРёСЏ Р»РёРјРёС‚ 2000 СЃРёРјРІРѕР»РѕРІ.' }
  }
  if (embedMode && content.length > 4000) {
    return { ok: false, error: 'РЎР»РёС€РєРѕРј РґР»РёРЅРЅС‹Р№ С‚РµРєСЃС‚: РґР»СЏ РѕР±СЉСЏРІР»РµРЅРёСЏ Р»РёРјРёС‚ 4000 СЃРёРјРІРѕР»РѕРІ.' }
  }

  const mentionIds = (Array.isArray(roleIds) ? roleIds : [])
    .map(id => String(id || '').trim())
    .filter(id => /^\d{5,}$/.test(id))
    .slice(0, 10)
  const mentionText = mentionIds.map(id => `<@&${id}>`).join(' ')
  const withMentions = mentionText ? `${content}\n\n${mentionText}` : content
  if (!embedMode && withMentions.length > 2000) {
    return { ok: false, error: 'РЎР»РёС€РєРѕРј РґР»РёРЅРЅС‹Р№ С‚РµРєСЃС‚ СЃ СѓРїРѕРјРёРЅР°РЅРёСЏРјРё: Р»РёРјРёС‚ 2000 СЃРёРјРІРѕР»РѕРІ.' }
  }
  if (embedMode && withMentions.length > 4000) {
    return { ok: false, error: 'РЎР»РёС€РєРѕРј РґР»РёРЅРЅС‹Р№ С‚РµРєСЃС‚ СЃ СѓРїРѕРјРёРЅР°РЅРёСЏРјРё: Р»РёРјРёС‚ 4000 СЃРёРјРІРѕР»РѕРІ.' }
  }

  const files = []
  const urls = Array.isArray(imageUrls) ? imageUrls.filter(Boolean).slice(0, 10) : []
  const attachImage = async (buffer, name) => {
    if (!buffer?.length || buffer.length > 24 * 1024 * 1024) return
    files.push(new AttachmentBuilder(buffer, { name: name || `announcement-${Date.now()}-${files.length}.png` }))
  }
  for (const item of urls) {
    if (item && typeof item === 'object' && item.data) {
      const buffer = Buffer.from(String(item.data), 'base64')
      await attachImage(buffer, item.name || `announcement-${Date.now()}-${files.length}.png`)
      continue
    }
    try {
      const response = await fetch(String(item))
      if (!response.ok) continue
      const buffer = Buffer.from(await response.arrayBuffer())
      await attachImage(buffer)
    } catch {
      continue
    }
  }

  const payload = {}
  if (embedMode) {
    const embed = new EmbedBuilder().setDescription(withMentions)
    const cleanTitle = String(title || '').trim()
    if (cleanTitle) embed.setTitle(cleanTitle.slice(0, 256))
    const parsed = Number(color)
    embed.setColor(Number.isFinite(parsed) && parsed >= 0 ? parsed : 0xff3052)
    if (files.length) embed.setImage(`attachment://${files[0].name}`)
    embed.setTimestamp()
    payload.embeds = [embed]
  } else {
    payload.content = withMentions
  }
  if (files.length) payload.files = files
  if (mentionIds.length) payload.allowedMentions = { parse: [], roles: mentionIds }
  const message = await channel.send(payload)

  log('info', 'interaction', `РћС‚РїСЂР°РІР»РµРЅРѕ РѕР±СЉСЏРІР»РµРЅРёРµ РІ #${channel.name} (${content.slice(0, 60).replace(/\n/g, ' ')})`, {
    channelId: channel.id,
    messageId: message.id,
    images: files.length,
    mode: embedMode ? 'embed' : 'text',
    roles: mentionIds.length,
    guildId: guild.id
  })
  push()
  return { ok: true, messageId: message.id, channelId: channel.id }
}

const DEFAULT_HIRE_FIELDS = [
  { id: 'recruiterNick', role: 'recruiter', label: 'Р’Р°С€ РёРіСЂРѕРІРѕР№ РЅРёРє', type: 'text', required: true, max: 100 },
  { id: 'hireeNick', role: 'hiree', label: 'РРіСЂРѕРІРѕР№ РЅРёРє РєРѕРіРѕ РїСЂРёРЅСЏР»Рё', type: 'text', required: true, max: 100 },
  { id: 'screenshot', role: 'file', label: 'РЎРєСЂРёРЅС€РѕС‚', type: 'file', required: true }
]

function normalizeHireFields(input) {
  const list = Array.isArray(input) ? input.slice(0, 5) : []
  const result = []
  for (const raw of list) {
    const role = ['recruiter', 'hiree', 'file', 'extra'].includes(raw?.role) ? raw.role : 'extra'
    const label = String(raw?.label || '').trim().slice(0, 45)
    if (!label) continue
    const item = {
      id: String(raw?.id || crypto.randomUUID()),
      role,
      label,
      type: role === 'file' ? 'file' : 'text',
      required: raw?.required !== false
    }
    if (item.type === 'text') item.max = Math.min(1000, Math.max(10, Number(raw?.max) || 100))
    result.push(item)
  }
  const hasRecruiter = result.some(item => item.role === 'recruiter')
  const hasHiree = result.some(item => item.role === 'hiree')
  const hasFile = result.some(item => item.role === 'file')
  const base = []
  if (!hasRecruiter) base.push({ ...DEFAULT_HIRE_FIELDS[0] })
  if (!hasHiree) base.push({ ...DEFAULT_HIRE_FIELDS[1] })
  if (!hasFile) base.push({ ...DEFAULT_HIRE_FIELDS[2] })
  const fields = [...base, ...result]
  return fields.length ? fields.slice(0, 5) : DEFAULT_HIRE_FIELDS.map(field => ({ ...field }))
}

function getHireConfig() {
  const meta = hires.getMeta()
  const fields = normalizeHireFields(Array.isArray(meta.fields) && meta.fields.length ? meta.fields : DEFAULT_HIRE_FIELDS)
  return { channelId: String(meta.panelChannelId || ''), fields }
}

async function saveHireConfig(input) {
  const guild = currentGuild()
  if (!guild) return { ok: false, error: 'РЎРµСЂРІРµСЂ РЅРµ РІС‹Р±СЂР°РЅ.' }
  const fields = normalizeHireFields(input?.fields)
  const channelId = String(input?.channelId || '')
  if (channelId) {
    const channel =
      guild.channels.cache.get(channelId) || (await guild.channels.fetch(channelId).catch(() => null))
    if (!channel || !channel.isTextBased?.()) {
      return { ok: false, error: 'Р’С‹Р±СЂР°РЅРЅС‹Р№ РєР°РЅР°Р» РЅРµ РЅР°Р№РґРµРЅ РёР»Рё РЅРµ СЏРІР»СЏРµС‚СЃСЏ С‚РµРєСЃС‚РѕРІС‹Рј.' }
    }
  }
  hires.setMeta({ fields, panelChannelId: channelId })
  return { ok: true, config: getHireConfig() }
}

function findHireAuditChannel(guild) {
  const config = getHireConfig()
  if (config.channelId) {
    const channel = guild.channels.cache.get(config.channelId)
    if (channel) return channel
  }
  return findTextChannel(guild, /РєР°РґСЂРѕРІ[^Р°-СЏС‘]*Р°СѓРґРёС‚|Р°СѓРґРёС‚[^Р°-СЏС‘]*РєР°РґСЂРѕРІ/i) || findTextChannel(guild, /Р°СѓРґРёС‚/i)
}

function hirePanelEmbed() {
  return new EmbedBuilder()
    .setColor(0x2ecc71)
    .setTitle('рџ§ѕ РљР°РґСЂРѕРІС‹Р№ Р°СѓРґРёС‚')
    .setDescription(
      'РќР°Р¶РјРёС‚Рµ РєРЅРѕРїРєСѓ РЅРёР¶Рµ, С‡С‚РѕР±С‹ РѕСЃС‚Р°РІРёС‚СЊ РѕС‚С‡С‘С‚ Рѕ РїСЂРёС‘РјРµ.\n\nР’Р°С€ Discord РѕРїСЂРµРґРµР»РёС‚СЃСЏ Р°РІС‚РѕРјР°С‚РёС‡РµСЃРєРё.'
    )
    .setFooter({ text: 'FoxBot вЂў РєР°РґСЂРѕРІС‹Р№ Р°СѓРґРёС‚' })
}

function hirePanelRow() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('hire:open').setLabel('РћСЃС‚Р°РІРёС‚СЊ РѕС‚С‡С‘С‚').setStyle(ButtonStyle.Primary)
  )
}

async function ensureHirePanel(guild, force = false) {
  const channel = findHireAuditChannel(guild)
  if (!channel || !channel.isTextBased?.()) {
    return { ok: false, error: 'РљР°РЅР°Р» В«РєР°РґСЂРѕРІС‹Р№-Р°СѓРґРёС‚В» РЅРµ РЅР°Р№РґРµРЅ.' }
  }
  const meta = hires.getMeta()
  const panel = meta.panel
  if (panel && panel.channelId === channel.id) {
    const message = await channel.messages.fetch(panel.messageId).catch(() => null)
    if (message) {
      if (force) {
        await message.edit(applyPanelDesign('hires', { embeds: [hirePanelEmbed()], components: [hirePanelRow()] }))
      }
      return { ok: true, channelId: channel.id }
    }
  }
  const message = await channel.send(applyPanelDesign('hires', { embeds: [hirePanelEmbed()], components: [hirePanelRow()] }))
  hires.setMeta({ panel: { channelId: channel.id, messageId: message.id } })
  return { ok: true, channelId: channel.id }
}

async function publishHirePanel() {
  const guild = currentGuild()
  if (!guild) return { ok: false, error: 'РЎРµСЂРІРµСЂ РЅРµ РІС‹Р±СЂР°РЅ.' }
  try {
    const result = await ensureHirePanel(guild, true)
    if (result.ok) push()
    return result
  } catch (error) {
    return { ok: false, error: friendly(error?.message || error) }
  }
}

async function showHireModal(interaction) {
  const config = getHireConfig()
  const modal = new ModalBuilder().setCustomId('hire:modal').setTitle('РљР°РґСЂРѕРІС‹Р№ Р°СѓРґРёС‚')
  let texts = 0
  let files = 0
  for (const field of config.fields) {
    if (field.type === 'file') {
      if (files >= 1) continue
      files++
      modal.addComponents(
        new LabelBuilder()
          .setLabel(field.label.slice(0, 45))
          .setDescription('РџРµСЂРµС‚Р°С‰РёС‚Рµ РёР·РѕР±СЂР°Р¶РµРЅРёРµ РІ СЌС‚Рѕ РїРѕР»Рµ')
          .setFileUploadComponent(
            new FileUploadBuilder()
              .setCustomId(field.id)
              .setMinValues(field.required ? 1 : 0)
              .setMaxValues(1)
              .setRequired(Boolean(field.required))
              .setFileTypes('image')
          )
      )
      continue
    }
    if (texts >= 4) continue
    texts++
    modal.addComponents(
      new LabelBuilder()
        .setLabel(field.label.slice(0, 45))
        .setTextInputComponent(
          new TextInputBuilder()
            .setCustomId(field.id)
            .setStyle(TextInputStyle.Short)
            .setRequired(Boolean(field.required))
            .setMaxLength(field.max || 100)
        )
    )
  }
  await interaction.showModal(modal)
}

async function handleHireSubmit(interaction) {
  const config = getHireConfig()
  let recruiterNick = ''
  let hireeNick = ''
  let image = null
  const extras = []

  for (const field of config.fields) {
    if (field.type === 'file') {
      const uploaded = interaction.fields.getUploadedFiles(field.id)
      const attachment = uploaded?.first?.()
      if (attachment?.url) {
        try {
          const response = await fetch(attachment.url)
          if (response.ok) {
            const buffer = Buffer.from(await response.arrayBuffer())
            if (buffer.length && buffer.length <= 24 * 1024 * 1024) {
              image = { data: buffer.toString('base64'), name: attachment.name || `hire-${Date.now()}.png` }
            }
          }
        } catch {}
      }
      continue
    }
    let value = ''
    try {
      value = interaction.fields.getTextInputValue(field.id)
    } catch {
      value = ''
    }
    if (field.role === 'recruiter') recruiterNick = value.trim()
    else if (field.role === 'hiree') hireeNick = value.trim()
    else if (value.trim()) extras.push({ label: field.label, value: value.trim().slice(0, 300) })
  }

  if (!recruiterNick) {
    recruiterNick =
      interaction.member?.displayName ||
      interaction.user?.globalName ||
      interaction.user?.username ||
      ''
  }
  if (!hireeNick) {
    return interaction.reply({ content: 'РЈРєР°Р¶РёС‚Рµ РёРіСЂРѕРІРѕР№ РЅРёРє РїСЂРёРЅСЏС‚РѕРіРѕ РёРіСЂРѕРєР°.', ephemeral: true })
  }

  const result = await submitHire({
    recruiterId: interaction.user?.id || '',
    recruiterNick,
    hireeNick,
    image,
    extras
  })

  if (!result.ok) {
    return interaction.reply({ content: result.error || 'РќРµ СѓРґР°Р»РѕСЃСЊ СЃРѕС…СЂР°РЅРёС‚СЊ РѕС‚С‡С‘С‚.', ephemeral: true })
  }
  return interaction.reply({ content: 'вњ… РћС‚С‡С‘С‚ РїСЂРёРЅСЏС‚ Рё РѕС‚РїСЂР°РІР»РµРЅ РІ В«Р»РѕРі-РїСЂРёРЅСЏС‚С‹С…В».', ephemeral: true })
}

function normalizeRoleName(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

function findDepartmentRole(guild, dept) {
  if (dept?.roleId) {
    const byId = guild.roles.cache.get(String(dept.roleId))
    if (byId) return byId
  }
  const target = normalizeRoleName(dept?.roleName)
  if (!target) return null
  let partial = null
  for (const role of guild.roles.cache.values()) {
    const norm = normalizeRoleName(role.name)
    if (norm === target) return role
    if (!partial && norm && norm.includes(target)) partial = role
  }
  return partial
}

function findDepartmentChannel(guild) {
  const config = departments.get()
  if (config.channelId) {
    const channel = guild.channels.cache.get(config.channelId)
    if (channel) return channel
  }
  return (
    findTextChannel(guild, /РІС‹Р±РѕСЂ[^Р°-СЏС‘]*РѕС‚РґРµР»|РѕС‚РґРµР»[^Р°-СЏС‘]*РІС‹Р±РѕСЂ/i) ||
    findTextChannel(guild, /РѕС‚РґРµР»/i)
  )
}

function findThreadsChannel(guild, fallback) {
  const config = departments.get()
  if (config.threadsChannelId) {
    const channel = guild.channels.cache.get(config.threadsChannelId)
    if (channel) return channel
  }
  return (
    findTextChannel(guild, /Р·Р°СЏРІРє|Р»РѕРі[^Р°-СЏС‘]*Р·Р°СЏРІ|РїСЂРё[РµС‘]Рј[^Р°-СЏС‘]*Р·Р°СЏРІ/i) ||
    fallback
  )
}

async function removeThreadSystemMessage(channel) {
  try {
    const messages = await channel.messages.fetch({ limit: 8 })
    const system = messages.find(message => message.system && message.type === 18)
    if (system) await system.delete().catch(() => {})
  } catch {}
}

function departmentPanelEmbed() {
  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('Р’С‹Р±РѕСЂ РѕС‚РґРµР»Р°')
    .setDescription('Р’С‹Р±РµСЂРёС‚Рµ РѕС‚РґРµР» РєРЅРѕРїРєРѕР№ РЅРёР¶Рµ вЂ” РѕС‚РєСЂРѕРµС‚СЃСЏ С„РѕСЂРјР° Р·Р°СЏРІРєРё.')
    .setFooter({ text: 'FoxBot вЂў РІС‹Р±РѕСЂ РѕС‚РґРµР»Р°' })
}

function departmentPanelRow() {
  const list = departments.get().departments.slice(0, 5)
  const row = new ActionRowBuilder()
  for (const item of list) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`dept:open:${item.key}`)
        .setLabel(item.label.slice(0, 80))
        .setStyle(ButtonStyle.Primary)
    )
  }
  return row
}

async function ensureDepartmentPanel(guild, force = false) {
  const channel = findDepartmentChannel(guild)
  if (!channel || !channel.isTextBased?.()) {
    return { ok: false, error: 'РљР°РЅР°Р» В«РІС‹Р±РѕСЂ-РѕС‚РґРµР»Р°В» РЅРµ РЅР°Р№РґРµРЅ.' }
  }
  const config = departments.get()
  if (config.panel?.messageId && config.panel.channelId === channel.id) {
    const message = await channel.messages.fetch(config.panel.messageId).catch(() => null)
    if (message) {
      if (force) {
        await message.edit(applyPanelDesign('departments', { embeds: [departmentPanelEmbed()], components: [departmentPanelRow()] }))
      }
      return { ok: true, channelId: channel.id }
    }
  }
  const message = await channel.send({
    embeds: [departmentPanelEmbed()],
    components: [departmentPanelRow()]
  })
  departments.setPanel({ channelId: channel.id, messageId: message.id })
  return { ok: true, channelId: channel.id }
}

async function publishDepartmentPanel() {
  const guild = currentGuild()
  if (!guild) return { ok: false, error: 'РЎРµСЂРІРµСЂ РЅРµ РІС‹Р±СЂР°РЅ.' }
  try {
    const result = await ensureDepartmentPanel(guild, true)
    if (result.ok) push()
    return result
  } catch (error) {
    return { ok: false, error: friendly(error?.message || error) }
  }
}

function getDepartmentConfig() {
  return { ok: true, ...departments.get() }
}

async function saveDepartmentConfig(input = {}) {
  const guild = currentGuild()
  if (!guild) return { ok: false, error: 'РЎРµСЂРІРµСЂ РЅРµ РІС‹Р±СЂР°РЅ.' }
  const channelId = String(input?.channelId || '')
  const threadsChannelId = String(input?.threadsChannelId || '')
  for (const [label, id] of [['РїР°РЅРµР»Рё', channelId], ['РІРµС‚РѕРє', threadsChannelId]]) {
    if (!id) continue
    const channel = guild.channels.cache.get(id) || (await guild.channels.fetch(id).catch(() => null))
    if (!channel || !channel.isTextBased?.()) {
      return { ok: false, error: `РљР°РЅР°Р» ${label} РЅРµ РЅР°Р№РґРµРЅ РёР»Рё РЅРµ СЏРІР»СЏРµС‚СЃСЏ С‚РµРєСЃС‚РѕРІС‹Рј.` }
    }
  }
  const saved = departments.save({ channelId, threadsChannelId, departments: input?.departments, groups: input?.groups })
  return { ok: true, ...saved }
}

async function showDepartmentModal(interaction, key) {
  const dept = departments.get().departments.find(item => item.key === key)
  if (!dept) {
    return interaction.reply({ content: 'РћС‚РґРµР» РЅРµ РЅР°Р№РґРµРЅ. РћР±РЅРѕРІРёС‚Рµ РїР°РЅРµР»СЊ.', ephemeral: true })
  }
  const modal = new ModalBuilder()
    .setCustomId(`dept:modal:${dept.key}`)
    .setTitle(`Р—Р°СЏРІРєР° В· ${dept.title}`.slice(0, 45))
  for (const field of dept.fields.slice(0, 5)) {
    modal.addComponents(
      new LabelBuilder()
        .setLabel(field.label.slice(0, 45))
        .setTextInputComponent(
          new TextInputBuilder()
            .setCustomId(field.id)
            .setStyle(field.type === 'paragraph' ? TextInputStyle.Paragraph : TextInputStyle.Short)
            .setRequired(Boolean(field.required))
            .setMaxLength(field.max || (field.type === 'paragraph' ? 500 : 100))
        )
    )
  }
  await interaction.showModal(modal)
}

async function handleDepartmentSubmit(interaction) {
  const key = String(interaction.customId || '').split(':')[2] || ''
  const dept = departments.get().departments.find(item => item.key === key)
  if (!dept) {
    return interaction.reply({ content: 'РћС‚РґРµР» РЅРµ РЅР°Р№РґРµРЅ.', ephemeral: true })
  }
  const guild = interaction.guild
  const channel = findDepartmentChannel(guild)
  if (!channel || !channel.isTextBased?.()) {
    return interaction.reply({ content: 'РљР°РЅР°Р» В«РІС‹Р±РѕСЂ-РѕС‚РґРµР»Р°В» РЅРµ РЅР°Р№РґРµРЅ.', ephemeral: true })
  }
  const threadsChannel = findThreadsChannel(guild, channel)

  const user = interaction.user
  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(`Р—Р°СЏРІРєР° РІ РѕС‚РґРµР» ${dept.title}`)
    .setAuthor({ name: user.tag || user.username, iconURL: user.displayAvatarURL?.({ size: 128 }) })
    .setTimestamp()

  const answers = []
  for (const field of dept.fields) {
    let value = ''
    try {
      value = interaction.fields.getTextInputValue(field.id)
    } catch {
      value = ''
    }
    if (value && value.trim()) {
      answers.push({ label: field.label, value: value.trim() })
      embed.addFields({
        name: field.label.slice(0, 256),
        value: value.trim().slice(0, 1024),
        inline: field.type === 'short'
      })
    }
  }

  const role = findDepartmentRole(guild, dept)

  let thread = null
  try {
    thread = await threadsChannel.threads.create({
      name: `Р—Р°СЏРІРєР° В· ${dept.title} В· ${user.username}`.slice(0, 100),
      autoArchiveDuration: 1440,
      type: ChannelType.PrivateThread,
      invitable: false,
      reason: 'Р—Р°СЏРІРєР° РІ РѕС‚РґРµР»'
    })
    await thread.members.add(interaction.user.id).catch(() => {})
    if (guild.ownerId && guild.ownerId !== interaction.user.id) {
      await thread.members.add(guild.ownerId).catch(() => {})
    }
    if (role) {
      const withRole = guild.members.cache
        .filter(member => member.roles?.cache?.has(role.id))
        .first(20)
      for (const member of withRole || []) {
        await thread.members.add(member.id).catch(() => {})
      }
    }
    await removeThreadSystemMessage(threadsChannel)
  } catch {
    try {
      thread = await threadsChannel.threads.create({
        name: `Р—Р°СЏРІРєР° В· ${dept.title} В· ${user.username}`.slice(0, 100),
        autoArchiveDuration: 1440,
        type: ChannelType.PublicThread,
        reason: 'Р—Р°СЏРІРєР° РІ РѕС‚РґРµР»'
      })
      await removeThreadSystemMessage(threadsChannel)
    } catch {
      thread = null
    }
  }
  const payload = {
    embeds: [embed],
    allowedMentions: role ? { parse: [], roles: [role.id] } : { parse: [] }
  }
  if (role) payload.content = `<@&${role.id}>`

  const target = thread || threadsChannel
  const decisionRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`dept:accept:${dept.key}:${user.id}`)
      .setLabel('РџСЂРёРЅСЏС‚СЊ')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`dept:reject:${dept.key}:${user.id}`)
      .setLabel('РћС‚РєР°Р·Р°С‚СЊ')
      .setStyle(ButtonStyle.Danger)
  )
  if (thread) {
    await target.send({ ...payload, components: [decisionRow] })
  } else {
    await target.send(payload)
  }

  log('info', 'application', `Р—Р°СЏРІРєР° РІ РѕС‚РґРµР» ${dept.title} РѕС‚ ${user.tag || user.username}`, {
    guildId: guild.id,
    department: dept.key,
    threadId: thread?.id,
    channelId: channel.id,
    role: role?.name,
    answers: answers.length
  })
  push()

  return interaction.reply({
    content: thread ? `вњ… Р—Р°СЏРІРєР° РѕС‚РїСЂР°РІР»РµРЅР°: <#${thread.id}>` : 'вњ… Р—Р°СЏРІРєР° РѕС‚РїСЂР°РІР»РµРЅР° РІ РєР°РЅР°Р» РѕС‚РґРµР»Р°.',
    ephemeral: true
  })
}

function canManageDepartment(interaction, dept) {
  const guild = interaction.guild
  const member = interaction.member
  if (!guild || !member) return false
  if (String(member.id) === String(guild.ownerId)) return true
  if (member.permissions?.has?.(PermissionFlagsBits.ManageThreads)) return true
  const role = findDepartmentRole(guild, dept)
  return Boolean(role && member.roles?.cache?.has(role.id))
}

function departmentRoleOptions(guild, dept) {
  const config = departments.get()
  const norm = value => normalizeChannelName(value)
  const group = (config.groups || []).find(item => {
    const name = norm(item.name)
    return name && (name === norm(dept.title) || name === norm(dept.label) || norm(dept.title).includes(name) || name.includes(norm(dept.title)))
  })
  const deptRole = findDepartmentRole(guild, dept)
  const ids = new Set(group?.roleIds || [])
  if (deptRole) ids.delete(deptRole.id)
  return [...ids].map(id => guild.roles.cache.get(id)).filter(Boolean)
}

async function startDepartmentAccept(interaction) {
  const [, , key = '', applicantId = ''] = String(interaction.customId).split(':')
  const guild = interaction.guild
  const dept = departments.get().departments.find(item => item.key === key)
  if (!guild || !dept) return interaction.reply({ content: 'РћС‚РґРµР» РЅРµ РЅР°Р№РґРµРЅ.', ephemeral: true })
  if (!canManageDepartment(interaction, dept)) {
    return interaction.reply({ content: 'РќРµС‚ РїСЂР°РІ РґР»СЏ РѕР±СЂР°Р±РѕС‚РєРё Р·Р°СЏРІРєРё РІ СЌС‚РѕС‚ РѕС‚РґРµР».', ephemeral: true })
  }

  const options = departmentRoleOptions(guild, dept).slice(0, 25)
  if (!options.length) {
    return applyDepartmentRoles(interaction, key, applicantId, [], true)
  }

  const menu = new StringSelectMenuBuilder()
    .setCustomId(`dept:roles:${key}:${applicantId}`)
    .setPlaceholder('Р’С‹Р±РµСЂРёС‚Рµ СЂРѕР»Рё РѕС‚РґРµР»Р°')
    .setMinValues(1)
    .setMaxValues(Math.min(25, options.length))
    .addOptions(options.map(role => ({ label: role.name.slice(0, 100), value: role.id })))

  return interaction.reply({
    content: `Р’С‹Р±РµСЂРёС‚Рµ СЂРѕР»Рё, РєРѕС‚РѕСЂС‹Рµ РІС‹РґР°С‚СЊ РєР°РЅРґРёРґР°С‚Сѓ (<@${applicantId}>):`,
    components: [new ActionRowBuilder().addComponents(menu)],
    ephemeral: true
  })
}

async function applyDepartmentRoles(interaction, key, applicantId, selected, direct = false) {
  const guild = interaction.guild
  const dept = departments.get().departments.find(item => item.key === key)
  if (direct) await interaction.deferReply({ ephemeral: true }).catch(() => {})
  const fail = content =>
    direct ? interaction.editReply({ content }) : interaction.reply({ content, ephemeral: true })
  if (!guild || !dept) {
    return fail('РћС‚РґРµР» РЅРµ РЅР°Р№РґРµРЅ.')
  }
  if (!canManageDepartment(interaction, dept)) {
    return fail('РќРµС‚ РїСЂР°РІ РґР»СЏ РІС‹РґР°С‡Рё СЂРѕР»РµР№.')
  }

  const member = await guild.members.fetch(String(applicantId)).catch(() => null)
  if (!member) {
    return fail('РљР°РЅРґРёРґР°С‚ Р±РѕР»СЊС€Рµ РЅРµ РЅР° СЃРµСЂРІРµСЂРµ.')
  }

  const me = guild.members.me
  const deptRole = findDepartmentRole(guild, dept)
  const roles = selected.map(roleId => guild.roles.cache.get(roleId)).filter(Boolean)
  const all = [...new Set([...roles, ...(deptRole ? [deptRole] : [])])].filter(
    role => !role.managed && (!me || role.position < me.roles.highest.position)
  )

  try {
    if (all.length) await member.roles.add(all, 'Р—Р°СЏРІРєР° РІ РѕС‚РґРµР» РїСЂРёРЅСЏС‚Р°')
  } catch (error) {
    return fail(`РќРµ СѓРґР°Р»РѕСЃСЊ РІС‹РґР°С‚СЊ СЂРѕР»Рё: ${friendly(error?.message || error)}`)
  }

  log('info', 'application', `Р—Р°СЏРІРєР° РІ РѕС‚РґРµР» ${dept.title} РїСЂРёРЅСЏС‚Р°: ${member.user?.tag || member.id}`, {
    guildId: guild.id,
    department: dept.key,
    roles: all.map(role => role.name)
  })
  push()

  const content = `вњ… Р—Р°СЏРІРєР° РїСЂРёРЅСЏС‚Р°. Р’С‹РґР°РЅС‹ СЂРѕР»Рё: ${all.map(role => role.name).join(', ') || 'РЅРµС‚'}. Р’РµС‚РєР° СѓРґР°Р»СЏРµС‚СЃСЏвЂ¦`
  if (direct) await interaction.editReply({ content, components: [] })
  else await interaction.update({ content, components: [] })

  setTimeout(() => {
    interaction.channel?.delete('Р—Р°СЏРІРєР° РІ РѕС‚РґРµР» РїСЂРёРЅСЏС‚Р°').catch(() => {})
  }, 2500)
}

async function rejectDepartment(interaction) {
  const [, , key = ''] = String(interaction.customId).split(':')
  const guild = interaction.guild
  const dept = departments.get().departments.find(item => item.key === key)
  if (!guild || !dept) return interaction.reply({ content: 'РћС‚РґРµР» РЅРµ РЅР°Р№РґРµРЅ.', ephemeral: true })
  if (!canManageDepartment(interaction, dept)) {
    return interaction.reply({ content: 'РќРµС‚ РїСЂР°РІ РґР»СЏ РѕР±СЂР°Р±РѕС‚РєРё Р·Р°СЏРІРєРё РІ СЌС‚РѕС‚ РѕС‚РґРµР».', ephemeral: true })
  }
  log('info', 'application', `Р—Р°СЏРІРєР° РІ РѕС‚РґРµР» ${dept.title} РѕС‚РєР»РѕРЅРµРЅР°`, { guildId: guild.id, department: dept.key })
  await interaction.reply({ content: 'Р—Р°СЏРІРєР° РѕС‚РєР»РѕРЅРµРЅР°. Р’РµС‚РєР° СѓРґР°Р»СЏРµС‚СЃСЏвЂ¦', ephemeral: true })
  setTimeout(() => {
    interaction.channel?.delete('Р—Р°СЏРІРєР° РІ РѕС‚РґРµР» РѕС‚РєР»РѕРЅРµРЅР°').catch(() => {})
  }, 2500)
}

async function syncDepartmentThreadsOwner(guild) {
  if (!guild?.ownerId) return
  const channel = findDepartmentChannel(guild)
  if (!channel) return
  const threadsChannel = findThreadsChannel(guild, channel)
  if (!threadsChannel?.threads) return
  try {
    const active = await threadsChannel.threads.fetchActive()
    for (const thread of active.threads.values()) {
      await thread.members.add(guild.ownerId).catch(() => {})
    }
  } catch {}
}

function findPromotionChannel(guild) {
  const channelId = promotions.getChannelId()
  if (channelId) {
    const channel = guild.channels.cache.get(channelId)
    if (channel) return channel
  }
  return findTextChannel(guild, /РїРѕРІС‹С€РµРЅРё/i) || findTextChannel(guild, /РєР°СЂСЊРµСЂ|СЂРѕСЃС‚/i)
}

function promotionPanelEmbed() {
  return new EmbedBuilder()
    .setColor(0x2ecc71)
    .setTitle('РџРѕРІС‹С€РµРЅРёРµ')
    .setDescription('РќР°Р¶РјРёС‚Рµ РєРЅРѕРїРєСѓ РЅРёР¶Рµ, С‡С‚РѕР±С‹ РѕСЃС‚Р°РІРёС‚СЊ Р·Р°СЏРІРєСѓ РЅР° РїРѕРІС‹С€РµРЅРёРµ.')
    .setFooter({ text: 'FoxBot вЂў РїРѕРІС‹С€РµРЅРёРµ' })
}

function promotionPanelRow() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('promo:open')
      .setLabel('РћСЃС‚Р°РІРёС‚СЊ РЅР° РїРѕРІС‹С€РµРЅРёРµ')
      .setStyle(ButtonStyle.Primary)
  )
}

async function ensurePromotionPanel(guild, force = false) {
  const channel = findPromotionChannel(guild)
  if (!channel || !channel.isTextBased?.()) {
    return { ok: false, error: 'РљР°РЅР°Р» В«РѕС‚РїСЂР°РІРёС‚СЊ-РЅР°-РїРѕРІС‹С€РµРЅРёРµВ» РЅРµ РЅР°Р№РґРµРЅ.' }
  }
  const panel = promotions.getPanel()
  if (panel && panel.messageId && panel.channelId === channel.id) {
    const message = await channel.messages.fetch(panel.messageId).catch(() => null)
    if (message) {
      if (force) {
        await message.edit(applyPanelDesign('promotions', { embeds: [promotionPanelEmbed()], components: [promotionPanelRow()] }))
      }
      return { ok: true, channelId: channel.id }
    }
  }
  const message = await channel.send({
    embeds: [promotionPanelEmbed()],
    components: [promotionPanelRow()]
  })
  promotions.setPanel({ channelId: channel.id, messageId: message.id })
  return { ok: true, channelId: channel.id }
}

async function publishPromotionPanel() {
  const guild = currentGuild()
  if (!guild) return { ok: false, error: 'РЎРµСЂРІРµСЂ РЅРµ РІС‹Р±СЂР°РЅ.' }
  try {
    const result = await ensurePromotionPanel(guild, true)
    if (result.ok) push()
    return result
  } catch (error) {
    return { ok: false, error: friendly(error?.message || error) }
  }
}

async function showPromotionModal(interaction) {
  const modal = new ModalBuilder().setCustomId('promo:modal').setTitle('Р—Р°СЏРІРєР° РЅР° РїРѕРІС‹С€РµРЅРёРµ')
  modal.addComponents(
    new LabelBuilder().setLabel('Р’Р°С€ РёРіСЂРѕРІРѕР№ РЅРёРєРЅРµР№Рј').setTextInputComponent(
      new TextInputBuilder()
        .setCustomId('nick')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(100)
    ),
    new LabelBuilder().setLabel('РќР° РєР°РєРѕР№ РґРѕР»Р¶РЅРѕСЃС‚Рё РЅР°С…РѕРґРёС‚РµСЃСЊ').setTextInputComponent(
      new TextInputBuilder()
        .setCustomId('position')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(100)
    ),
    new LabelBuilder().setLabel('РЎРєРѕР»СЊРєРѕ РґРЅРµР№ РЅР° РґРѕР»Р¶РЅРѕСЃС‚Рё').setTextInputComponent(
      new TextInputBuilder()
        .setCustomId('days')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(40)
    ),
    new LabelBuilder()
      .setLabel('РЎРєСЂРёРЅС€РѕС‚ Р°РєС‚РёРІРЅРѕСЃС‚Рё (Р·РІС‘Р·РґС‹)')
      .setDescription('РџРµСЂРµС‚Р°С‰РёС‚Рµ РёР·РѕР±СЂР°Р¶РµРЅРёРµ РІ СЌС‚Рѕ РїРѕР»Рµ')
      .setFileUploadComponent(
        new FileUploadBuilder()
          .setCustomId('screenshot')
          .setMinValues(1)
          .setMaxValues(1)
          .setRequired(true)
          .setFileTypes('image')
      )
  )
  await interaction.showModal(modal)
}

async function handlePromotionSubmit(interaction) {
  const guild = interaction.guild
  const channel = findPromotionChannel(guild)
  if (!channel || !channel.isTextBased?.()) {
    return interaction.reply({ content: 'РљР°РЅР°Р» В«РѕС‚РїСЂР°РІРёС‚СЊ-РЅР°-РїРѕРІС‹С€РµРЅРёРµВ» РЅРµ РЅР°Р№РґРµРЅ.', ephemeral: true })
  }

  const nick = interaction.fields.getTextInputValue('nick').trim()
  const position = interaction.fields.getTextInputValue('position').trim()
  const days = interaction.fields.getTextInputValue('days').trim()

  let screenshotData = ''
  const uploaded = interaction.fields.getUploadedFiles('screenshot')
  const attachment = uploaded?.first?.()
  if (attachment?.url) {
    try {
      const response = await fetch(attachment.url)
      if (response.ok) {
        const buffer = Buffer.from(await response.arrayBuffer())
        if (buffer.length && buffer.length <= 6 * 1024 * 1024) {
          screenshotData = buffer.toString('base64')
        }
      }
    } catch {}
  }

  const record = promotions.add({
    guildId: guild.id,
    userId: interaction.user.id,
    username: interaction.user.tag || interaction.user.username,
    nick,
    position,
    days,
    screenshotData,
    createdAt: new Date().toISOString(),
    channelId: channel.id
  })

  log('info', 'application', `Р—Р°СЏРІРєР° РЅР° РїРѕРІС‹С€РµРЅРёРµ РѕС‚ ${interaction.user.tag || interaction.user.username}`, {
    guildId: guild.id,
    position,
    days,
    id: record.id
  })
  push()

  return interaction.reply({ content: 'вњ… Р—Р°СЏРІРєР° РЅР° РїРѕРІС‹С€РµРЅРёРµ РѕС‚РїСЂР°РІР»РµРЅР°.', ephemeral: true })
}

function getPromotions() {
  const guild = currentGuild()
  const guildId = guild?.id || ''
  try {
    const entries = promotions.list(guildId).map(({ screenshotData, ...rest }) => rest)
    const users = stats.summarize().users || []
    const voiceMap = new Map(users.map(user => [user.userId, user.voice]))
    const hireMap = new Map(hires.stats(guildId).map(row => [row.userId, row]))
    const now = Date.now()
    const weekMs = now - 7 * 86_400_000
    const monthMs = now - 30 * 86_400_000
    const reports = reportsFor(guildId)
    const summaries = {}

    for (const entry of entries) {
      const userId = entry.userId
      if (!userId || summaries[userId]) continue
      const reportStats = { week: 0, month: 0, all: 0 }
      for (const report of reports) {
        if (String(report.userId) !== String(userId)) continue
        const time = new Date(report.createdAt).getTime()
        if (Number.isNaN(time)) continue
        reportStats.all += 1
        if (time >= monthMs) reportStats.month += 1
        if (time >= weekMs) reportStats.week += 1
      }
      const hire = hireMap.get(userId) || { week: 0, month: 0, all: 0 }
      const voice = voiceMap.get(userId) || { week: 0, month: 0, all: 0 }
      summaries[userId] = {
        reports: reportStats,
        hires: {
          week: Number(hire.week) || 0,
          month: Number(hire.month) || 0,
          all: Number(hire.all) || 0
        },
        voice: {
          week: Number(voice.week) || 0,
          month: Number(voice.month) || 0,
          all: Number(voice.all) || 0
        }
      }
    }

    return { ok: true, entries, summaries }
  } catch (error) {
    return { ok: false, error: friendly(error?.message || error), entries: [], summaries: {} }
  }
}

function getPromotionScreenshot(id) {
  try {
    const data = promotions.getScreenshot(id)
    if (!data) return { ok: false, error: 'РЎРєСЂРёРЅС€РѕС‚ РЅРµ РЅР°Р№РґРµРЅ.' }
    return { ok: true, dataUrl: `data:image/png;base64,${data}` }
  } catch (error) {
    return { ok: false, error: friendly(error?.message || error) }
  }
}

function decidePromotion(id, decision) {
  if (decision !== 'approved' && decision !== 'rejected') {
    return { ok: false, error: 'РќРµРёР·РІРµСЃС‚РЅРѕРµ СЂРµС€РµРЅРёРµ.' }
  }
  try {
    const entry = promotions.setStatus(String(id), decision)
    if (!entry) return { ok: false, error: 'Р—Р°СЏРІРєР° РЅРµ РЅР°Р№РґРµРЅР°.' }
    log('info', 'application', `${decision === 'approved' ? 'РћРґРѕР±СЂРµРЅР°' : 'РћС‚РєР»РѕРЅРµРЅР°'} Р·Р°СЏРІРєР° РЅР° РїРѕРІС‹С€РµРЅРёРµ: ${entry.nick || entry.username}`, {
      guildId: entry.guildId,
      id: entry.id,
      status: decision
    })
    push()
    const { screenshotData, ...safe } = entry
    return { ok: true, entry: safe }
  } catch (error) {
    return { ok: false, error: friendly(error?.message || error) }
  }
}

function getAntiLeak() {
  return { ok: true, config: antileak.getConfig(), warnings: antileak.allWarnings().slice(0, 30) }
}

function saveAntiLeak(config) {
  try {
    return { ok: true, config: antileak.saveConfig(config) }
  } catch (error) {
    return { ok: false, error: friendly(error?.message || error) }
  }
}

function clearAntiLeakWarnings() {
  try {
    antileak.clearWarnings()
    push()
    return { ok: true }
  } catch (error) {
    return { ok: false, error: friendly(error?.message || error) }
  }
}

function normalizeChannelName(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-zР°-СЏС‘0-9]/g, '')
}

function findMyStatsChannel(guild) {
  if (!guild) return null
  return [...guild.channels.cache.values()].find(channel => {
    if (!channel.isTextBased?.()) return false
    const name = normalizeChannelName(channel.name)
    return name.includes('РјРѕСЏСЃС‚Р°С‚РёСЃС‚РёРєР°') || (name.includes('РјРѕСЏ') && name.includes('СЃС‚Р°С‚РёСЃС‚РёРєР°'))
  }) || null
}

function fmtDurationMsk(ms) {
  const value = Math.max(0, Number(ms) || 0)
  if (value < 60_000) return value > 0 ? '< 1 РјРёРЅ' : '0 РјРёРЅ'
  const totalMin = Math.round(value / 60_000)
  const hours = Math.floor(totalMin / 60)
  const minutes = totalMin % 60
  if (hours <= 0) return `${minutes} РјРёРЅ`
  if (minutes === 0) return `${hours} С‡`
  return `${hours} С‡ ${minutes} РјРёРЅ`
}

function fmtDateMsk(value) {
  if (!value) return 'вЂ”'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'вЂ”'
  return new Intl.DateTimeFormat('ru-RU', {
    timeZone: REPORT_TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(date)
}

function myStatsSnapshot(guild, member) {
  const now = Date.now()
  const weekMs = now - 7 * 86_400_000
  const monthMs = now - 30 * 86_400_000

  const reportCounts = { week: 0, month: 0, all: 0 }
  for (const report of reportsFor(guild.id)) {
    if (String(report.userId) !== String(member.id)) continue
    const time = new Date(report.createdAt).getTime()
    if (Number.isNaN(time)) continue
    reportCounts.all += 1
    if (time >= monthMs) reportCounts.month += 1
    if (time >= weekMs) reportCounts.week += 1
  }

  const hireRow = hires.stats(guild.id).find(row => String(row.userId) === String(member.id))
  const hireCounts = hireRow
    ? { week: Number(hireRow.week) || 0, month: Number(hireRow.month) || 0, all: Number(hireRow.all) || 0 }
    : { week: 0, month: 0, all: 0 }

  const statsUser = stats.summarize().users.find(user => user.userId === String(member.id))
  const voice = statsUser?.voice || { week: 0, month: 0, all: 0 }

  const display = String(member.displayName || '').trim().toLowerCase()
  const username = String(member.user?.username || '').trim().toLowerCase()
  const matchedHire = hires
    .listHires(guild.id)
    .filter(hire => {
      const nick = String(hire.hireeNick || '').trim().toLowerCase()
      if (!nick) return false
      if ((display && nick === display) || (username && nick === username)) return true
      return Boolean(display) && (display.includes(nick) || nick.includes(display))
    })
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))[0]

  return { reportCounts, hireCounts, voice, acceptedAt: matchedHire?.createdAt || null }
}

const MYSTATS_PERIODS = [
  ['week', 'РќРµРґРµР»СЏ'],
  ['month', 'РњРµСЃСЏС†'],
  ['all', 'Р’СЃС‘ РІСЂРµРјСЏ']
]

function normalizeMyStatsPeriod(value) {
  return ['week', 'month', 'all'].includes(String(value)) ? String(value) : 'week'
}

function myStatsPeriodLabel(period) {
  return MYSTATS_PERIODS.find(([id]) => id === period)?.[1] || 'РќРµРґРµР»СЏ'
}

function buildMyStatsEmbed(guild, member, period = 'week') {
  const snapshot = myStatsSnapshot(guild, member)
  const joinedAt = member.joinedAt ? fmtDateMsk(member.joinedAt) : 'вЂ”'
  const acceptedLine = snapshot.acceptedAt
    ? `${fmtDateMsk(snapshot.acceptedAt)} В· РїРѕ Р¶СѓСЂРЅР°Р»Сѓ РїСЂРёС‘РјР°`
    : `${joinedAt} В· РїСЂРёС‘РјР° РІ Р°СѓРґРёС‚Рµ РЅРµС‚, РґР°С‚Р° РІС…РѕРґР° РЅР° СЃРµСЂРІРµСЂ`

  return new EmbedBuilder()
    .setColor(0x35c26b)
    .setAuthor({
      name: member.displayName || member.user?.username || 'РЈС‡Р°СЃС‚РЅРёРє',
      iconURL: member.user?.displayAvatarURL?.({ size: 128 })
    })
    .setTitle('РњРѕСЏ СЃС‚Р°С‚РёСЃС‚РёРєР°')
    .setDescription(`**${myStatsPeriodLabel(period)}**`)
    .addFields(
      { name: 'Р”Р°С‚Р° РїСЂРёРЅСЏС‚РёСЏ', value: acceptedLine },
      { name: 'РћС‚С‡С‘С‚С‹', value: `**${snapshot.reportCounts[period] ?? 0}**`, inline: true },
      { name: 'РџСЂРёРЅСЏР» Р»СЋРґРµР№', value: `**${snapshot.hireCounts[period] ?? 0}**`, inline: true },
      { name: 'Р“РѕР»РѕСЃРѕРІРѕР№ С‡Р°С‚', value: `**${fmtDurationMsk(snapshot.voice[period])}**`, inline: true },
      { name: 'РђРєС‚РёРІРЅРѕСЃС‚СЊ', value: truncate(activityLineFor(guild, member, period), 1024) }
    )
    .setFooter({
      text: `FoxBot вЂў ${myStatsPeriodLabel(period)} вЂў РґР°РЅРЅС‹Рµ РЅР° ${new Date().toLocaleString('ru-RU', { timeZone: REPORT_TIME_ZONE })}`
    })
}

function myStatsRow(period) {
  const row = new ActionRowBuilder()
  for (const [id, label] of MYSTATS_PERIODS) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`mystats:period:${id}`)
        .setLabel(label)
        .setStyle(id === period ? ButtonStyle.Primary : ButtonStyle.Secondary)
    )
  }
  row.addComponents(
    new ButtonBuilder()
      .setCustomId(`mystats:refresh:${period}`)
      .setLabel('РћР±РЅРѕРІРёС‚СЊ')
      .setStyle(ButtonStyle.Secondary)
      .setEmoji('рџ”„')
  )
  return row
}

async function showMyStats(interaction) {
  const member = interaction.member
  if (!member || !interaction.guild) {
    return interaction.reply({ content: 'РќРµ СѓРґР°Р»РѕСЃСЊ РѕРїСЂРµРґРµР»РёС‚СЊ СѓС‡Р°СЃС‚РЅРёРєР°.', ephemeral: true })
  }
  return interaction.reply({
    embeds: [buildMyStatsEmbed(interaction.guild, member, 'week')],
    components: [myStatsRow('week')],
    ephemeral: true
  })
}

async function updateMyStats(interaction, period) {
  const member = interaction.member
  if (!member || !interaction.guild) return interaction.deferUpdate().catch(() => {})
  const normalized = normalizeMyStatsPeriod(period)
  return interaction.update({
    embeds: [buildMyStatsEmbed(interaction.guild, member, normalized)],
    components: [myStatsRow(normalized)]
  })
}

function myStatsPanelEmbed() {
  return new EmbedBuilder()
    .setColor(0xff3052)
    .setTitle('РњРѕСЏ СЃС‚Р°С‚РёСЃС‚РёРєР°')
    .setDescription(
      'РќР°Р¶РјРёС‚Рµ РєРЅРѕРїРєСѓ РЅРёР¶Рµ вЂ” Р±РѕС‚ РїРѕРєР°Р¶РµС‚ Р»РёС‡РЅСѓСЋ РєР°СЂС‚РѕС‡РєСѓ: РґР°С‚Р° РїСЂРёРЅСЏС‚РёСЏ, РѕС‚С‡С‘С‚С‹, РїСЂРёРЅСЏС‚С‹Рµ Р»СЋРґРё Рё РІСЂРµРјСЏ РІ РіРѕР»РѕСЃРѕРІРѕРј С‡Р°С‚Рµ Р·Р° РЅРµРґРµР»СЋ, РјРµСЃСЏС† Рё РІСЃС‘ РІСЂРµРјСЏ.'
    )
    .setFooter({ text: 'FoxBot вЂў Р»РёС‡РЅР°СЏ СЃС‚Р°С‚РёСЃС‚РёРєР°' })
}

function myStatsPanelRow() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('mystats:open')
      .setLabel('РњРѕСЏ СЃС‚Р°С‚РёСЃС‚РёРєР°')
      .setStyle(ButtonStyle.Primary)
      .setEmoji('рџ“Љ')
  )
}

async function ensureMyStatsPanel(guild) {
  if (!guild) return { ok: false, error: 'РЎРµСЂРІРµСЂ РЅРµ РІС‹Р±СЂР°РЅ.' }
  const channel = findMyStatsChannel(guild)
  if (!channel) return { ok: false, error: 'РљР°РЅР°Р» В«РјРѕСЏ-СЃС‚Р°С‚РёСЃС‚РёРєР°В» РЅРµ РЅР°Р№РґРµРЅ.' }
  const payload = applyPanelDesign('mystats', { embeds: [myStatsPanelEmbed()], components: [myStatsPanelRow()] })
  const saved = mystats.getPanel()

  try {
    if (saved?.messageId && String(saved.channelId) === String(channel.id)) {
      const message = await channel.messages.fetch(saved.messageId).catch(() => null)
      if (message) {
        await message.edit(payload)
        return { ok: true, channelId: channel.id, messageId: message.id }
      }
    }
    const message = await channel.send(payload)
    mystats.setPanel({ channelId: channel.id, messageId: message.id })
    return { ok: true, channelId: channel.id, messageId: message.id }
  } catch (error) {
    return { ok: false, error: friendly(error?.message || error) }
  }
}

async function publishMyStatsPanel() {
  const guild = currentGuild()
  if (!guild) return { ok: false, error: 'РЎРµСЂРІРµСЂ РЅРµ РІС‹Р±СЂР°РЅ.' }
  return ensureMyStatsPanel(guild)
}

const MY_ACTIVITY_EVENTS = [
  { key: 'bizwar_participation', label: 'РЈС‡Р°СЃС‚РёРµ РІ Р±РёР·РІР°СЂРµ' },
  { key: 'raid_participation', label: 'РЈС‡Р°СЃС‚РёРµ РІ РЅР°Р»С‘С‚Рµ' },
  { key: 'supply_participation', label: 'РЈС‡Р°СЃС‚РёРµ РІ РїРѕСЃС‚Р°РІРєРµ/РѕРіСЂР°Р±Р»РµРЅРёРё' },
  { key: 'airdrop_war_participation', label: 'РЈС‡Р°СЃС‚РёРµ РІ РІРѕР№РЅРµ Р·Р° AIRDROP' },
  { key: 'kraz_war_participation', label: 'РЈС‡Р°СЃС‚РёРµ РІ РІРѕР№РЅРµ Р·Р° РљР РђР—' },
  { key: 'fsin_capture_participation', label: 'РЈС‡Р°СЃС‚РёРµ РІ Р·Р°С…РІР°С‚Рµ Р¤РЎРРќР°' },
  { key: 'razboy_participation', label: 'РЈС‡Р°СЃС‚РёРµ РІ Р Р°Р·Р±РѕСЏС…' },
  { key: 'robbery_participation', label: 'РЈС‡Р°СЃС‚РёРµ РІ Р“СЂР°Р±РµР¶Р°С…' },
  { key: 'city_participation', label: 'РЈС‡Р°СЃС‚РёРµ РІ Р“РѕСЂРѕРґР°С…' },
  { key: 'capture_participation', label: 'РЈС‡Р°СЃС‚РёРµ РІ С‚РѕС‡РєР°С…' },
  { key: 'enterprise_participation', label: 'РЈС‡Р°СЃС‚РёРµ РІ РїСЂРµРґРїСЂРёСЏС‚РёСЏС…' }
]

function activityLineFor(guild, member, period) {
  const counts = activity.userCounts(guild.id, member.id)
  const bucket = counts[period] || {}
  const parts = MY_ACTIVITY_EVENTS.map(event => ({
    label: event.label,
    count: Number(bucket[event.key]) || 0
  })).filter(item => item.count > 0)
  if (!parts.length) return 'РЅРµС‚'
  return parts.map(item => `${item.label}: **${item.count}**`).join('\n')
}

function findMyActivityChannel(guild) {
  if (!guild) return null
  return [...guild.channels.cache.values()].find(channel => {
    if (!channel.isTextBased?.()) return false
    const name = normalizeChannelName(channel.name)
    return name.includes('РјРѕСЏР°РєС‚РёРІРЅРѕСЃС‚СЊ') || (name.includes('РјРѕСЏ') && name.includes('Р°РєС‚РёРІРЅРѕСЃС‚СЊ'))
  }) || null
}

function activityPanelEmbed() {
  return new EmbedBuilder()
    .setColor(0xf0b429)
    .setTitle('РњРѕСЏ Р°РєС‚РёРІРЅРѕСЃС‚СЊ')
    .setDescription(
      'РЈС‡Р°СЃС‚РІСѓРµС‚Рµ РІ СЃРѕР±С‹С‚РёСЏС…? РќР°Р¶РјРёС‚Рµ РєРЅРѕРїРєСѓ, РІС‹Р±РµСЂРёС‚Рµ Р°РєС‚РёРІРЅРѕСЃС‚СЊ Рё РїСЂРёР»РѕР¶РёС‚Рµ СЃРєСЂРёРЅС€РѕС‚ вЂ” Р±РѕС‚ СЃРѕС…СЂР°РЅРёС‚ РµРіРѕ, Р° РєРѕР»РёС‡РµСЃС‚РІРѕ СѓС‡Р°СЃС‚РёР№ РїРѕСЏРІРёС‚СЃСЏ РІ В«РњРѕРµР№ СЃС‚Р°С‚РёСЃС‚РёРєРµВ».'
    )
    .setFooter({ text: 'FoxBot вЂў Р»РёС‡РЅР°СЏ Р°РєС‚РёРІРЅРѕСЃС‚СЊ' })
}

function activityPanelRow() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('activity:add')
      .setLabel('Р”РѕР±Р°РІРёС‚СЊ Р°РєС‚РёРІРЅРѕСЃС‚СЊ')
      .setStyle(ButtonStyle.Primary)
      .setEmoji('в­ђ')
  )
}

async function ensureActivityPanel(guild) {
  if (!guild) return { ok: false, error: 'РЎРµСЂРІРµСЂ РЅРµ РІС‹Р±СЂР°РЅ.' }
  const channel = findMyActivityChannel(guild)
  if (!channel) return { ok: false, error: 'РљР°РЅР°Р» В«РјРѕСЏ-Р°РєС‚РёРІРЅРѕСЃС‚СЊВ» РЅРµ РЅР°Р№РґРµРЅ.' }
  const payload = applyPanelDesign('activity', { embeds: [activityPanelEmbed()], components: [activityPanelRow()] })
  const saved = activity.getPanel()
  try {
    if (saved?.messageId && String(saved.channelId) === String(channel.id)) {
      const message = await channel.messages.fetch(saved.messageId).catch(() => null)
      if (message) {
        await message.edit(payload)
        return { ok: true, channelId: channel.id, messageId: message.id }
      }
    }
    const message = await channel.send(payload)
    activity.setPanel({ channelId: channel.id, messageId: message.id })
    return { ok: true, channelId: channel.id, messageId: message.id }
  } catch (error) {
    return { ok: false, error: friendly(error?.message || error) }
  }
}

async function publishActivityPanel() {
  const guild = currentGuild()
  if (!guild) return { ok: false, error: 'РЎРµСЂРІРµСЂ РЅРµ РІС‹Р±СЂР°РЅ.' }
  return ensureActivityPanel(guild)
}

async function showActivityPicker(interaction) {
  const menu = new StringSelectMenuBuilder()
    .setCustomId('activity:pick')
    .setPlaceholder('Р’С‹Р±РµСЂРёС‚Рµ Р°РєС‚РёРІРЅРѕСЃС‚СЊ')
    .addOptions(MY_ACTIVITY_EVENTS.map(event => ({ label: event.label.slice(0, 100), value: event.key })))
  return interaction.reply({
    content: 'Р§С‚Рѕ РґРѕР±Р°РІР»СЏРµРј?',
    components: [new ActionRowBuilder().addComponents(menu)],
    ephemeral: true
  })
}

async function showActivityModal(interaction, key) {
  const event = MY_ACTIVITY_EVENTS.find(item => item.key === String(key)) || MY_ACTIVITY_EVENTS[0]
  const modal = new ModalBuilder().setCustomId(`activity:modal:${event.key}`).setTitle('Р”РѕР±Р°РІРёС‚СЊ Р°РєС‚РёРІРЅРѕСЃС‚СЊ')
  modal.addComponents(
    new LabelBuilder()
      .setLabel('РЎРєСЂРёРЅС€РѕС‚')
      .setDescription(`РђРєС‚РёРІРЅРѕСЃС‚СЊ: ${event.label}`)
      .setFileUploadComponent(
        new FileUploadBuilder()
          .setCustomId('screenshot')
          .setMinValues(1)
          .setMaxValues(1)
          .setRequired(true)
          .setFileTypes('image')
      )
  )
  await interaction.showModal(modal)
}

async function handleActivitySubmit(interaction) {
  const key = String(interaction.customId).split(':')[2]
  const event = MY_ACTIVITY_EVENTS.find(item => item.key === key)
  if (!event) return interaction.reply({ content: 'РђРєС‚РёРІРЅРѕСЃС‚СЊ РЅРµ РЅР°Р№РґРµРЅР°.', ephemeral: true })

  const uploaded = interaction.fields.getUploadedFiles('screenshot')
  const attachment = uploaded?.first?.()
  if (!attachment?.url) {
    return interaction.reply({ content: 'РќРµ СѓРґР°Р»РѕСЃСЊ РїРѕР»СѓС‡РёС‚СЊ СЃРєСЂРёРЅС€РѕС‚.', ephemeral: true })
  }

  let buffer = null
  try {
    const response = await fetch(attachment.url)
    if (response.ok) buffer = Buffer.from(await response.arrayBuffer())
  } catch {}
  if (!buffer?.length) {
    return interaction.reply({ content: 'РЎРєСЂРёРЅС€РѕС‚ РЅРµ Р·Р°РіСЂСѓР·РёР»СЃСЏ, РїРѕРїСЂРѕР±СѓР№С‚Рµ РµС‰С‘ СЂР°Р·.', ephemeral: true })
  }
  if (buffer.length > 8 * 1024 * 1024) {
    return interaction.reply({ content: 'РЎРєСЂРёРЅС€РѕС‚ Р±РѕР»СЊС€Рµ 8 РњР‘.', ephemeral: true })
  }

  const extMatch = /\.([a-zA-Z0-9]{2,5})$/.exec(String(attachment.name || ''))
  activity.add({
    guildId: interaction.guild.id,
    userId: interaction.user.id,
    username: interaction.user.tag || interaction.user.username,
    displayName: interaction.member?.displayName || interaction.user.username,
    key: event.key,
    label: event.label,
    buffer,
    ext: extMatch ? extMatch[1] : 'png'
  })
  log('info', 'application', `РђРєС‚РёРІРЅРѕСЃС‚СЊ РґРѕР±Р°РІР»РµРЅР°: ${event.label} В· ${interaction.user.tag || interaction.user.username}`, {
    guildId: interaction.guild.id
  })
  push()
  return interaction.reply({ content: `вњ… РђРєС‚РёРІРЅРѕСЃС‚СЊ В«${event.label}В» РґРѕР±Р°РІР»РµРЅР°.`, ephemeral: true })
}

function getHireImage(id) {
  const file = hires.image(id)
  if (!file) return { ok: false, error: 'РЎРєСЂРёРЅС€РѕС‚ РЅРµ РЅР°Р№РґРµРЅ.' }
  return { ok: true, mime: file.mime, dataUrl: `data:${file.mime};base64,${file.buffer.toString('base64')}` }
}

function getActivity() {
  const guild = currentGuild()
  const records = activity.list(guild?.id || '').map(({ mime, size, ...rest }) => rest)
  return { ok: true, records }
}

function deleteActivity(id) {
  const removed = activity.remove(id)
  if (!removed) return { ok: false, error: 'Р—Р°РїРёСЃСЊ РЅРµ РЅР°Р№РґРµРЅР°.' }
  log('warn', 'application', 'РђРєС‚РёРІРЅРѕСЃС‚СЊ СѓРґР°Р»РµРЅР°', { id: String(id) })
  push()
  return { ok: true }
}

function getActivityImage(id) {
  const file = activity.image(id)
  if (!file) return { ok: false, error: 'РЎРєСЂРёРЅС€РѕС‚ РЅРµ РЅР°Р№РґРµРЅ.' }
  return { ok: true, mime: file.mime, dataUrl: `data:${file.mime};base64,${file.buffer.toString('base64')}` }
}

function mskWeekStart(offset = 0) {
  const now = Date.now() - offset * 7 * 86_400_000
  const local = new Date(now + 3 * 3600_000)
  const day = local.getUTCDay()
  const diff = (day + 6) % 7
  return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - diff) - 3 * 3600_000
}

function mskDateKey(value) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: REPORT_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date(value))
}

function mskRangeLabel(start, end) {
  const fmt = value => {
    const [year, month, day] = mskDateKey(value).split('-')
    return `${day}.${month}.${year}`
  }
  return `${fmt(start)} - ${fmt(end)}`
}

function premiumMoney(value) {
  return `${Math.max(0, Math.round(Number(value) || 0)).toLocaleString('ru-RU')} в‚Ѕ`
}

function voiceTierReward(tiers, hours) {
  let amount = 0
  for (const tier of tiers || []) {
    const threshold = Number(tier?.hours) || 0
    if (threshold > 0 && hours >= threshold) amount = Math.max(amount, Number(tier?.amount) || 0)
  }
  return amount
}

function buildPremiumReport(weekOffset = 0) {
  const guild = currentGuild()
  if (!guild) return null
  const config = premiums.getConfig()
  const start = mskWeekStart(weekOffset)
  const end = start + 7 * 86_400_000 - 1
  const weekKey = mskDateKey(start)
  const inRange = value => {
    const time = new Date(value).getTime()
    return !Number.isNaN(time) && time >= start && time <= end
  }
  const users = new Map()
  const ensure = (id, name) => {
    const key = String(id || '')
    if (!key) return null
    if (!users.has(key)) {
      users.set(key, { userId: key, name: String(name || key), activities: {}, hires: 0, reports: 0, reportUrls: [], voiceMs: 0, shots: {} })
    }
    return users.get(key)
  }

  for (const record of activity.list(guild.id)) {
    if (!inRange(record.createdAt)) continue
    const user = ensure(record.userId, record.displayName || record.username)
    if (!user) continue
    user.activities[record.key] = (Number(user.activities[record.key]) || 0) + 1
    const itemId = `act:${record.key}`
    user.shots[itemId] = user.shots[itemId] || []
    user.shots[itemId].push(record.id)
  }

  for (const hire of hires.listHires(guild.id)) {
    if (!inRange(hire.createdAt)) continue
    const user = ensure(hire.recruiterId, hire.recruiterNick)
    if (!user) continue
    user.hires += 1
    user.shots.hires = user.shots.hires || []
    user.shots.hires.push(hire.id)
  }

  for (const entry of stats.summarize().users) {
    const weekMs = Number(entry.voice?.week) || 0
    if (weekMs <= 0) continue
    const user = ensure(entry.userId, entry.name)
    if (user) user.voiceMs = weekMs
  }

  for (const report of reportsFor(guild.id)) {
    if (!inRange(report.createdAt)) continue
    const user = ensure(report.userId, report.displayName || report.username)
    if (!user) continue
    user.reports += 1
    const url = report.participationUrl || report.successUrl
    if (url) user.reportUrls.push(url)
  }

  const result = []
  for (const user of users.values()) {
    const adj = premiums.getAdjustment(guild.id, weekKey, user.userId)
    const items = []

    for (const [key, rawCount] of Object.entries(user.activities)) {
      const event = MY_ACTIVITY_EVENTS.find(item => item.key === key)
      const itemId = `act:${key}`
      const count =
        adj.counts[itemId] !== undefined
          ? Math.min(rawCount, Math.max(0, Math.round(Number(adj.counts[itemId]) || 0)))
          : rawCount
      const unit = Number(config.rates[key] || 0)
      const removed = Boolean(adj.removed[itemId])
      items.push({
        id: itemId,
        kind: 'activity',
        label: event?.label || key,
        count,
        rawCount,
        unit,
        total: removed ? 0 : count * unit,
        removed,
        shots: user.shots[itemId] || []
      })
    }

    if (user.hires > 0) {
      const rawCount = user.hires
      const count =
        adj.counts.hires !== undefined
          ? Math.min(rawCount, Math.max(0, Math.round(Number(adj.counts.hires) || 0)))
          : rawCount
      const unit = Number(config.hireRate || 0)
      const removed = Boolean(adj.removed.hires)
      items.push({
        id: 'hires',
        kind: 'hires',
        label: 'РџСЂРёРЅСЏС‚РёРµ СѓС‡Р°СЃС‚РЅРёРєРѕРІ',
        count,
        rawCount,
        unit,
        total: removed ? 0 : count * unit,
        removed,
        shots: user.shots.hires || []
      })
    }

    if (user.reports > 0) {
      const rawCount = user.reports
      const count =
        adj.counts.reports !== undefined
          ? Math.min(rawCount, Math.max(0, Math.round(Number(adj.counts.reports) || 0)))
          : rawCount
      const unit = Number(config.reportRate || 0)
      const removed = Boolean(adj.removed.reports)
      items.push({
        id: 'reports',
        kind: 'reports',
        label: 'РћС‚С‡С‘С‚ Рѕ СЃРѕР±С‹С‚РёСЏС…',
        count,
        rawCount,
        unit,
        total: removed ? 0 : count * unit,
        removed,
        shots: [],
        urls: user.reportUrls
      })
    }

    if (user.voiceMs > 0) {
      const hours = user.voiceMs / 3_600_000
      const amount = voiceTierReward(config.voiceTiers, hours)
      const removed = Boolean(adj.removed.voice)
      items.push({
        id: 'voice',
        kind: 'voice',
        label: `Р“РѕР»РѕСЃ: ${hours.toFixed(1)} С‡`,
        count: 1,
        rawCount: 1,
        unit: amount,
        total: removed ? 0 : amount,
        removed,
        shots: []
      })
    }

    const total = items.reduce((sum, item) => sum + (item.removed ? 0 : item.total), 0)
    result.push({ userId: user.userId, name: user.name, total, items })
  }

  result.sort((a, b) => b.total - a.total)
  return { weekKey, start, end, label: mskRangeLabel(start, end), config, users: result }
}

function findMyPremiumChannel(guild) {
  if (!guild) return null
  return [...guild.channels.cache.values()].find(channel => {
    if (!channel.isTextBased?.()) return false
    const name = normalizeChannelName(channel.name)
    return name.includes('РјРѕСЏРїСЂРµРјРёСЏ') || (name.includes('РјРѕСЏ') && name.includes('РїСЂРµРјРёСЏ'))
  }) || null
}

function premiumPanelEmbed() {
  return new EmbedBuilder()
    .setColor(0x35c26b)
    .setTitle('РњРѕСЏ РїСЂРµРјРёСЏ')
    .setDescription(
      'РќР°Р¶РјРёС‚Рµ РєРЅРѕРїРєСѓ вЂ” Р±РѕС‚ СЂР°СЃСЃС‡РёС‚Р°РµС‚ РїСЂРµРјРёСЋ Р·Р° С‚РµРєСѓС‰СѓСЋ РЅРµРґРµР»СЋ: Р°РєС‚РёРІРЅРѕСЃС‚СЊ РІ СЃРѕР±С‹С‚РёСЏС…, РїСЂРёРЅСЏС‚С‹С… Р»СЋРґРµР№ Рё РІСЂРµРјСЏ РІ РіРѕР»РѕСЃРѕРІРѕРј С‡Р°С‚Рµ.'
    )
    .setFooter({ text: 'FoxBot вЂў РїСЂРµРјРёРё' })
}

function premiumPanelRow() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('premium:calc')
      .setLabel('Р Р°СЃСЃС‡РёС‚Р°С‚СЊ РїСЂРµРјРёСЋ')
      .setStyle(ButtonStyle.Primary)
      .setEmoji('рџ’°')
  )
}

async function ensurePremiumPanel(guild) {
  if (!guild) return { ok: false, error: 'РЎРµСЂРІРµСЂ РЅРµ РІС‹Р±СЂР°РЅ.' }
  const channel = findMyPremiumChannel(guild)
  if (!channel) return { ok: false, error: 'РљР°РЅР°Р» В«РјРѕСЏ-РїСЂРµРјРёСЏВ» РЅРµ РЅР°Р№РґРµРЅ.' }
  const payload = applyPanelDesign('premium', { embeds: [premiumPanelEmbed()], components: [premiumPanelRow()] })
  const saved = premiums.getPanel()
  try {
    if (saved?.messageId && String(saved.channelId) === String(channel.id)) {
      const message = await channel.messages.fetch(saved.messageId).catch(() => null)
      if (message) {
        await message.edit(payload)
        return { ok: true, channelId: channel.id, messageId: message.id }
      }
    }
    const message = await channel.send(payload)
    premiums.setPanel({ channelId: channel.id, messageId: message.id })
    return { ok: true, channelId: channel.id, messageId: message.id }
  } catch (error) {
    return { ok: false, error: friendly(error?.message || error) }
  }
}

async function publishPremiumPanel() {
  const guild = currentGuild()
  if (!guild) return { ok: false, error: 'РЎРµСЂРІРµСЂ РЅРµ РІС‹Р±СЂР°РЅ.' }
  return ensurePremiumPanel(guild)
}

function buildPremiumEmbed(member, weekOffset = 0) {
  const report = buildPremiumReport(weekOffset)
  const entry = report?.users.find(user => String(user.userId) === String(member.id))
  const lines = []
  let total = 0
  if (entry) {
    total = entry.total
    for (const item of entry.items) {
      if (item.rawCount <= 0 && item.id !== 'voice') continue
      if (item.id === 'voice') {
        lines.push(`${item.label} вЂ” ${item.removed ? 'СЃРЅСЏС‚Рѕ' : premiumMoney(item.unit)}`)
      } else {
        lines.push(`${item.label} Г— ${item.count} вЂ” ${item.removed ? 'СЃРЅСЏС‚Рѕ' : premiumMoney(item.total)}`)
      }
    }
  }
  return new EmbedBuilder()
    .setColor(0x35c26b)
    .setAuthor({
      name: member.displayName || member.user?.username || 'РЈС‡Р°СЃС‚РЅРёРє',
      iconURL: member.user?.displayAvatarURL?.({ size: 128 })
    })
    .setTitle('РњРѕСЏ РїСЂРµРјРёСЏ')
    .setDescription(`РќРµРґРµР»СЏ **${report?.label || 'вЂ”'}**`)
    .addFields(
      { name: 'РќР°С‡РёСЃР»РµРЅРёСЏ', value: truncate(lines.length ? lines.join('\n') : 'РќР°С‡РёСЃР»РµРЅРёР№ РЅРµС‚', 1024) },
      { name: 'РС‚РѕРіРѕ', value: `**${premiumMoney(total)}**` }
    )
    .setFooter({ text: 'FoxBot вЂў СЂР°СЃС‡С‘С‚ РїРѕ РЅР°СЃС‚СЂРѕР№РєР°Рј РїСЂРµРјРёР№' })
}

async function showMyPremium(interaction) {
  const member = interaction.member
  if (!member || !interaction.guild) {
    return interaction.reply({ content: 'РќРµ СѓРґР°Р»РѕСЃСЊ РѕРїСЂРµРґРµР»РёС‚СЊ СѓС‡Р°СЃС‚РЅРёРєР°.', ephemeral: true })
  }
  return interaction.reply({ embeds: [buildPremiumEmbed(member)], ephemeral: true })
}

function getPremiums(weekOffset = 0) {
  const guild = currentGuild()
  const report = buildPremiumReport(Number(weekOffset) || 0)
  const issued = report && guild ? premiums.getIssued(guild.id, report.weekKey) : {}
  return {
    ok: true,
    config: premiums.getConfig(),
    report: report ? { ...report, issued } : null
  }
}

async function payPremium(userId, weekOffset = 0) {
  if (!client?.isReady()) return { ok: false, error: 'Р‘РѕС‚ РЅРµ Р·Р°РїСѓС‰РµРЅ.' }
  const guild = currentGuild()
  if (!guild) return { ok: false, error: 'РЎРµСЂРІРµСЂ РЅРµ РІС‹Р±СЂР°РЅ.' }
  const report = buildPremiumReport(Number(weekOffset) || 0)
  const entry = report?.users.find(user => String(user.userId) === String(userId))
  if (!entry) return { ok: false, error: 'РќРµС‚ РЅР°С‡РёСЃР»РµРЅРёР№ РґР»СЏ СЌС‚РѕРіРѕ С‡РµР»РѕРІРµРєР°.' }
  if (entry.total <= 0) return { ok: false, error: 'РЎСѓРјРјР° РїСЂРµРјРёРё вЂ” 0.' }

  const config = premiums.getConfig()
  if (!config.payoutTemplate?.enabled) {
    return { ok: false, error: 'РЎРѕРѕР±С‰РµРЅРёРµ Рѕ РІС‹РїР»Р°С‚Рµ РІС‹РєР»СЋС‡РµРЅРѕ РІ РЅР°СЃС‚СЂРѕР№РєР°С… РїСЂРµРјРёР№.' }
  }

  const member = await guild.members.fetch(String(userId)).catch(() => null)
  if (!member?.user) return { ok: false, error: 'РЈС‡Р°СЃС‚РЅРёРє РЅРµ РЅР°Р№РґРµРЅ РЅР° СЃРµСЂРІРµСЂРµ.' }

  const text = String(config.payoutTemplate.text || '')
    .replace(/\{РЅРёРє\}|\{С„РёРѕ\}/gi, member.displayName || member.user.username || '')
    .replace(/\{СЃСѓРјРјР°\}|\{РїСЂРµРјРёСЏ\}/gi, premiumMoney(entry.total))
    .replace(/\{РїРµСЂРёРѕРґ\}|\{РЅРµРґРµР»СЏ\}/gi, report.label)
    .replace(/\{СЃРµСЂРІРµСЂ\}/gi, guild.name)

  try {
    const files = (config.payoutTemplate.images || []).map(
      (item, index) => new AttachmentBuilder(Buffer.from(item.data, 'base64'), { name: item.name || `image-${index + 1}.png` })
    )
    const chunks = splitDmText(text)
    for (let index = 0; index < chunks.length; index += 1) {
      if (index === 0 && files.length) {
        await member.user.send({ content: chunks[index], files })
      } else {
        await member.user.send(chunks[index])
      }
    }
  } catch {
    return { ok: false, error: 'РќРµ СѓРґР°Р»РѕСЃСЊ РѕС‚РїСЂР°РІРёС‚СЊ Р›РЎ вЂ” РІРѕР·РјРѕР¶РЅРѕ, Сѓ С‡РµР»РѕРІРµРєР° Р·Р°РєСЂС‹С‚С‹ Р»РёС‡РЅС‹Рµ СЃРѕРѕР±С‰РµРЅРёСЏ.' }
  }

  premiums.setIssued(guild.id, report.weekKey, entry.userId)
  log('info', 'application', `РџСЂРµРјРёСЏ РІС‹РґР°РЅР°: ${member.user.tag || member.user.id} вЂ” ${premiumMoney(entry.total)}`, {
    guildId: guild.id,
    total: entry.total,
    week: report.label
  })
  push()
  return { ok: true, total: entry.total, ...getPremiums(weekOffset) }
}

function savePremiumConfig(config) {
  try {
    return { ok: true, config: premiums.saveConfig(config) }
  } catch (error) {
    return { ok: false, error: friendly(error?.message || error) }
  }
}

function setPremiumAdjustment(payload = {}) {
  const guild = currentGuild()
  if (!guild) return { ok: false, error: 'РЎРµСЂРІРµСЂ РЅРµ РІС‹Р±СЂР°РЅ.' }
  const weekOffset = Number(payload.weekOffset) || 0
  const report = buildPremiumReport(weekOffset)
  if (!report) return { ok: false, error: 'РќРµС‚ РґР°РЅРЅС‹С… Р·Р° РЅРµРґРµР»СЋ.' }
  const saved = premiums.setAdjustment({
    guildId: guild.id,
    weekKey: report.weekKey,
    userId: payload.userId,
    itemId: payload.itemId,
    removed: payload.removed,
    count: payload.count
  })
  if (!saved) return { ok: false, error: 'РќРµ СѓРґР°Р»РѕСЃСЊ СЃРѕС…СЂР°РЅРёС‚СЊ РёР·РјРµРЅРµРЅРёРµ.' }
  return getPremiums(weekOffset)
}

function getDesign() {
  return { ok: true, ...design.getConfig() }
}

function saveDesign(config) {
  try {
    return { ok: true, ...design.saveConfig(config) }
  } catch (error) {
    return { ok: false, error: friendly(error?.message || error) }
  }
}

function findHireLogChannel(guild) {
  return findTextChannel(guild, /Р»РѕРі[^Р°-СЏС‘]*РїСЂРёРЅСЏС‚|РїСЂРёРЅСЏС‚[^Р°-СЏС‘]*Р»РѕРі/i) || findTextChannel(guild, /РїСЂРёРЅСЏС‚/i)
}

async function submitHire({ recruiterId, recruiterNick, hireeNick, image, extras = [] } = {}) {
  if (!client?.isReady()) return { ok: false, error: 'Р‘РѕС‚ РЅРµ Р·Р°РїСѓС‰РµРЅ.' }
  const guild = currentGuild()
  if (!guild) return { ok: false, error: 'РЎРµСЂРІРµСЂ РЅРµ РІС‹Р±СЂР°РЅ.' }
  const channel = findHireLogChannel(guild)
  if (!channel || !channel.isTextBased?.()) {
    return { ok: false, error: 'РљР°РЅР°Р» В«Р»РѕРі-РїСЂРёРЅСЏС‚С‹С…В» РЅРµ РЅР°Р№РґРµРЅ.' }
  }

  const nick = String(recruiterNick || '').trim()
  const hiree = String(hireeNick || '').trim()
  if (!nick) return { ok: false, error: 'РЈРєР°Р¶РёС‚Рµ РІР°С€ РёРіСЂРѕРІРѕР№ РЅРёРє.' }
  if (!hiree) return { ok: false, error: 'РЈРєР°Р¶РёС‚Рµ РЅРёРє РїСЂРёРЅСЏС‚РѕРіРѕ РёРіСЂРѕРєР°.' }

  const files = []
  let imageBuffer = null
  if (image?.data) {
    const buffer = Buffer.from(String(image.data), 'base64')
    if (buffer.length && buffer.length <= 24 * 1024 * 1024) {
      imageBuffer = buffer
      files.push(new AttachmentBuilder(buffer, { name: image.name || `hire-${Date.now()}.png` }))
    }
  }

  const now = new Date()
  const dateText = new Intl.DateTimeFormat('ru-RU', {
    timeZone: REPORT_TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(now)

  const embed = new EmbedBuilder()
    .setColor(0x2ecc71)
    .setTitle('рџ§ѕ РљР°РґСЂРѕРІС‹Р№ Р°СѓРґРёС‚')
    .setDescription(`**${nick}** РїСЂРёРЅСЏР» ${dateText} С‡РµР»РѕРІРµРєР° **${hiree}**`)
    .setTimestamp()
  const extraList = Array.isArray(extras) ? extras.filter(item => item && item.value) : []
  if (extraList.length) {
    embed.addFields(
      extraList.slice(0, 10).map(item => ({
        name: truncate(item.label, 256),
        value: truncate(item.value, 1024),
        inline: false
      }))
    )
  }
  if (files.length) embed.setImage(`attachment://${files[0].name}`)

  const payload = { embeds: [embed] }
  if (files.length) payload.files = files
  const message = await channel.send(payload)
  const screenshotUrl = files.length ? message.attachments.first()?.url || '' : ''

  const record = hires.addHire({
    guildId: guild.id,
    recruiterId: String(recruiterId || ''),
    recruiterNick: nick,
    hireeNick: hiree,
    createdAt: now.toISOString(),
    channelId: channel.id,
    messageId: message.id,
    screenshotUrl
  }, imageBuffer)

  log('info', 'interaction', `РљР°РґСЂРѕРІС‹Р№ Р°СѓРґРёС‚: ${nick} РїСЂРёРЅСЏР» ${hiree}`, {
    guildId: guild.id,
    channelId: channel.id,
    messageId: message.id,
    recruiterId: recruiterId || undefined
  })
  push()
  return { ok: true, messageId: message.id, channelId: channel.id, record }
}

function buildHireDigestEmbed(guild, dateKey) {
  const items = hires.daily(guild?.id || '', dateKey)
  const byRecruiter = new Map()
  for (const item of items) {
    const key = item.recruiterId || item.recruiterNick
    if (!byRecruiter.has(key)) {
      byRecruiter.set(key, { name: item.recruiterNick || item.recruiterId, hirees: [] })
    }
    byRecruiter.get(key).hirees.push(item.hireeNick)
  }

  const embed = new EmbedBuilder()
    .setColor(items.length ? 0x2ecc71 : 0x5865f2)
    .setTitle(`рџ“‹ РљР°РґСЂРѕРІС‹Р№ Р°СѓРґРёС‚ В· ${formatReportDate(dateKey)}`)
    .setFooter({ text: 'FoxBot вЂў СЃРІРѕРґРєР° РїРѕ РїСЂРёС‘РјСѓ вЂў 23:30' })
    .setTimestamp()

  if (!items.length) return embed.setDescription('РЎРµРіРѕРґРЅСЏ РїСЂРёС‘РјРѕРІ РЅРµ Р±С‹Р»Рѕ.')

  embed.setDescription(`Р’СЃРµРіРѕ РїСЂРёРЅСЏС‚Рѕ: **${items.length}** В· РЎРѕС‚СЂСѓРґРЅРёРєРѕРІ: **${byRecruiter.size}**`)
  embed.addFields(
    [...byRecruiter.values()].slice(0, 20).map(row => ({
      name: truncate(`${row.name} вЂ” ${row.hirees.length}`, 256),
      value: truncate(row.hirees.slice(0, 12).map(name => `вЂў ${name}`).join('\n') || 'вЂ”', 1024),
      inline: false
    }))
  )
  return embed
}

async function checkHireDigest() {
  if (hireDigestSending || !client?.isReady()) return
  const guild = currentGuild()
  if (!guild) return
  const now = moscowParts()
  if (!now.dateKey) return

  const meta = hires.getMeta()
  if (!meta.lastDigestDate) {
    hires.setMeta({ lastDigestDate: moscowParts(Date.now() - 86_400_000).dateKey })
    return
  }
  const shouldSend =
    now.hour === 23 && now.minute >= 30 && now.minute < 35 && meta.lastDigestDate < now.dateKey
  if (!shouldSend) return

  hireDigestSending = true
  try {
    const channel = findHireLogChannel(guild)
    if (!channel) return
    await channel.send({ embeds: [buildHireDigestEmbed(guild, now.dateKey)] })
    hires.setMeta({ lastDigestDate: now.dateKey })
    log('info', 'report', `РљР°РґСЂРѕРІР°СЏ СЃРІРѕРґРєР° Р·Р° ${now.dateKey} РѕС‚РїСЂР°РІР»РµРЅР°`)
  } catch (error) {
    console.error('Hire digest failed:', error)
  } finally {
    hireDigestSending = false
  }
}

function getHires() {
  const guild = currentGuild()
  const guildId = guild?.id || ''
  try {
    return {
      ok: true,
      entries: hires.listHires(guildId).slice(0, 100),
      stats: hires.stats(guildId)
    }
  } catch (error) {
    return { ok: false, error: friendly(error?.message || error), entries: [], stats: [] }
  }
}

function getStats() {
  try {
    const guild = currentGuild()
    return {
      ok: true,
      ...stats.summarize(),
      points: buildPointsSummary(guild?.id || '')
    }
  } catch (error) {
    return {
      ok: false,
      error: friendly(error?.message || error),
      users: [],
      activeVoice: 0,
      updatedAt: Date.now(),
      points: { total: { week: 0, month: 0, all: 0 }, events: [], users: [] }
    }
  }
}

async function waitReady(ms = 5000) {
  const started = Date.now()
  while (client && !client.isReady() && Date.now() - started < ms) {
    await new Promise(resolve => setTimeout(resolve, 100))
  }
}

module.exports = {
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
  deleteReport,
  publishMyStatsPanel,
  publishActivityPanel,
  getActivity,
  getHireImage,
  deleteActivity,
  getActivityImage,
  publishPremiumPanel,
  getPremiums,
  savePremiumConfig,
  setPremiumAdjustment,
  payPremium,
  getDesign,
  saveDesign,
  getStats,
  isRunning,
  waitReady,
  getState: buildState,
  getLightState: buildLightState,
  getLogs,
  clearLogs
}

