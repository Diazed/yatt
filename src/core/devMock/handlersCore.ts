import type { MockHandler, MockState } from './types'
import { asOptStr, asStr, asStrArr, genId } from './helpers'

let mockAutostartEnabled = false

const createBasicHandlers = (state: MockState): Record<string, MockHandler> => ({
  get_windows_accent_color: () => '#3b82f6',
  get_idle_time: () => state.idleSeconds,
  force_exit: () => undefined,
  hide_to_tray: () => undefined,
  show_from_tray: () => undefined,
  is_autostart_enabled: () => mockAutostartEnabled,
  set_autostart_enabled: (args) => {
    mockAutostartEnabled = Boolean(args.enabled)
    return mockAutostartEnabled
  },
  check_for_update: () => null,
  install_update: () => undefined,
  update_tray_menu: () => undefined,
  get_settings: () => [...state.settings],
  set_setting: (args) => {
    const key = asStr(args.key)
    const value = asStr(args.value)
    const existing = state.settings.find((s) => s.key === key)
    if (existing) {
      existing.value = value
      return existing
    }
    const created = { key, value }
    state.settings.push(created)
    return created
  },
  get_projects: () => [...state.projects],
  create_project: (args) => {
    const project = { id: genId('proj'), name: asStr(args.name), icon: asOptStr(args.icon) }
    state.projects.push(project)
    return project
  },
  update_project: (args) => {
    const proj = state.projects.find((p) => p.id === args.id)
    if (!proj) return { id: asStr(args.id), name: asStr(args.name), icon: asOptStr(args.icon) }
    proj.name = asStr(args.name)
    proj.icon = asOptStr(args.icon)
    return proj
  },
  delete_project: (args) => { state.projects = state.projects.filter((p) => p.id !== args.id) },
  get_tags: () => [...state.tags],
  create_tag: (args) => {
    const tag = { id: genId('tag'), name: asStr(args.name), color: asOptStr(args.color) }
    state.tags.push(tag)
    return tag
  },
  update_tag: (args) => {
    const tag = state.tags.find((t) => t.id === args.id)
    if (!tag) return { id: asStr(args.id), name: asStr(args.name), color: asOptStr(args.color) }
    tag.name = asStr(args.name)
    tag.color = asOptStr(args.color)
    return tag
  },
  delete_tag: (args) => { state.tags = state.tags.filter((t) => t.id !== args.id) },
})

const createActivityHandlers = (state: MockState): Record<string, MockHandler> => {
  const resolveTags = (ids: string[]) => state.tags.filter((t) => ids.includes(t.id))
  return {
    get_activities: (args) => state.activities.filter((a) => a.project_id === args.projectId),
    get_all_activities: () => [...state.activities],
    get_recently_used_activities: (args) => state.activities.slice(0, typeof args.limit === 'number' ? args.limit : 5),
    create_activity: (args) => {
      const act = { id: genId('act'), project_id: asStr(args.projectId), name: asStr(args.name), color: asOptStr(args.color), icon: asOptStr(args.icon), custom_fields: [], default_tags: resolveTags(asStrArr(args.defaultTags)) }
      state.activities.push(act)
      return act
    },
    update_activity: (args) => {
      const act = state.activities.find((a) => a.id === args.id)
      if (!act) return state.activities[0]
      Object.assign(act, { project_id: asStr(args.projectId), name: asStr(args.name), color: asOptStr(args.color), icon: asOptStr(args.icon), default_tags: resolveTags(asStrArr(args.defaultTags)) })
      return act
    },
    delete_activity: (args) => { state.activities = state.activities.filter((a) => a.id !== args.id) },
    add_activity_custom_field: (args) => {
      const field = { id: genId('cf'), activity_id: asStr(args.activityId), field_name: asStr(args.fieldName), field_value: asStr(args.fieldValue) }
      state.activities.find((a) => a.id === args.activityId)?.custom_fields.push(field)
      return field
    },
    update_activity_custom_field: (args) => {
      const target = state.activities.flatMap((a) => a.custom_fields).find((f) => f.id === args.id)
      if (target) Object.assign(target, { field_name: asStr(args.fieldName), field_value: asStr(args.fieldValue) })
      return target ?? { id: asStr(args.id), activity_id: '', field_name: asStr(args.fieldName), field_value: asStr(args.fieldValue) }
    },
    remove_activity_custom_field: (args) => {
      for (const act of state.activities) act.custom_fields = act.custom_fields.filter((f) => f.id !== args.id)
    },
    get_all_custom_field_names: () => Array.from(new Set(state.activities.flatMap((a) => a.custom_fields.map((f) => f.field_name)))),
    get_meetings: () => [...state.meetings],
    create_meeting: (args) => {
      const meeting = { id: genId('meet'), name: asStr(args.name), days_of_week: asStr(args.daysOfWeek), start_time: asStr(args.startTime), estimated_duration: typeof args.estimatedDuration === 'number' ? args.estimatedDuration : null, auto_stop: Boolean(args.autoStop), activity_id: asOptStr(args.activityId), default_tags: resolveTags(asStrArr(args.tags)) }
      state.meetings.push(meeting)
      return meeting
    },
    update_meeting: (args) => {
      const m = state.meetings.find((item) => item.id === args.id)
      if (!m) return state.meetings[0]
      Object.assign(m, { name: asStr(args.name), days_of_week: asStr(args.daysOfWeek), start_time: asStr(args.startTime), estimated_duration: typeof args.estimatedDuration === 'number' ? args.estimatedDuration : null, auto_stop: Boolean(args.autoStop), activity_id: asOptStr(args.activityId), default_tags: resolveTags(asStrArr(args.tags)) })
      return m
    },
    delete_meeting: (args) => { state.meetings = state.meetings.filter((m) => m.id !== args.id) },
  }
}

export const createCoreHandlers = (state: MockState): Record<string, MockHandler> => ({
  ...createBasicHandlers(state),
  ...createActivityHandlers(state),
})
