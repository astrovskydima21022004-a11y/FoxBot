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

export function pointsForReport(report: EventReport) {
  const base = pointsForEvent(report.eventKey)
  const pair = SUCCESS_TO_PARTICIPATION[report.eventKey]
  if (pair && base && report.successUrl) return base + pointsForEvent(pair)
  return base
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

export function pointsForEvent(key: string) {
  return Number(REPORT_POINTS[key] || 0)
}

export function reportScreenshots(report: EventReport) {
  return [report.participationUrl, report.successUrl].filter(Boolean)
}

export function hirePoints(count: number) {
  return Math.floor(Math.max(0, count) / 15) * 10
}
