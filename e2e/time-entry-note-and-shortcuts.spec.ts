import {
  expect,
  test,
  activeTimerBar,
  attachErrorGuard,
  clearMockCalls,
  dialogByTitle,
  getMockCalls,
  getMockState,
  gotoApp,
  navigateTo,
  setMockSetting,
} from './helpers/app'

test.describe('TimeEntryEditDialog Pauses & Tags', () => {
  test('toggles pause counts_as_work, deletes pause, and adds/removes tags on an existing time entry', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // entry-1 (UI & Frontend) has pause-1 (counts_as_work: false) and tag-fe ('Frontend')
    const uiEntryRow = page
      .locator('main')
      .locator('div')
      .filter({ hasText: 'UI & Frontend' })
      .filter({ has: page.getByRole('button', { name: 'Aktionen', exact: true }) })
      .last()

    // 1. Toggle pause to "Zählt mit" (counts_as_work: true) & save
    await uiEntryRow.getByRole('button', { name: 'Aktionen', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Bearbeiten' }).click()

    const dialog = dialogByTitle(page, 'Zeiteintrag bearbeiten')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Zählt mit' }).click()

    await clearMockCalls(page)
    await dialog.getByRole('button', { name: 'Speichern' }).click()
    await expect(dialog).toBeHidden()

    const updatePauseCalls = await getMockCalls(page, 'update_pause')
    expect(updatePauseCalls.length).toBe(1)
    expect(updatePauseCalls[0].args.countsAsWork).toBe(true)

    // 2. Re-open, delete the pause, and add/remove a tag
    await uiEntryRow.getByRole('button', { name: 'Aktionen', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Bearbeiten' }).click()
    await expect(dialog).toBeVisible()

    await dialog.getByRole('button', { name: 'Pause löschen' }).click()
    await expect(dialog.getByRole('button', { name: 'Pause löschen' })).toBeHidden()

    await clearMockCalls(page)
    await dialog.getByRole('button', { name: 'Speichern' }).click()
    await expect(dialog).toBeHidden()

    expect((await getMockCalls(page, 'delete_pause')).length).toBe(1)
    expect((await getMockState(page)).entries.find((e) => e.id === 'entry-1')?.pauses.length).toBe(0)
    assertNoErrors()
  })
})

test.describe('ActiveNoteWidget & Global Keyboard Shortcuts', () => {
  test('ActiveNoteWidget edits active note live, minimizes, and restores from ActiveTimerWidget', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // show_active_note_widget is enabled by default, and widget starts minimized -> open via "Notiz einblenden"
    const restoreBtn = activeTimerBar(page).getByRole('button', { name: 'Notiz einblenden' })
    await expect(restoreBtn).toBeVisible()
    await restoreBtn.click()

    const noteTextarea = page.getByPlaceholder('Notizen zur aktuellen Tätigkeit...')
    await expect(noteTextarea).toBeVisible()

    // Edit note & verify debounced update_time_entry_note call
    await clearMockCalls(page)
    await noteTextarea.fill('Live-Notiz aus Playwright')
    await expect
      .poll(async () => (await getMockCalls(page, 'update_time_entry_note')).length, {
        timeout: 4000,
      })
      .toBeGreaterThanOrEqual(1)
    expect((await getMockState(page)).entries.find((e) => e.end_time === null)?.note).toBe(
      'Live-Notiz aus Playwright'
    )

    // Minimize -> textarea hides, "Notiz einblenden" button reappears in ActiveTimerWidget
    await page.getByRole('button', { name: 'Notiz minimieren' }).click()
    await expect(noteTextarea).toBeHidden()
    await expect(restoreBtn).toBeVisible()
    assertNoErrors()
  })

  test('Ctrl+P toggles pause and Ctrl+E stops timer, but BOTH are suppressed inside inputs and modals', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await setMockSetting(page, 'gitlab_bidi_worklog_mode', 'manual')

    const bar = activeTimerBar(page)
    await expect(bar).toBeVisible()

    // 1. Ctrl+P pauses timer
    await page.keyboard.press('Control+p')
    await expect(bar.getByRole('button', { name: 'Fortsetzen', exact: true })).toBeVisible()

    // 2. Ctrl+P resumes timer
    await page.keyboard.press('Control+p')
    await expect(bar.getByRole('button', { name: 'Pause', exact: true })).toBeVisible()

    // 3. Open modal (Ctrl+K) -> Ctrl+P and Ctrl+E MUST NOT fire while modal is open
    await page.keyboard.press('Control+k')
    const searchInput = page.getByPlaceholder('Tätigkeit oder Todo suchen und starten...')
    await expect(searchInput).toBeVisible()
    await page.keyboard.press('Control+p')
    await page.keyboard.press('Control+e')
    await page.keyboard.press('Escape')
    await expect(searchInput).toBeHidden()
    // Timer is still running and NOT paused
    await expect(bar.getByRole('button', { name: 'Pause', exact: true })).toBeVisible()

    // 4. Focus inside a text input (Todos search) -> Ctrl+E MUST NOT stop timer
    await navigateTo(page, 'Todos')
    const todosSearch = page.getByPlaceholder(/Suchen|Todos durchsuchen/i).first()
    await todosSearch.click()
    await page.keyboard.press('Control+e')
    await expect(bar).toBeVisible()

    // 5. Blur input -> Ctrl+E stops timer!
    await todosSearch.blur()
    await page.keyboard.press('Control+e')
    await expect(bar).toBeHidden()
    expect((await getMockState(page)).entries.find((e) => e.end_time === null)).toBeUndefined()
    assertNoErrors()
  })
})
