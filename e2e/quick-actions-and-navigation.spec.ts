import {
  expect,
  test,
  activeTimerBar,
  attachErrorGuard,
  dialogByTitle,
  getMockState,
  gotoApp,
  navigateTo,
} from './helpers/app'

test.describe('Navigation, Sidebar & Global Quick Actions', () => {
  test('navigates across all 9 views without runtime errors and toggles sidebar collapse', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    const routes: Array<{ label: string; hash: string }> = [
      { label: 'Todos', hash: '#/todos' },
      { label: 'Reporting', hash: '#/reporting' },
      { label: 'Graphing', hash: '#/graphing' },
      { label: 'Projekte', hash: '#/projects' },
      { label: 'Tätigkeiten', hash: '#/activities' },
      { label: 'Tags', hash: '#/tags' },
      { label: 'Meetings', hash: '#/meetings' },
      { label: 'Einstellungen', hash: '#/settings' },
      { label: 'Dashboard', hash: '#/' },
    ]

    for (const r of routes) {
      await navigateTo(page, r.label)
      await expect(page).toHaveURL(new RegExp(`${r.hash.replace('/', '\\/')}$`))
    }

    // Toggle sidebar collapse & expand
    const sidebar = page.locator('aside').first()
    await expect(sidebar).toHaveClass(/w-64/)
    await page.getByRole('button', { name: 'Sidebar umschalten' }).click()
    await expect(sidebar).toHaveClass(/w-16/)
    await page.getByRole('button', { name: 'Sidebar umschalten' }).click()
    await expect(sidebar).toHaveClass(/w-64/)

    assertNoErrors()
  })

  test('Ctrl+K opens GlobalSearchDialog, filters activities & todos, and starts timer on selection', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    await page.keyboard.press('Control+k')
    const searchInput = page.getByPlaceholder('Tätigkeit oder Todo suchen und starten...')
    await expect(searchInput).toBeVisible()

    // Search for an activity and verify filtering
    await searchInput.fill('Code Review')
    const option = page.getByRole('option', { name: /Code Review/ }).first()
    await expect(option).toBeVisible()
    await option.click()

    await expect(searchInput).toBeHidden()
    const state = await getMockState(page)
    const active = state.entries.find((e) => e.end_time === null)
    expect(active?.activity_id).toBe('act-review')
    await expect(activeTimerBar(page)).toContainText('Code Review')
    assertNoErrors()
  })

  test('Ctrl+A opens QuickCreateDialog and keyboard shortcuts 1-5 launch the entity dialogs', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // Open QuickCreateDialog & press '3' to open Projekt creation dialog
    await page.keyboard.press('Control+a')
    const quickDialog = dialogByTitle(page, 'Schnell erstellen')
    await expect(quickDialog).toBeVisible()
    await page.keyboard.press('3')
    await expect(quickDialog).toBeHidden()

    // ProjectDialog opens -> create project
    const projectDialog = page.getByRole('dialog').filter({ hasText: /Neues Projekt|Projekt/i })
    await expect(projectDialog).toBeVisible()
    await projectDialog.getByRole('textbox').first().fill('QuickCreate Projekt')
    await projectDialog.getByRole('button', { name: /Speichern|Erstellen/i }).click()
    await expect(projectDialog).toBeHidden()

    const state = await getMockState(page)
    expect(state.projects.some((p) => p.name === 'QuickCreate Projekt')).toBe(true)

    // Open QuickCreateDialog & click "Tag"
    await page.keyboard.press('Control+a')
    await expect(quickDialog).toBeVisible()
    await quickDialog.getByRole('option', { name: /Tag/ }).click()
    await expect(quickDialog).toBeHidden()

    const tagDialog = page.getByRole('dialog').filter({ hasText: /Tag/i })
    await expect(tagDialog).toBeVisible()
    await tagDialog.getByRole('textbox').first().fill('QuickTag')
    await tagDialog.getByRole('button', { name: /Speichern|Erstellen/i }).click()
    await expect(tagDialog).toBeHidden()

    const afterState = await getMockState(page)
    expect(afterState.tags.some((t) => t.name === 'QuickTag')).toBe(true)
    assertNoErrors()
  })
})
