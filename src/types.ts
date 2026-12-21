export type BotInfo = {
  id: string
  name: string
  discriminator?: string
  avatar?: string | null
}

export type GuildSummary = {
  id: string
  name: string
  icon?: string | null
  members: number
}

export type GuildRole = {
  id: string
  name: string
  color: string
  position: number
  managed: boolean
}

export type GuildChannel = {
  id: string
  name: string
  type: 'text' | 'voice' | 'category'
  categoryId?: string | null
  category?: string | null
}

export type GuildMember = {
  id: string
  username: string
  displayName: string
  avatar?: string | null
  isBot: boolean
  joinedAt?: string | null
  status?: string
  roles: string[]
}

export type ApplicationStatus = 'pending' | 'approved' | 'rejected'

export type ApplicationAnswer = {
  label: string
  value: string
}

export type ApplicationQuestion = {
  id: string
  label: string
  style: 'short' | 'paragraph'
  max: number
}

export type Application = {
  id: string
  guildId: string
  userId: string
  username: string
  displayName: string
  avatar?: string | null
  answers: ApplicationAnswer[]
  status: ApplicationStatus
  createdAt: string
  reviewedAt?: string | null
  reviewedBy?: string | null
  reviewChannelId?: string | null
  reviewMessageId?: string | null
}

export type ApplicationApproveDm = {
  enabled: boolean
  mode: 'text' | 'embed'
  title: string
  color: string
  text: string
  text2: string
  images: Array<{ name: string; data?: string; file?: string }>
  images2: Array<{ name: string; data?: string; file?: string }>
}

export type ApplicationConfig = {
  applyChannelId: string
  reviewChannelId: string
  approveRoleIds: string[]
  approveDm: ApplicationApproveDm
  questions: ApplicationQuestion[]
}

export type ActionResult = {
  ok: boolean
  error?: string
  message?: string
}

export type LogEntry = {
  at: string
  level: 'info' | 'warn' | 'error'
  category: string
  message: string
  details?: Record<string, unknown> | string
}

export type StatsPeriod = {
  week: number
  month: number
  all: number
}

export type StatsUser = {
  userId: string
  name: string
  messages: StatsPeriod
  voice: StatsPeriod
  lastSeen: number
}

export type PointsSummary = {
  total: StatsPeriod
  events: Array<{ key: string; label: string; points: StatsPeriod; count: StatsPeriod }>
  users: Array<{ userId: string; name: string; points: StatsPeriod; count: StatsPeriod }>
}

export type StatsPayload = {
  ok: boolean
  error?: string
  users: StatsUser[]
  activeVoice: number
  activeSessions?: Array<{ userId: string; at: number }>
  updatedAt: number
  points?: PointsSummary
}

export type HireRecord = {
  id: string
  guildId: string
  recruiterId: string
  recruiterNick: string
  hireeNick: string
  createdAt: string
  channelId: string
  messageId: string
  screenshotUrl: string
}

export type HireStat = {
  userId: string
  name: string
  week: number
  month: number
  all: number
  lastAt: string
}

export type HiresPayload = {
  ok: boolean
  error?: string
  entries: HireRecord[]
  stats: HireStat[]
}

export type HireField = {
  id: string
  role: 'recruiter' | 'hiree' | 'file' | 'extra'
  label: string
  type: 'text' | 'file'
  required: boolean
  max?: number
}

export type HireConfig = {
  channelId: string
  fields: HireField[]
}

export type DepartmentField = {
  id: string
  label: string
  type: 'short' | 'paragraph'
  required: boolean
  max: number
}

export type DepartmentConfig = {
  key: string
  label: string
  title: string
  roleId: string
  roleName: string
  threadRoleIds: string[]
  fields: DepartmentField[]
}

export type DepartmentGroup = {
  id: string
  name: string
  roleIds: string[]
}

export type DepartmentsPayload = {
  ok: boolean
  error?: string
  channelId: string
  threadsChannelId?: string
  panel?: { channelId: string; messageId: string } | null
  departments: DepartmentConfig[]
  groups: DepartmentGroup[]
}

export type PromotionEntry = {
  id: string
  guildId: string
  userId: string
  username: string
  nick: string
  position: string
  days: string
  screenshotUrl: string
  status: 'pending' | 'approved' | 'rejected'
  createdAt: string
  channelId: string
  messageId: string
}

export type PromotionSummary = {
  reports: { week: number; month: number; all: number }
  hires: { week: number; month: number; all: number }
  voice: { week: number; month: number; all: number }
}

export type PromotionScreenshotPayload = {
  ok: boolean
  dataUrl?: string
  error?: string
}

export type AntiLeakWarning = {
  id: string
  guildId: string
  actorId: string
  actorName: string
  type: string
  typeLabel: string
  count: number
  windowSec: number
  stripRoles: boolean
  kick: boolean
  at: string
  seen: boolean
}

export type AntiLeakConfig = {
  enabled: boolean
  windowSec: number
  cooldownSec: number
  stripRoles: boolean
  kick: boolean
  protectChannels: boolean
  thresholds: {
    channelDelete: number
    roleDelete: number
    roleRemove: number
    ban: number
    kick: number
    bulkDelete: number
  }
  whitelistUserIds: string[]
  whitelistRoleIds: string[]
}

export type AntiLeakPayload = {
  ok: boolean
  config?: AntiLeakConfig
  warnings?: AntiLeakWarning[]
  error?: string
}

export type PromotionsPayload = {
  ok: boolean
  error?: string
  entries: PromotionEntry[]
  summaries: Record<string, PromotionSummary>
}

export type EventReport = {
  id: string
  guildId: string
  eventKey: string
  eventName: string
  time: string
  participationUrl: string
  successUrl: string
  userId: string
  username: string
  displayName: string
  avatar?: string | null
  createdAt: string
  weekStart?: string
  channelId?: string | null
  messageId?: string | null
  pFile?: string
  sFile?: string
}

export type ReportScreenshotItem = { url: string; name: string; reportId?: string; kind?: string; hireId?: string }

export type ReportGenerateGroup = {
  label: string
  folder: string
  items: ReportScreenshotItem[]
}

export type ActivityRecord = {
  id: string
  guildId: string
  userId: string
  username: string
  displayName: string
  key: string
  label: string
  createdAt: string
}

export type ActivityPayload = {
  ok: boolean
  error?: string
  records: ActivityRecord[]
}

export type DesignPanel = { color: string; style: 'primary' | 'secondary' | 'success' | 'danger' | 'keep' }
export type DesignPayload = { ok: boolean; panels?: Record<string, DesignPanel>; error?: string }

export type SupportRecord = {
  id: string
  guildId: string
  userId: string
  username: string
  displayName: string
  type: 'bug' | 'idea'
  title: string
  text: string
  createdAt: string
  status: 'new' | 'resolved'
  hasImage?: boolean
}

export type SupportPayload = { ok: boolean; records?: SupportRecord[]; error?: string }

export type PremiumItem = {
  id: string
  kind: 'activity' | 'hires' | 'reports' | 'voice'
  label: string
  count: number
  rawCount: number
  unit: number
  total: number
  removed: boolean
  overridden?: boolean
  shots: string[]
  urls?: string[]
}

export type PremiumUser = {
  userId: string
  name: string
  total: number
  calculatedTotal?: number
  totalOverridden?: boolean
  items: PremiumItem[]
}

export type PremiumConfig = {
  rates: Record<string, number>
  hireRate: number
  reportRate: number
  payoutTemplate: { enabled: boolean; text: string; images?: Array<{ name: string; data: string }> }
  voiceTiers: Array<{ hours: number; amount: number }>
}

export type PremiumReport = {
  weekKey: string
  start: number
  end: number
  label: string
  config: PremiumConfig
  issued?: Record<string, string>
  users: PremiumUser[]
}

export type PremiumsPayload = {
  ok: boolean
  error?: string
  config?: PremiumConfig
  report?: PremiumReport | null
}

export type ReportGeneratePayload = {
  root: string
  weekLabel: string
  groups: ReportGenerateGroup[]
  hiresFolder?: string
  hiresItems?: ReportScreenshotItem[]
}

export type ReportGenerateResult = {
  ok: boolean
  path?: string
  saved?: number
  skipped?: number
  error?: string
}

export type GuildData = {
  id: string
  name: string
  icon?: string | null
  description?: string | null
  memberCount: number
  cachedMembers: number
  ownerId: string
  botRolePosition: number
  createdAt?: string | null
  roles: GuildRole[]
  channels: GuildChannel[]
  members: GuildMember[]
}

export type BotState = {
  configured: boolean
  remote?: boolean
  running: boolean
  ready: boolean
  starting: boolean
  error?: string
  bot?: BotInfo | null
  guilds: GuildSummary[]
  guildId?: string | null
  guild?: GuildData | null
  applications?: Application[]
  applicationConfig?: ApplicationConfig | null
  reports?: EventReport[]
  warnings?: AntiLeakWarning[]
  logs?: LogEntry[]
}

export type RoleToggle = {
  guildId: string
  memberId: string
  roleId: string
  add: boolean
}

export type FoxBridge = {
  status: () => Promise<BotState>
  hasToken: () => Promise<boolean>
  saveToken: (token: string) => Promise<boolean>
  clearToken: () => Promise<boolean>
  getRemoteConfig: () => Promise<{ url: string; hasKey: boolean } | null>
  saveRemoteConfig: (config: { url: string; key: string }) => Promise<{ ok: boolean; error?: string }>
  clearRemoteConfig: () => Promise<boolean>
  start: () => Promise<boolean>
  stop: () => Promise<boolean>
  restart: () => Promise<boolean>
  refresh: () => Promise<boolean>
  selectGuild: (guildId: string) => Promise<boolean>
  toggleRole: (payload: RoleToggle) => Promise<boolean>
  openExternal: (url: string) => Promise<boolean>
  approveApplication: (id: string) => Promise<ActionResult>
  rejectApplication: (id: string) => Promise<ActionResult>
  saveApplicationConfig: (config: ApplicationConfig) => Promise<ActionResult>
  publishApplicationPanel: () => Promise<ActionResult>
  publishReportPanel: () => Promise<ActionResult>
  sendReportDigest: () => Promise<ActionResult & { dateKey?: string; count?: number }>
  sendAnnouncement: (payload: {
    channelId?: string
    text: string
    imageUrls?: Array<string | { data: string; name?: string }>
    mode?: 'text' | 'embed'
    title?: string
    color?: number
    roleIds?: string[]
  }) => Promise<ActionResult & { messageId?: string; channelId?: string }>
  getStats: () => Promise<StatsPayload>
  submitHire: (payload: {
    recruiterId?: string
    recruiterNick: string
    hireeNick: string
    image?: { data: string; name?: string }
    extras?: Array<{ label: string; value: string }>
  }) => Promise<ActionResult & { messageId?: string; channelId?: string }>
  getHires: () => Promise<HiresPayload>
  getHireConfig: () => Promise<{ ok: boolean; config?: HireConfig; error?: string }>
  saveHireConfig: (config: {
    channelId?: string
    fields: HireField[]
  }) => Promise<ActionResult & { config?: HireConfig }>
  publishHirePanel: () => Promise<ActionResult & { channelId?: string }>
  getDepartmentConfig: () => Promise<DepartmentsPayload>
  saveDepartmentConfig: (config: {
    channelId?: string
    threadsChannelId?: string
    departments: DepartmentConfig[]
    groups?: DepartmentGroup[]
  }) => Promise<ActionResult & { channelId?: string; threadsChannelId?: string; departments?: DepartmentConfig[]; groups?: DepartmentGroup[] }>
  publishDepartmentPanel: () => Promise<ActionResult & { channelId?: string }>
  getPromotions: () => Promise<PromotionsPayload>
  getPromotionScreenshot: (id: string) => Promise<PromotionScreenshotPayload>
  decidePromotion: (id: string, decision: 'approved' | 'rejected') => Promise<ActionResult & { entry?: PromotionEntry }>
  publishPromotionPanel: () => Promise<ActionResult & { channelId?: string }>
  getAntiLeak: () => Promise<AntiLeakPayload>
  saveAntiLeak: (config: Partial<AntiLeakConfig>) => Promise<AntiLeakPayload>
  clearAntiLeakWarnings: () => Promise<ActionResult>
  getReportRoot: () => Promise<{ ok: boolean; root?: string; error?: string }>
  pickReportRoot: () => Promise<{ ok: boolean; root?: string; error?: string }>
  generateReport: (payload: ReportGeneratePayload) => Promise<ReportGenerateResult>
  openPath: (target: string) => Promise<{ ok: boolean; error?: string }>
  deleteReport: (id: string) => Promise<ActionResult>
  setReportEvent: (id: string, eventKey: string) => Promise<ActionResult & { reports?: EventReport[] }>
  publishMyStatsPanel: () => Promise<ActionResult & { channelId?: string; messageId?: string }>
  getActivity: () => Promise<ActivityPayload>
  getActivityImage: (id: string) => Promise<{ ok: boolean; dataUrl?: string; mime?: string; error?: string }>
  getHireImage: (id: string) => Promise<{ ok: boolean; dataUrl?: string; mime?: string; error?: string }>
  deleteHire: (id: string) => Promise<ActionResult>
  deleteActivity: (id: string) => Promise<ActionResult>
  publishActivityPanel: () => Promise<ActionResult & { channelId?: string }>
  getPremiums: (week?: number) => Promise<PremiumsPayload>
  savePremiumConfig: (config: PremiumConfig) => Promise<PremiumsPayload>
  setPremiumAdjustment: (payload: {
    userId: string
    itemId: string
    removed?: boolean
    count?: number
    amount?: number | null
    weekOffset?: number
  }) => Promise<PremiumsPayload>
  publishPremiumPanel: () => Promise<ActionResult & { channelId?: string }>
  payPremium: (payload: { userId: string; weekOffset?: number }) => Promise<PremiumsPayload & { total?: number }>
  getDesign: () => Promise<DesignPayload>
  saveDesign: (panels: Record<string, DesignPanel>) => Promise<DesignPayload>
  getSupport: () => Promise<SupportPayload>
  getSupportImage: (id: string) => Promise<{ ok: boolean; dataUrl?: string; mime?: string; error?: string }>
  setSupportStatus: (id: string, status: 'new' | 'resolved') => Promise<ActionResult>
  deleteSupport: (id: string) => Promise<ActionResult>
  publishSupportPanel: () => Promise<ActionResult & { channelId?: string }>
  setReportWeek: (id: string, weekStart: string) => Promise<ActionResult>
  setReportsWeek: (ids: string[], weekStart: string) => Promise<ActionResult & { changed?: number }>
  getDmImage: (file: string) => Promise<{ ok: boolean; dataUrl?: string; error?: string }>
  winMinimize: () => Promise<boolean>
  winToggleMaximize: () => Promise<boolean>
  winClose: () => Promise<boolean>
  onState: (callback: (state: BotState) => void) => () => void
  onError: (callback: (message: string) => void) => () => void
}

declare global {
  interface Window {
    foxbot?: FoxBridge
  }
}

export const EMPTY_STATE: BotState = {
  configured: false,
  remote: false,
  running: false,
  ready: false,
  starting: false,
  guilds: [],
  guildId: null,
  guild: null
}

export function bridge(): FoxBridge | null {
  return window.foxbot ?? null
}
