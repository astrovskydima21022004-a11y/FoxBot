import type { EventReport } from './types'

export const WEEK_MS = 7 * 86_400_000
const MSK_OFFSET_MS = 3 * 3600_000

export const REPORT_POINTS: Record<string, number> = {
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

const SUCCESS_TO_PARTICIPATION: Record<string, string> = {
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

export type WeekRange = { start: number; end: number }

export function weekRange(base = Date.now()): WeekRange {
  const local = new Date(base + MSK_OFFSET_MS)
  const day = local.getUTCDay()
  const diff = (day + 6) % 7
  const mondayLocal = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - diff)
  const start = mondayLocal - MSK_OFFSET_MS
  return { start, end: start + WEEK_MS - 1 }
}

export function formatDateMs(value: number) {
  const date = new Date(value + MSK_OFFSET_MS)
  const day = String(date.getUTCDate()).padStart(2, '0')
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const year = date.getUTCFullYear()
  return `${day}.${month}.${year}`
}

export function formatRange(range: WeekRange) {
  return `${formatDateMs(range.start)} - ${formatDateMs(range.end)}`
}

export function inRange(value: string | number | undefined, range: WeekRange) {
  if (!value) return false
  const time = typeof value === 'number' ? value : new Date(value).getTime()
  return !Number.isNaN(time) && time >= range.start && time <= range.end
}

export function dateKeyFromMs(value: number) {
  const local = new Date(value + MSK_OFFSET_MS)
  const day = String(local.getUTCDate()).padStart(2, '0')
  const month = String(local.getUTCMonth() + 1).padStart(2, '0')
  return `${local.getUTCFullYear()}-${month}-${day}`
}

export function weekKeyOf(value: number) {
  return dateKeyFromMs(weekRange(value).start)
}

export function reportAnchor(report: { createdAt?: string; weekStart?: string }) {
  const manual = String(report.weekStart || '')
  if (/^\d{4}-\d{2}-\d{2}$/.test(manual)) {
    const [year, month, day] = manual.split('-').map(Number)
    return Date.UTC(year, month - 1, day, 9)
  }
  return new Date(report.createdAt || 0).getTime()
}

export function reportBelongsToWeek(report: { createdAt?: string; weekStart?: string }, range: WeekRange) {
  return inRange(reportAnchor(report), range)
}

export const EVENT_LABELS: Record<string, string> = {
  family_event: 'Крупное семейное мероприятие (ГМП / Похищение)',
  bizwar_win: 'Победа в бизваре',
  dangerous_season_win: 'Победа в сезоне «Особо опасные»',
  recruit_15: 'Принять 15 новых активных участников',
  raid_success: 'Успешный налёт',
  raid_participation: 'Участие в налёте',
  online_20: '20+ онлайна в семье',
  supply_participation: 'Участие в поставке/ограблении',
  supply_success: 'Ограбление/отбитие поставки — успех',
  airdrop_war_participation: 'Участие в войне за AIRDROP',
  airdrop_war_success: 'Успешное завершение войны за AirDrop',
  kraz_war_participation: 'Участие в войне за КРАЗ',
  kraz_war_success: 'Успешно привезли КРАЗ',
  fsin_capture_participation: 'Участие в захвате ФСИНа',
  robbery_win: 'Победа в Грабежах',
  robbery_participation: 'Участие в Грабежах',
  enterprise_win: 'Победа в предприятиях',
  enterprise_participation: 'Участие в предприятиях',
  razboy_win: 'Победа в Разбоях',
  razboy_participation: 'Участие в Разбоях',
  capture_success: 'Победа в точках',
  capture_participation: 'Участие в точках',
  city_win: 'Победа в Городах',
  city_participation: 'Участие в Городах'
}

export const EVENT_ALIASES: Record<string, string> = {
  atm_participation: 'robbery_participation',
  atm_success: 'robbery_win'
}

export function canonicalEventKey(key: string) {
  const value = String(key || '')
  return EVENT_ALIASES[value] || value
}

export function eventLabel(key: string, fallback = '') {
  return EVENT_LABELS[canonicalEventKey(key)] || fallback || key || 'Событие'
}

export function pointsForEvent(key: string) {
  return Number(REPORT_POINTS[canonicalEventKey(key)] || 0)
}

export function eventRateLabel(key: string) {
  const canonical = canonicalEventKey(key)
  const base = Number(REPORT_POINTS[canonical] || 0)
  const pair = SUCCESS_TO_PARTICIPATION[canonical]
  if (pair && base && REPORT_POINTS[pair]) {
    return `${base}+${REPORT_POINTS[pair]} = ${base + Number(REPORT_POINTS[pair])}`
  }
  return String(base)
}

export function isVictoryEvent(key: string) {
  return Boolean(SUCCESS_TO_PARTICIPATION[canonicalEventKey(key)])
}

export function pointsForReport(report: EventReport) {
  const key = canonicalEventKey(report.eventKey)
  const base = Number(REPORT_POINTS[key] || 0)
  const pair = SUCCESS_TO_PARTICIPATION[key]
  if (pair && base) return base + Number(REPORT_POINTS[pair] || 0)
  return base
}

export function reportScreenshots(report: EventReport) {
  if (isVictoryEvent(report.eventKey)) return [report.participationUrl].filter(Boolean)
  return [report.participationUrl, report.successUrl].filter(Boolean)
}

export function hirePoints(count: number) {
  return Math.floor(Math.max(0, count) / 15) * 10
}
