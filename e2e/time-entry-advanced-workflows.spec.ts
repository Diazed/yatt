import {
  expect,
  test,
  attachErrorGuard,
  clearMockCalls,
  dialogByTitle,
  getMockCalls,
  getMockState,
  gotoApp,
} from './helpers/app'

test.describe('Time Entry Advanced Workflows', () => {
  test('TimeEntryEditDialog shows prev/next context, validates overlaps, snaps to neighbor, and adds pauses', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    const standupRow = page
      .locator('main')
      .locator('div')
      .filter({ hasText: 'Team-Abstimmung' })
      .filter({ has: page.getByRole('button', { name: 'Aktionen', exact: true }) })
      .last()
    await standupRow.getByRole('button', { name: 'Aktionen', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Bearbeiten' }).click()

    const dialog = dialogByTitle(page, 'Zeiteintrag bearbeiten')
    await expect(dialog).toBeVisible()

    // Context strip shows previous (todo-1) and next (todo-2)
    await expect(dialog.getByText('Vorheriger Eintrag')).toBeVisible()
    await expect(dialog.getByText('Dashboard-Karten und Typografie überarbeiten')).toBeVisible()
    await expect(dialog.getByText('Nachfolgender Eintrag')).toBeVisible()
    await expect(dialog.getByText('Reporting-Export als CSV beschleunigen')).toBeVisible()

    // Shift start handle left via keyboard so it overlaps entry-1
    const startHandle = dialog.locator('[data-drag-handle="start"]')
    await startHandle.focus()
    await page.keyboard.press('Shift+ArrowLeft')
    await expect(dialog.getByText(/Überschneidung/i).first()).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Speichern' })).toBeDisabled()

    // Snap back to previous entry
    await dialog.getByRole('button', { name: 'An vorherigen Eintrag andocken' }).click()
    await expect(dialog.getByRole('button', { name: 'Speichern' })).toBeEnabled()

    // Add a pause and save
    await dialog.getByRole('button', { name: 'Pause hinzufügen' }).click()
    await clearMockCalls(page)
    await dialog.getByRole('button', { name: 'Speichern' }).click()
    await expect(dialog).toBeHidden()

    expect((await getMockCalls(page, 'create_pause')).length).toBe(1)
    expect((await getMockCalls(page, 'update_time_entry')).length).toBe(1)
    assertNoErrors()
  })

  test('inserts a new time block via "Zeitblock danach einfügen" and manual insert button without inline gap rows', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // Seed a 30-min gap between entry-1 (07:30-09:15) and entry-2 (09:45-10:15)
    await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      if (!s) return
      const today = new Date().toISOString().slice(0, 10)
      const e2 = s.entries.find((e) => e.id === 'entry-2')
      if (e2) {
        e2.start_time = `${today}T09:45:00`
        e2.end_time = `${today}T10:15:00`
      }
      const e1 = s.entries.find((e) => e.id === 'entry-1')
      if (e1) {
        e1.start_time = `${today}T07:30:00`
        e1.end_time = `${today}T09:15:00`
      }
      window.dispatchEvent(new Event('timer-updated'))
    })

    // Ensure no inline "Lücke füllen" button is rendered
    await expect(page.getByRole('button', { name: /Lücke füllen/i })).toHaveCount(0)

    // Open "Zeitblock danach einfügen" from entry-1 actions menu
    const uiEntryRow = page
      .locator('main')
      .locator('div')
      .filter({ hasText: 'UI & Frontend' })
      .filter({ has: page.getByRole('button', { name: 'Aktionen', exact: true }) })
      .last()
    await uiEntryRow.getByRole('button', { name: 'Aktionen', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Zeitblock danach einfügen' }).click()

    const createDialog = dialogByTitle(page, 'Zeitblock einfügen')
    await expect(createDialog).toBeVisible()

    // Select activity
    const actInput = createDialog.getByPlaceholder(/Tätigkeit/i).first()
    await actInput.click()
    await actInput.fill('Code Review')
    await createDialog.getByRole('button', { name: /Code Review/ }).click()

    // Fill note & save
    await createDialog.locator('textarea').fill('Gap-Block Test')
    await clearMockCalls(page)
    await createDialog.getByRole('button', { name: 'Zeitblock einfügen' }).click()
    await expect(createDialog).toBeHidden()

    const calls = await getMockCalls(page, 'create_manual_time_entry')
    expect(calls.length).toBe(1)
    expect(calls[0].args.activityId).toBe('act-review')
    expect(calls[0].args.note).toBe('Gap-Block Test')

    // Also verify "+ Zeitblock einfügen" button in day header
    await page.getByRole('button', { name: 'Zeitblock einfügen' }).first().click()
    await expect(createDialog).toBeVisible()
    await createDialog.getByRole('button', { name: 'Abbrechen' }).click()
    await expect(createDialog).toBeHidden()
    assertNoErrors()
  })

  test('retroactively adds and removes Todo and Meeting links in TimeEntryEditDialog', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    const standupRow = page
      .locator('main')
      .locator('div')
      .filter({ hasText: 'Team-Abstimmung' })
      .filter({ has: page.getByRole('button', { name: 'Aktionen', exact: true }) })
      .last()
    await standupRow.getByRole('button', { name: 'Aktionen', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Bearbeiten' }).click()

    const dialog = dialogByTitle(page, 'Zeiteintrag bearbeiten')
    await expect(dialog).toBeVisible()

    // Link Todo
    await dialog.getByRole('button', { name: /Todo verknüpfen/i }).click()
    await page.getByPlaceholder('Todo suchen...').fill('Dashboard-Karten')
    await page.getByRole('button', { name: /Dashboard-Karten/i }).first().click()

    // Link Meeting
    await dialog.getByRole('button', { name: /Meeting verknüpfen/i }).click()
    await page.getByRole('button', { name: /Daily Standup/i }).first().click()

    await clearMockCalls(page)
    await dialog.getByRole('button', { name: 'Speichern' }).click()
    await expect(dialog).toBeHidden()

    let calls = await getMockCalls(page, 'update_time_entry')
    expect(calls.length).toBe(1)
    expect(calls[0].args.updateLinks).toBe(true)
    expect(calls[0].args.todoId).toBe('todo-1')
    expect(calls[0].args.meetingId).toBe('meet-1')

    // Re-open and remove both links
    await standupRow.getByRole('button', { name: 'Aktionen', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Bearbeiten' }).click()
    await expect(dialog).toBeVisible()

    await dialog.getByRole('button', { name: 'Todo-Verknüpfung entfernen' }).click()
    await dialog.getByRole('button', { name: 'Meeting-Verknüpfung entfernen' }).click()

    await clearMockCalls(page)
    await dialog.getByRole('button', { name: 'Speichern' }).click()
    await expect(dialog).toBeHidden()

    calls = await getMockCalls(page, 'update_time_entry')
    expect(calls[0].args.updateLinks).toBe(true)
    expect(calls[0].args.todoId).toBeNull()
    expect(calls[0].args.meetingId).toBeNull()
    assertNoErrors()
  })

  test('supports drag-and-drop / keyboard shifting in TimeEntryEditDialog and SplitEntryDialog', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // 1. TimeEntryEditDialog: move block via keyboard on move handle
    const uiEntryRow = page
      .locator('main')
      .locator('div')
      .filter({ hasText: 'UI & Frontend' })
      .filter({ has: page.getByRole('button', { name: 'Aktionen', exact: true }) })
      .last()
    await uiEntryRow.getByRole('button', { name: 'Aktionen', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Bearbeiten' }).click()

    const editDialog = dialogByTitle(page, 'Zeiteintrag bearbeiten')
    await expect(editDialog).toBeVisible()

    const moveHandle = editDialog.locator('[data-drag-handle="move"]')
    await moveHandle.focus()
    await page.keyboard.press('ArrowLeft')

    await clearMockCalls(page)
    await editDialog.getByRole('button', { name: 'Speichern' }).click()
    await expect(editDialog).toBeHidden()
    expect((await getMockCalls(page, 'update_time_entry')).length).toBe(1)

    // 2. SplitEntryDialog: move divider via keyboard & save
    await uiEntryRow.getByRole('button', { name: 'Aktionen', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Spalten' }).click()

    const splitDialog = dialogByTitle(page, 'Eintrag spalten')
    await expect(splitDialog).toBeVisible()

    const divider = splitDialog.locator('[data-split-divider="0"]')
    await expect(divider).toBeVisible()
    await divider.focus()
    await page.keyboard.press('Shift+ArrowRight')

    await clearMockCalls(page)
    await splitDialog.getByRole('button', { name: 'Speichern' }).click()
    await expect(splitDialog).toBeHidden()
    expect((await getMockCalls(page, 'split_time_entry')).length).toBe(1)
    assertNoErrors()
  })
})
