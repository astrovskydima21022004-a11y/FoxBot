'use strict'

const fs = require('node:fs')
const path = require('node:path')

const DEFAULT_DEPARTMENTS = [
  {
    key: 'recruit',
    label: 'Выбрать отдел Recruit Fox',
    title: 'Recruit Fox',
    roleId: '',
    roleName: 'Глава Кадров',
    fields: [
      { id: 'nick', label: 'Ваш игровой ник', type: 'short', required: true, max: 100 },
      { id: 'age', label: 'Ваш возраст', type: 'short', required: true, max: 3 },
      { id: 'why', label: 'Почему хотите в этот отдел?', type: 'paragraph', required: true, max: 500 }
    ]
  },
  {
    key: 'black',
    label: 'Выбрать отдел Black Fox',
    title: 'Black Fox',
    roleId: '',
    roleName: 'Управляющий Black Fox',
    fields: [
      { id: 'nick', label: 'Ваш игровой ник', type: 'short', required: true, max: 100 },
      { id: 'age', label: 'Ваш возраст', type: 'short', required: true, max: 3 },
      { id: 'why', label: 'Почему хотите в этот отдел?', type: 'paragraph', required: true, max: 500 }
    ]
  }
]

const DEFAULT_GROUPS = [
  { id: 'recruit', name: 'Recruit Fox', roleIds: [] },
  { id: 'black', name: 'Black Fox', roleIds: [] }
]

function normalizeGroups(input) {
  const list = Array.isArray(input) ? input.slice(0, 30) : []
  const result = []
  const seenIds = new Set()
  const usedRoles = new Set()
  for (const raw of list) {
    const name = String(raw?.name || '').trim().slice(0, 60)
    if (!name) continue
    let id = String(raw?.id || '')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '')
      .slice(0, 32)
    if (!id || seenIds.has(id)) id = `group${result.length}_${Math.random().toString(36).slice(2, 6)}`
    seenIds.add(id)
    const roleIds = []
    for (const roleId of Array.isArray(raw?.roleIds) ? raw.roleIds : []) {
      const value = String(roleId || '')
      if (!/^\d{5,}$/.test(value) || usedRoles.has(value) || roleIds.includes(value)) continue
      roleIds.push(value)
      usedRoles.add(value)
      if (roleIds.length >= 60) break
    }
    result.push({ id, name, roleIds })
  }
  return result
}

function defaultGroups() {
  return DEFAULT_GROUPS.map(group => ({ ...group, roleIds: [] }))
}

let filePath = ''
let store = { channelId: '', threadsChannelId: '', panel: null, departments: [], groups: [] }
let dirty = false
let timer = null
let initialized = false

function normalizeFields(input) {
  const list = Array.isArray(input) ? input.slice(0, 5) : []
  const result = []
  const seen = new Set()
  for (const raw of list) {
    const label = String(raw?.label || '').trim().slice(0, 45)
    if (!label) continue
    let id = String(raw?.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40)
    if (!id || seen.has(id)) id = `field_${result.length}_${Math.random().toString(36).slice(2, 6)}`
    seen.add(id)
    result.push({
      id,
      label,
      type: raw?.type === 'paragraph' ? 'paragraph' : 'short',
      required: raw?.required !== false,
      max: Math.min(1000, Math.max(10, Number(raw?.max) || (raw?.type === 'paragraph' ? 500 : 100)))
    })
  }
  return result
}

function normalizeDepartments(input) {
  const list = Array.isArray(input) ? input.slice(0, 5) : []
  const result = []
  const seen = new Set()
  for (const raw of list) {
    const label = String(raw?.label || '').trim().slice(0, 80)
    if (!label) continue
    let key = String(raw?.key || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 24)
    if (!key || seen.has(key)) key = `dept${result.length}`
    seen.add(key)
    const fields = normalizeFields(raw?.fields)
    result.push({
      key,
      label,
      title: String(raw?.title || label).trim().slice(0, 80),
      roleId: /^\d{5,}$/.test(String(raw?.roleId || '')) ? String(raw.roleId) : '',
      roleName: String(raw?.roleName || '').trim().slice(0, 100),
      threadRoleIds: (Array.isArray(raw?.threadRoleIds) ? raw.threadRoleIds : [])
        .map(String)
        .filter(id => /^\d{5,}$/.test(id))
        .slice(0, 20),
      fields: fields.length ? fields : normalizeFields(DEFAULT_DEPARTMENTS[0].fields)
    })
  }
  return result.length ? result : DEFAULT_DEPARTMENTS.map(item => ({ ...item, fields: item.fields.map(field => ({ ...field })) }))
}

function defaults() {
  return {
    channelId: '',
    threadsChannelId: '',
    panel: null,
    departments: DEFAULT_DEPARTMENTS.map(item => ({ ...item, fields: item.fields.map(field => ({ ...field })) })),
    groups: defaultGroups()
  }
}

function flush() {
  if (!dirty || !filePath) return
  dirty = false
  try {
    const tmp = `${filePath}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(store))
    fs.renameSync(tmp, filePath)
  } catch {
    dirty = true
  }
}

function init(dir) {
  if (initialized) return
  initialized = true
  filePath = path.join(dir, 'departments.json')
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    if (raw && typeof raw === 'object') {
      store = {
        channelId: String(raw.channelId || ''),
        threadsChannelId: String(raw.threadsChannelId || ''),
        panel: raw.panel && typeof raw.panel === 'object' ? raw.panel : null,
        departments: normalizeDepartments(raw.departments),
        groups: normalizeGroups(raw.groups)
      }
    } else {
      store = defaults()
    }
  } catch {
    store = defaults()
  }
  if (!store.departments.length) store.departments = defaults().departments
  if (!store.groups.length) store.groups = defaultGroups()
  dirty = true
  flush()
  timer = setInterval(flush, 15_000)
  if (timer.unref) timer.unref()
}

function get() {
  return {
    channelId: store.channelId || '',
    threadsChannelId: store.threadsChannelId || '',
    panel: store.panel || null,
    departments: store.departments.map(item => ({ ...item, fields: item.fields.map(field => ({ ...field })) })),
    groups: (store.groups || []).map(group => ({ ...group, roleIds: [...group.roleIds] }))
  }
}

function save(patch = {}) {
  const next = get()
  if (patch.channelId !== undefined) next.channelId = String(patch.channelId || '')
  if (patch.threadsChannelId !== undefined) next.threadsChannelId = String(patch.threadsChannelId || '')
  if (Array.isArray(patch.departments)) next.departments = normalizeDepartments(patch.departments)
  if (Array.isArray(patch.groups)) next.groups = normalizeGroups(patch.groups)
  store = { ...next, panel: store.panel }
  dirty = true
  flush()
  return get()
}

function setPanel(panel) {
  store.panel = panel && panel.channelId ? { channelId: String(panel.channelId), messageId: String(panel.messageId || '') } : null
  dirty = true
  flush()
}

module.exports = { init, get, save, setPanel, flush }
