import {
  expect,
  test,
  attachErrorGuard,
  gotoApp,
  navigateTo,
} from './helpers/app'

test.describe('Estimation Analytics Tab (Zeitschätzungen)', () => {
  test('shows empty state when no todos have both estimate and tracked time', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    await navigateTo(page, 'Graphing')
    await page.getByRole('tab', { name: 'Zeitschätzungen' }).click()

    await expect(
      page.getByText('Noch keine Zeitschätzungen auswertbar')
    ).toBeVisible()
    assertNoErrors()
  })

  test('renders KPIs, insights, charts, and project table and updates on filter changes', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // Seed todos with estimates + actual times spanning short/medium/long buckets,
    // accurate/under/over tendencies, 2 projects + 1 without project, and 1 in-progress task
    await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      if (!s) return
      const now = new Date().toISOString().slice(0, 19)
      const base = s.todos[0]
      s.todos = [
        // 1) Done, Short (<30m): est 20m (1200s), actual 30m (1800s) -> +50% (underestimated)
        {
          ...base,
          id: 'est-1',
          title: 'Quick Bugfix',
          project_id: 'proj-yatt',
          project_name: 'YATT Desktop',
          status_id: 'st-done',
          status_name: 'Erledigt',
          status_system_role: 'done',
          estimated_seconds: 1200,
          tracked_seconds: 1800,
          external_logged_seconds: 0,
          is_timer_running: false,
          created_at: now,
          updated_at: now,
        },
        // 2) Done, Medium (30m-2h): est 60m (3600s), actual 62m (3720s) -> +3.3% (accurate at ±10%)
        {
          ...base,
          id: 'est-2',
          title: 'API Endpoint bauen',
          project_id: 'proj-yatt',
          project_name: 'YATT Desktop',
          status_id: 'st-done',
          status_name: 'Erledigt',
          status_system_role: 'done',
          estimated_seconds: 3600,
          tracked_seconds: 3720,
          external_logged_seconds: 0,
          is_timer_running: false,
          created_at: now,
          updated_at: now,
        },
        // 3) Done, Long (>2h): est 3h (10800s), actual 2h (7200s) via external_logged_seconds -> -33.3% (overestimated)
        {
          ...base,
          id: 'est-3',
          title: 'Migrations-Skript',
          project_id: 'proj-portal',
          project_name: 'Kundenportal',
          status_id: 'st-done',
          status_name: 'Erledigt',
          status_system_role: 'done',
          estimated_seconds: 10800,
          tracked_seconds: 1800,
          external_logged_seconds: 7200,
          is_timer_running: false,
          created_at: now,
          updated_at: now,
        },
        // 4) In-Progress, no project: est 1h (3600s), actual 1h30m (5400s) -> +50% (only shown when includeInProgress is checked)
        {
          ...base,
          id: 'est-4',
          title: 'Laufendes Refactoring',
          project_id: null,
          project_name: null,
          status_id: 'st-prog',
          status_name: 'In Arbeit',
          status_system_role: 'in_progress',
          estimated_seconds: 3600,
          tracked_seconds: 5400,
          external_logged_seconds: 0,
          is_timer_running: false,
          created_at: now,
          updated_at: now,
        },
      ] as typeof s.todos
    })

    await navigateTo(page, 'Graphing')
    await page.getByRole('tab', { name: 'Zeitschätzungen' }).click()

    // Default: only done tasks (3 tasks: 1 under, 1 accurate, 1 over)
    await expect(page.getByText('Analysierte Tasks')).toBeVisible()
    await expect(page.getByText('1 zu kurz · 1 im Rahmen · 1 zu lang')).toBeVisible()
    await expect(page.getByText('Trefferquote').first()).toBeVisible()
    await expect(page.getByText('Median-Abweichung').first()).toBeVisible()
    await expect(page.getByText('Empfohlener Faktor')).toBeVisible()

    // Project table lists both done projects
    await expect(page.getByRole('cell', { name: 'YATT Desktop' })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Kundenportal' })).toBeVisible()

    // Toggle "Laufende Tasks einschließen" -> now 4 tasks (2 under, 1 accurate, 1 over) + "Ohne Projekt"
    await page.getByLabel('Laufende Tasks einschließen').check()
    await expect(page.getByText('2 zu kurz · 1 im Rahmen · 1 zu lang')).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Ohne Projekt' })).toBeVisible()

    // Change tolerance corridor to "Exakt ≤ Schätzung" (0%) and then "±25 %"
    const toleranceSelect = page.getByRole('combobox').nth(1)
    await toleranceSelect.click()
    await page.getByRole('option', { name: 'Exakt ≤ Schätzung' }).click()
    await expect(page.getByText('Exakt ≤ Schätzung').first()).toBeVisible()

    await toleranceSelect.click()
    await page.getByRole('option', { name: '±25 %' }).click()
    await expect(page.getByText('Korridor ±25 %')).toBeVisible()

    // Filter to "Ohne Projekt" and then uncheck "Laufende Tasks einschließen" -> filtered empty state
    const projectSelect = page.getByRole('combobox').first()
    await projectSelect.click()
    await page.getByRole('option', { name: 'Ohne Projekt' }).click()
    await expect(page.getByText('1 zu kurz · 0 im Rahmen · 0 zu lang')).toBeVisible()

    await page.getByLabel('Laufende Tasks einschließen').uncheck()
    await expect(
      page.getByText('Keine passenden Tasks für diesen Filter')
    ).toBeVisible()

    // Click Aktualisieren button
    await page.getByRole('button', { name: 'Aktualisieren' }).click()
    await expect(
      page.getByText('Keine passenden Tasks für diesen Filter')
    ).toBeVisible()

    assertNoErrors()
  })
})
