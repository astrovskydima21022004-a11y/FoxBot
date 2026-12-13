import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Building2,
  ChevronRight,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react'
import {
  bridge,
  type DepartmentConfig,
  type DepartmentField,
  type DepartmentGroup,
  type DepartmentsPayload,
  type GuildData,
} from '../types'
import Select from '../components/Select'

const GROUP_COLORS = ['#ff5d73', '#54d6b3', '#7aa2ff', '#f0b429', '#c084fc', '#4dd4e0', '#f472b6', '#a3e635']

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase() || '')
    .join('')
}

export default function Departments({ guild }: { guild: GuildData }) {
  const api = bridge()
  const [data, setData] = useState<DepartmentsPayload | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [channelId, setChannelId] = useState('')
  const [threadsChannelId, setThreadsChannelId] = useState('')
  const [departments, setDepartments] = useState<DepartmentConfig[]>([])
  const [groups, setGroups] = useState<DepartmentGroup[]>([])
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null)
  const [memberQuery, setMemberQuery] = useState('')
  const [pickerGroupId, setPickerGroupId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [savedMessage, setSavedMessage] = useState<string | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [publishMessage, setPublishMessage] = useState<string | null>(null)

  const textChannels = useMemo(() => guild.channels.filter(channel => channel.type === 'text'), [guild])
  const roles = useMemo(
    () => guild.roles.filter(role => role.id !== guild.id && !role.managed),
    [guild]
  )
  const roleMap = useMemo(() => new Map(roles.map(role => [role.id, role])), [roles])
  const assignedRoles = useMemo(() => new Set(groups.flatMap(group => group.roleIds)), [groups])
  const freeRoles = useMemo(() => roles.filter(role => !assignedRoles.has(role.id)), [roles, assignedRoles])

  const load = useCallback(async () => {
    if (!api) return
    setLoading(true)
    setError(null)
    try {
      const result = await api.getDepartmentConfig()
      if (!result?.ok) {
        setError(result?.error || 'Не удалось загрузить настройки')
        return
      }
      setData(result)
      setChannelId(result.channelId || '')
      setThreadsChannelId(result.threadsChannelId || '')
      setDepartments(
        (result.departments || []).map(department => ({
          ...department,
          fields: department.fields.map(field => ({ ...field }))
        }))
      )
      setGroups((result.groups || []).map(group => ({ ...group, roleIds: [...group.roleIds] })))
      setActiveGroupId(current => {
        const list = result.groups || []
        if (current && list.some(group => group.id === current)) return current
        return list[0]?.id || null
      })
    } catch (caught) {
      setError(String((caught as Error)?.message || caught))
    } finally {
      setLoading(false)
    }
  }, [api])

  useEffect(() => {
    void load()
  }, [load])

  function updateDepartment(key: string, patch: Partial<DepartmentConfig>) {
    setDepartments(prev => prev.map(item => (item.key === key ? { ...item, ...patch } : item)))
    setSavedMessage(null)
  }

  function updateField(key: string, fieldId: string, patch: Partial<DepartmentField>) {
    setDepartments(prev =>
      prev.map(item =>
        item.key === key
          ? { ...item, fields: item.fields.map(field => (field.id === fieldId ? { ...field, ...patch } : field)) }
          : item
      )
    )
    setSavedMessage(null)
  }

  function addField(key: string) {
    setDepartments(prev =>
      prev.map(item =>
        item.key === key && item.fields.length < 5
          ? {
              ...item,
              fields: [
                ...item.fields,
                {
                  id: `field_${Date.now()}`,
                  label: 'Новое поле',
                  type: 'short',
                  required: false,
                  max: 100
                }
              ]
            }
          : item
      )
    )
    setSavedMessage(null)
  }

  function removeField(key: string, fieldId: string) {
    setDepartments(prev =>
      prev.map(item =>
        item.key === key ? { ...item, fields: item.fields.filter(field => field.id !== fieldId) } : item
      )
    )
    setSavedMessage(null)
  }

  function addDepartment() {
    setDepartments(prev => {
      if (prev.length >= 5) return prev
      return [
        ...prev,
        {
          key: `dept${prev.length + 1}`,
          label: 'Выбрать отдел',
          title: 'Новый отдел',
          roleId: '',
          roleName: '',
          threadRoleIds: [],
          fields: [
            { id: 'nick', label: 'Ваш игровой ник', type: 'short', required: true, max: 100 },
            { id: 'why', label: 'Почему хотите в этот отдел?', type: 'paragraph', required: true, max: 500 }
          ]
        }
      ]
    })
    setSavedMessage(null)
  }

  function removeDepartment(key: string) {
    setDepartments(prev => prev.filter(item => item.key !== key))
    setSavedMessage(null)
  }

  function addGroup() {
    setGroups(prev => {
      if (prev.length >= 30) return prev
      return [...prev, { id: `group_${Date.now()}`, name: 'Новый отдел', roleIds: [] }]
    })
    setSavedMessage(null)
  }

  function removeGroup(id: string) {
    setGroups(prev => prev.filter(group => group.id !== id))
    setSavedMessage(null)
  }

  function renameGroup(id: string, name: string) {
    setGroups(prev => prev.map(group => (group.id === id ? { ...group, name } : group)))
    setSavedMessage(null)
  }

  function addRoleToGroup(id: string, roleId: string) {
    setGroups(prev =>
      prev.map(group => ({
        ...group,
        roleIds:
          group.id === id
            ? group.roleIds.includes(roleId)
              ? group.roleIds
              : [...group.roleIds, roleId]
            : group.roleIds.filter(value => value !== roleId)
      }))
    )
    setSavedMessage(null)
  }

  function removeRoleFromGroup(id: string, roleId: string) {
    setGroups(prev =>
      prev.map(group =>
        group.id === id ? { ...group, roleIds: group.roleIds.filter(value => value !== roleId) } : group
      )
    )
    setSavedMessage(null)
  }

  const membersOfGroup = (group: DepartmentGroup) =>
    guild.members.filter(member => member.roles.some(roleId => group.roleIds.includes(roleId)))

  const activeGroup = useMemo(
    () => groups.find(group => group.id === activeGroupId) || groups[0] || null,
    [groups, activeGroupId]
  )
  const groupRolesOf = (member: { roles: string[] }, group: DepartmentGroup) =>
    group.roleIds.flatMap(roleId => {
      const role = roleMap.get(roleId)
      return role && member.roles.includes(role.id) ? [role] : []
    })
  const filteredMembers = useMemo(() => {
    if (!activeGroup) return []
    const query = memberQuery.trim().toLowerCase()
    const list = membersOfGroup(activeGroup)
    return query ? list.filter(member => member.displayName.toLowerCase().includes(query)) : list
  }, [activeGroup, memberQuery, guild.members])

  async function save() {
    if (!api) return
    setSaving(true)
    setSavedMessage(null)
    try {
      const result = await api.saveDepartmentConfig({ channelId, threadsChannelId, departments, groups })
      if (!result.ok) {
        setSavedMessage(result.error || 'Не удалось сохранить')
        return
      }
      setSavedMessage('Настройки сохранены')
      void load()
    } catch (caught) {
      setSavedMessage(String((caught as Error)?.message || caught))
    } finally {
      setSaving(false)
    }
  }

  async function publish() {
    if (!api) return
    setPublishing(true)
    setPublishMessage(null)
    try {
      const result = await api.publishDepartmentPanel()
      setPublishMessage(
        result.ok ? 'Панель опубликована в канале «выбор-отдела»' : result.error || 'Не удалось опубликовать'
      )
    } catch (caught) {
      setPublishMessage(String((caught as Error)?.message || caught))
    } finally {
      setPublishing(false)
    }
  }

  return (
    <div className="fox-rise flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2">
          <Building2 className="size-3.5 text-[color:var(--fox-accent)]" />
          <h3 className="text-[12px] font-bold">Отделы</h3>
        </div>
        <span className="text-[9px] text-white/30">кнопки в «выбор-отдела» · ветки и упоминание ролей</span>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="fox-btn fox-btn-ghost ml-auto flex h-8 items-center gap-1.5 px-2.5 text-[10px] disabled:opacity-50"
        >
          {loading ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
          Обновить
        </button>
      </div>

      {error && (
        <div className="rounded-[9px] border border-rose-400/20 bg-rose-400/[0.06] px-3 py-2 text-[10px] text-rose-200/80">
          {error}
        </div>
      )}

      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.06] px-3 py-2.5">
          <Users className="size-3.5 text-[color:var(--fox-accent)]" />
          <h4 className="text-[11px] font-bold">Состав отделов</h4>
          <span className="text-[8.5px] text-white/30">роли и люди, которые в них состоят</span>
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving}
            className="fox-btn fox-btn-primary ml-auto flex h-7 items-center gap-1 px-2.5 text-[9px] disabled:opacity-50"
          >
            {saving ? <Loader2 className="size-3 animate-spin" /> : <Save className="size-3" />}
            Сохранить состав
          </button>
          {savedMessage && <span className="text-[8.5px] text-emerald-200/70">{savedMessage}</span>}
        </div>

        {!groups.length ? (
          <div className="px-3 py-8 text-center text-[10px] text-white/35">Отделов нет — добавьте первый.</div>
        ) : (
          <div className="grid min-h-0 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.5fr)]">
            <div className="flex max-h-[430px] flex-col gap-1 overflow-y-auto border-b border-white/[0.06] p-2 lg:border-r lg:border-b-0">
              {groups.map((group, index) => {
                const members = membersOfGroup(group)
                const active = activeGroup?.id === group.id
                const tint = GROUP_COLORS[index % GROUP_COLORS.length]
                return (
                  <button
                    key={group.id}
                    type="button"
                    onClick={() => {
                      setActiveGroupId(group.id)
                      setPickerGroupId(null)
                      setMemberQuery('')
                    }}
                    className={`flex items-center gap-2.5 rounded-[10px] border px-2.5 py-2 text-left transition ${
                      active
                        ? 'border-white/[0.12] bg-white/[0.06]'
                        : 'border-transparent hover:border-white/[0.06] hover:bg-white/[0.03]'
                    }`}
                  >
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ background: tint, boxShadow: `0 0 10px ${tint}77` }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[10.5px] font-semibold text-white/85">
                        {group.name || 'Без названия'}
                      </span>
                      <span className="mt-0.5 flex items-center gap-2 text-[8.5px] text-white/35">
                        <span>{group.roleIds.length} рол.</span>
                        <span className="flex items-center gap-0.5">
                          <Users className="size-2.5" /> {members.length}
                        </span>
                      </span>
                    </span>
                    <ChevronRight className={`size-3.5 shrink-0 ${active ? 'text-white/50' : 'text-white/20'}`} />
                  </button>
                )
              })}
              <button
                type="button"
                onClick={addGroup}
                disabled={groups.length >= 30}
                className="mt-1 flex items-center justify-center gap-1 rounded-[10px] border border-dashed border-white/[0.1] px-2 py-2 text-[9px] font-semibold text-white/35 transition hover:border-white/25 hover:text-white/70 disabled:opacity-40"
              >
                <Plus className="size-3" /> Добавить отдел
              </button>
            </div>

            <div className="flex min-h-0 flex-col p-3">
              {!activeGroup ? (
                <div className="flex flex-1 items-center justify-center text-[10px] text-white/30">Выберите отдел</div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={activeGroup.name}
                      onChange={event => renameGroup(activeGroup.id, event.target.value)}
                      maxLength={60}
                      placeholder="Название отдела"
                      className="fox-input h-9 min-w-[160px] flex-1 px-2.5 text-[12px] font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        removeGroup(activeGroup.id)
                        setActiveGroupId(null)
                      }}
                      className="flex h-9 items-center gap-1 rounded-[9px] border border-white/[0.08] px-2.5 text-[9px] font-semibold text-white/35 transition hover:border-rose-400/30 hover:text-rose-300"
                      title="Удалить отдел"
                    >
                      <Trash2 className="size-3.5" /> Удалить
                    </button>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[8.5px]">
                    <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-white/50">
                      ролей: <span className="font-mono text-white/80">{activeGroup.roleIds.length}</span>
                    </span>
                    <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-white/50">
                      участников: <span className="font-mono text-white/80">{membersOfGroup(activeGroup).length}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setPickerGroupId(pickerGroupId === activeGroup.id ? null : activeGroup.id)}
                      className="ml-auto flex items-center gap-1 rounded-full border border-[color:var(--fox-accent)]/35 bg-[color:var(--fox-accent)]/10 px-2.5 py-1 text-[8.5px] font-semibold text-[color:var(--fox-accent-soft)]"
                    >
                      <Plus className="size-3" /> роль
                    </button>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1">
                    {activeGroup.roleIds.map(roleId => {
                      const role = roleMap.get(roleId)
                      const count = guild.members.filter(member => member.roles.includes(roleId)).length
                      return (
                        <span
                          key={roleId}
                          className="inline-flex items-center gap-1.5 rounded-[8px] border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-[9px] text-white/70"
                        >
                          <span className="size-1.5 rounded-full" style={{ background: role?.color || '#8b8b8b' }} />
                          <span className="max-w-[160px] truncate">{role?.name || roleId}</span>
                          <span className="rounded-full bg-black/30 px-1.5 py-0.5 font-mono text-[7.5px] text-white/40">
                            {count}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeRoleFromGroup(activeGroup.id, roleId)}
                            className="text-white/25 hover:text-rose-300"
                            title="Убрать роль из отдела"
                          >
                            <X className="size-2.5" />
                          </button>
                        </span>
                      )
                    })}
                    {!activeGroup.roleIds.length && (
                      <span className="text-[8.5px] text-white/25">Роли не назначены — добавьте кнопкой «роль»</span>
                    )}
                  </div>

                  {pickerGroupId === activeGroup.id && (
                    <div className="mt-2 max-h-36 overflow-y-auto rounded-[9px] border border-white/[0.08] bg-black/25 p-1">
                      {!freeRoles.length && (
                        <div className="px-2 py-1 text-[8.5px] text-white/25">Все роли уже распределены</div>
                      )}
                      {freeRoles.map(role => (
                        <button
                          key={role.id}
                          type="button"
                          onClick={() => addRoleToGroup(activeGroup.id, role.id)}
                          className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-left text-[9px] text-white/60 transition hover:bg-white/[0.05] hover:text-white/90"
                        >
                          <span className="size-1.5 rounded-full" style={{ background: role.color }} />
                          {role.name}
                          <Plus className="ml-auto size-3 text-white/30" />
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="mt-3 flex items-center gap-2">
                    <span className="text-[8px] font-semibold tracking-[0.14em] text-white/30 uppercase">Участники</span>
                    <div className="relative ml-auto w-[160px]">
                      <Search className="absolute top-1/2 left-2 size-3 -translate-y-1/2 text-white/25" />
                      <input
                        value={memberQuery}
                        onChange={event => setMemberQuery(event.target.value)}
                        placeholder="Поиск…"
                        className="fox-input h-7 w-full pl-6 text-[9px]"
                      />
                    </div>
                  </div>

                  <div className="mt-1.5 flex max-h-[260px] flex-col gap-0.5 overflow-y-auto pr-1">
                    {!filteredMembers.length && (
                      <div className="rounded-[8px] border border-white/[0.06] bg-white/[0.01] px-3 py-4 text-center text-[9px] text-white/30">
                        {memberQuery ? 'Никого не найдено' : 'В отделе нет участников с этими ролями'}
                      </div>
                    )}
                    {filteredMembers.slice(0, 100).map(member => {
                      const badges = groupRolesOf(member, activeGroup)
                      return (
                        <div
                          key={member.id}
                          className="flex items-center gap-2 rounded-[8px] px-1.5 py-1 transition-colors hover:bg-white/[0.03]"
                        >
                          {member.avatar ? (
                            <img src={member.avatar} alt="" className="size-6 shrink-0 rounded-full object-cover" />
                          ) : (
                            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white/[0.07] text-[7.5px] font-bold text-white/50">
                              {initials(member.displayName)}
                            </span>
                          )}
                          <span className="min-w-0 flex-1 truncate text-[9.5px] text-white/75">{member.displayName}</span>
                          <span className="flex flex-wrap justify-end gap-1">
                            {badges.map(role => (
                              <span
                                key={role.id}
                                className="rounded-full border px-1.5 py-0.5 text-[7.5px] font-semibold"
                                style={{ borderColor: `${role.color}55`, color: role.color }}
                              >
                                {role.name}
                              </span>
                            ))}
                          </span>
                        </div>
                      )
                    })}
                    {filteredMembers.length > 100 && (
                      <div className="px-1 text-[8px] text-white/25">и ещё {filteredMembers.length - 100}</div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-end gap-2 rounded-[11px] border border-white/[0.06] bg-white/[0.015] px-3 py-2.5">
        <div className="min-w-[220px] flex-1">
          <div className="mb-1 text-[8px] font-semibold tracking-[0.14em] text-white/30 uppercase">Канал с кнопками</div>
          <Select
            value={channelId}
            onChange={id => {
              setChannelId(id)
              setSavedMessage(null)
            }}
            options={[
              { value: '', label: 'автоматически (по имени «выбор-отдела»)' },
              ...textChannels.map(channel => ({ value: channel.id, label: `#${channel.name}` }))
            ]}
            className="w-full"
          />
        </div>
        <div className="min-w-[220px] flex-1">
          <div className="mb-1 text-[8px] font-semibold tracking-[0.14em] text-white/30 uppercase">
            Канал для заявок (ветки)
          </div>
          <Select
            value={threadsChannelId}
            onChange={id => {
              setThreadsChannelId(id)
              setSavedMessage(null)
            }}
            options={[
              { value: '', label: 'там же, где кнопки' },
              ...textChannels.map(channel => ({ value: channel.id, label: `#${channel.name}` }))
            ]}
            className="w-full"
          />
        </div>
        <button
          type="button"
          onClick={() => void publish()}
          disabled={publishing}
          className="fox-btn fox-btn-ghost flex h-9 items-center gap-1.5 px-3 text-[10.5px] disabled:opacity-50"
        >
          {publishing ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
          Опубликовать панель
        </button>
        {publishMessage && <span className="w-full text-[9px] text-white/40">{publishMessage}</span>}
      </div>

      <div className="grid gap-2.5 xl:grid-cols-2">
        {departments.map(department => (
          <section key={department.key} className="panel p-4">
            <div className="flex items-center gap-2">
              <Building2 className="size-3.5 text-[color:var(--fox-accent)]" />
              <h4 className="text-[11px] font-bold">{department.title || department.label}</h4>
              {departments.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeDepartment(department.key)}
                  className="ml-auto grid size-6 place-items-center rounded-md text-white/30 hover:text-rose-300"
                  title="Удалить отдел"
                >
                  <Trash2 className="size-3" />
                </button>
              )}
            </div>

            <div className="mt-2.5 flex flex-col gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-[8px] font-semibold tracking-[0.14em] text-white/30 uppercase">Текст кнопки</span>
                <input
                  value={department.label}
                  onChange={event => updateDepartment(department.key, { label: event.target.value.slice(0, 80) })}
                  className="fox-input h-9 w-full px-2.5 text-[11px]"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[8px] font-semibold tracking-[0.14em] text-white/30 uppercase">Название отдела в форме</span>
                <input
                  value={department.title}
                  onChange={event => updateDepartment(department.key, { title: event.target.value.slice(0, 80) })}
                  className="fox-input h-9 w-full px-2.5 text-[11px]"
                />
              </label>

              <div className="flex flex-col gap-1">
                <span className="text-[8px] font-semibold tracking-[0.14em] text-white/30 uppercase">Роль для упоминания</span>
                <Select
                  value={department.roleId}
                  onChange={id => {
                    const role = roles.find(item => item.id === id)
                    updateDepartment(department.key, { roleId: id, roleName: role?.name || department.roleName })
                  }}
                  options={[
                    { value: '', label: 'не выбрана' },
                    ...roles.map(role => ({ value: role.id, label: role.name }))
                  ]}
                  className="w-full"
                />
                {!department.roleId && department.roleName && (
                  <span className="text-[8.5px] text-white/30">
                    Поиск по имени: «{department.roleName}» (надёжнее выбрать роль выше)
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[8px] font-semibold tracking-[0.14em] text-white/30 uppercase">
                  Роли, которые добавляются в ветку
                </span>
                <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto rounded-[8px] border border-white/[0.06] bg-black/20 p-1.5">
                  {roles.map(role => {
                    const active = (department.threadRoleIds || []).includes(role.id)
                    return (
                      <button
                        key={role.id}
                        type="button"
                        onClick={() => {
                          const current = department.threadRoleIds || []
                          const next = active
                            ? current.filter(id => id !== role.id)
                            : [...current, role.id].slice(0, 20)
                          updateDepartment(department.key, { threadRoleIds: next })
                        }}
                        className={`rounded px-1.5 py-0.5 text-[8px] font-semibold transition ${
                          active
                            ? 'border border-emerald-400/40 bg-emerald-400/10 text-emerald-200/80'
                            : 'border border-white/[0.07] text-white/40 hover:text-white/70'
                        }`}
                      >
                        {role.name}
                      </button>
                    )
                  })}
                </div>
                <span className="text-[7.5px] text-white/25">
                  Если ничего не выбрано — в ветку добавляются участники с ролью отдела.
                </span>
              </div>

              <div className="mt-1">
                <div className="flex items-center gap-2">
                  <span className="text-[8px] font-semibold tracking-[0.14em] text-white/30 uppercase">Поля формы</span>
                  <button
                    type="button"
                    onClick={() => addField(department.key)}
                    disabled={department.fields.length >= 5}
                    className="fox-btn fox-btn-ghost ml-auto flex h-6 items-center gap-1 px-2 text-[9px] disabled:opacity-40"
                  >
                    <Plus className="size-2.5" /> поле
                  </button>
                </div>

                <div className="mt-1.5 flex flex-col gap-1.5">
                  {department.fields.map(field => (
                    <div
                      key={field.id}
                      className="flex flex-wrap items-center gap-1.5 rounded-[9px] border border-white/[0.06] bg-white/[0.015] px-2 py-1.5"
                    >
                      <input
                        value={field.label}
                        onChange={event =>
                          updateField(department.key, field.id, { label: event.target.value.slice(0, 45) })
                        }
                        className="fox-input h-7 min-w-[120px] flex-1 px-2 text-[10.5px]"
                      />
                      <Select
                        value={field.type}
                        onChange={value =>
                          updateField(department.key, field.id, {
                            type: value === 'paragraph' ? 'paragraph' : 'short'
                          })
                        }
                        options={[
                          { value: 'short', label: 'Короткий' },
                          { value: 'paragraph', label: 'Абзац' }
                        ]}
                        size="sm"
                        className="w-[106px]"
                      />
                      <label className="flex items-center gap-1 text-[9px] text-white/45">
                        <input
                          type="checkbox"
                          checked={field.required}
                          onChange={event =>
                            updateField(department.key, field.id, { required: event.target.checked })
                          }
                        />
                        обяз.
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={1000}
                        value={field.max}
                        onChange={event =>
                          updateField(department.key, field.id, { max: Number(event.target.value) || 100 })
                        }
                        className="fox-input h-7 w-16 px-1.5 text-[10px]"
                        title="Максимум символов"
                      />
                      <button
                        type="button"
                        onClick={() => removeField(department.key, field.id)}
                        className="grid size-7 place-items-center rounded-md text-white/30 hover:text-rose-300"
                      >
                        <Trash2 className="size-3" />
                      </button>
                    </div>
                  ))}
                  {!department.fields.length && (
                    <div className="rounded-[8px] border border-white/[0.05] bg-white/[0.012] px-2 py-2 text-center text-[9.5px] text-white/30">
                      Нет полей
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        ))}

        {departments.length < 5 && (
          <button
            type="button"
            onClick={addDepartment}
            className="flex min-h-[120px] flex-col items-center justify-center gap-1.5 rounded-[11px] border border-dashed border-white/[0.12] bg-white/[0.01] text-[10px] text-white/35 transition-colors hover:border-[color:var(--fox-accent)]/40 hover:text-white/60"
          >
            <Plus className="size-4" />
            Добавить отдел
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving}
          className="fox-btn fox-btn-primary flex h-9 items-center gap-1.5 px-4 text-[11px] disabled:opacity-50"
        >
          {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
          Сохранить настройки
        </button>
        {savedMessage && <span className="text-[9.5px] text-white/40">{savedMessage}</span>}
      </div>
    </div>
  )
}
