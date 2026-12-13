import { test as base, expect, type Locator, type Page } from '@playwright/test'
import { createCoverageReport } from '../coverage.config'

export { expect }

export const test = base.extend<{ _coverage: void }>({
  _coverage: [
    async ({ page }, use) => {
      const collect = process.env.COLLECT_COVERAGE === '1'
      if (collect) {
        await page.coverage.startJSCoverage({ resetOnNavigation: false })
      }
      await use()
      if (collect) {
        const coverageList = await page.coverage.stopJSCoverage()
        await createCoverageReport().add(coverageList)
      }
    },
    { auto: true },
  ],
})

export interface MockCall {
  cmd: string
  args: Record<string, unknown>
}

export interface MockPauseSnapshot {
  id: string
  time_entry_id: string
  start_time: string
  end_time: string | null
  counts_as_work: boolean
}

export interface MockEntrySnapshot {
  id: string
  activity_id: string
  start_time: string
  end_time: string | null
  note: string | null
  todo_id: string | null
  meeting_id?: string | null
  tag_ids: string[]
  pauses: MockPauseSnapshot[]
}

export interface MockTodoSnapshot {
  id: string
  title: string
  project_id: string | null
  activity_id: string | null
  status_id: string
  status_name: string
  status_system_role: 'todo' | 'in_progress' | 'done' | null
  gitlab_issue_id: number | null
  gitlab_state: string | null
  local_completed_while_gitlab_open: boolean
  tracked_seconds: number
  external_logged_seconds: number
  is_timer_running: boolean
  checklist_items: Array<{ id: string; title: string; is_checked: boolean }>
}

export interface MockStateSnapshot {
  projects: Array<{ id: string; name: string; icon: string | null }>
  tags: Array<{ id: string; name: string; color: string | null }>
  activities: Array<{
    id: string
    project_id: string
    name: string
    custom_fields: Array<{ id: string; field_name: string; field_value: string }>
  }>
  entries: MockEntrySnapshot[]
  dayAdjustments: Array<{ id: string; date: string; target_minutes: number; note: string | null }>
  meetings: Array<{ id: string; name: string; days_of_week: string; start_time: string; estimated_duration: number | null }>
  todoStatuses: Array<{ id: string; name: string; system_role: string | null }>
  todos: MockTodoSnapshot[]
  gitlabConnections: Array<{ id: string; name: string; base_url: string }>
  gitlabRepos: Array<{ id: string; project_id: string; path_with_namespace: string }>
  jiraConnections: Array<{ id: string; name: string; base_url: string }>
  jiraProjects: Array<{ id: string; project_id: string; jira_project_key: string }>
  settings: Array<{ key: string; value: string }>
  idleSeconds: number
}

export function attachErrorGuard(page: Page): () => void {
  const errors: string[] = []
  page.on('pageerror', (err) => {
    errors.push(`pageerror: ${err.message}`)
  })
  return () => {
    expect(errors, `Unexpected runtime errors:\n${errors.join('\n')}`).toEqual([])
  }
}

export async function gotoApp(page: Page, path = '/'): Promise<void> {
  await page.goto(path)
  await expect(page.locator('aside')).toBeVisible()
  await page.waitForFunction(() => Boolean(window.__YATT_DEV_MOCK__))
  await page.waitForFunction(
    () => (window.__YATT_DEV_MOCK__?.getCalls('get_settings').length ?? 0) >= 1
  )
}

export function activeTimerBar(page: Page): Locator {
  return page.locator('div.fixed.bottom-0.z-40')
}

export async function navigateTo(page: Page, navLabel: string): Promise<void> {
  await page.locator('aside').first().getByRole('link', { name: navLabel, exact: true }).click()
}

export function dialogByTitle(page: Page, title: string | RegExp): Locator {
  return page.getByRole('dialog').filter({
    has: page.getByRole('heading', { name: title }),
  })
}

export async function setMockIdleSeconds(page: Page, seconds: number): Promise<void> {
  await page.evaluate((s) => window.__YATT_DEV_MOCK__?.setIdleSeconds(s), seconds)
}

export async function setMockSetting(page: Page, key: string, value: string): Promise<void> {
  await page.evaluate(
    ([k, v]) => window.__YATT_DEV_MOCK__?.setSetting(k, v),
    [key, value] as const
  )
}

export async function getMockCalls(page: Page, cmd?: string): Promise<MockCall[]> {
  return page.evaluate((c) => window.__YATT_DEV_MOCK__?.getCalls(c) ?? [], cmd)
}

export async function clearMockCalls(page: Page): Promise<void> {
  await page.evaluate(() => window.__YATT_DEV_MOCK__?.clearCalls())
}

export async function getMockState(page: Page): Promise<MockStateSnapshot> {
  return page.evaluate(() => {
    const s = window.__YATT_DEV_MOCK__?.getState()
    if (!s) throw new Error('__YATT_DEV_MOCK__ not initialized')
    return JSON.parse(JSON.stringify(s)) as MockStateSnapshot
  })
}

export async function stopMockActiveTimer(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.__YATT_DEV_MOCK__?.stopActiveTimer()
    window.dispatchEvent(new Event('timer-stopped'))
    window.dispatchEvent(new Event('timer-updated'))
  })
}
