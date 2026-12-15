import type { MockHandler, MockState } from './types'
import type { MockStatusMappingRule } from './typesIntegrations'
import { asOptStr, asStr, asStrArr, genId } from './helpers'

const parseRules = (
  rawRules: unknown,
  rawLabels: unknown
): { rules: MockStatusMappingRule[]; values: string[] } => {
  if (Array.isArray(rawRules)) {
    const rules = rawRules
      .filter((r): r is MockStatusMappingRule => Boolean(r && typeof r === 'object' && 'value' in r))
      .map((r) => ({ value: String(r.value), auto_apply: Boolean(r.auto_apply) }))
    return { rules, values: rules.map((r) => r.value) }
  }
  const values = asStrArr(rawLabels)
  return { rules: values.map((value) => ({ value, auto_apply: true })), values }
}

export const createTodoStatusHandlers = (state: MockState): Record<string, MockHandler> => ({
  get_todo_statuses: () => [...state.todoStatuses].sort((a, b) => a.sort_order - b.sort_order),
  create_todo_status: (args) => {
    const gl = parseRules(args.gitlabLabelRules, args.gitlabLabels)
    const jira = parseRules(args.jiraStatusRules, args.jiraStatuses)
    const status = {
      id: genId('st'),
      name: asStr(args.name),
      color: asOptStr(args.color),
      sort_order: state.todoStatuses.length,
      system_role: null,
      gitlab_labels: gl.values,
      gitlab_label_rules: gl.rules,
      jira_statuses: jira.values,
      jira_status_rules: jira.rules,
    }
    state.todoStatuses.push(status)
    return status
  },
  update_todo_status: (args) => {
    const st = state.todoStatuses.find((s) => s.id === args.id)
    if (st) {
      const hasGl = Array.isArray(args.gitlabLabelRules) || Array.isArray(args.gitlabLabels)
      const hasJira = Array.isArray(args.jiraStatusRules) || Array.isArray(args.jiraStatuses)
      const gl = hasGl ? parseRules(args.gitlabLabelRules, args.gitlabLabels) : null
      const jira = hasJira ? parseRules(args.jiraStatusRules, args.jiraStatuses) : null
      Object.assign(st, {
        name: asStr(args.name),
        color: asOptStr(args.color),
        ...(gl ? { gitlab_labels: gl.values, gitlab_label_rules: gl.rules } : {}),
        ...(jira ? { jira_statuses: jira.values, jira_status_rules: jira.rules } : {}),
      })
    }
    return st
  },
  reorder_todo_statuses: (args) => {
    asStrArr(args.statusIds).forEach((id, idx) => {
      const st = state.todoStatuses.find((s) => s.id === id)
      if (st) st.sort_order = idx
    })
    return [...state.todoStatuses].sort((a, b) => a.sort_order - b.sort_order)
  },
  delete_todo_status: (args) => {
    state.todoStatuses = state.todoStatuses.filter((s) => s.id !== args.id)
  },
  get_external_mapping_options: () => ({
    gitlab_labels: ['backend', 'frontend', 'In Review', 'performance', 'bug'],
    jira_statuses: ['To Do', 'In Progress', 'In Review', 'Done'],
  }),
})
