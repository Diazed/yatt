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
  setMockSetting,
} from './helpers/app'

test.describe('Dashboard Timer, Timeline & Complex Dialogs', () => {
  test('pauses, resumes, and stops active timer from bottom bar', async ({ page }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    // Disable worklog prompt so stopping is direct
    await setMockSetting(page, 'gitlab_bidi_worklog_mode', 'manual')

    const bar = activeTimerBar(page)
    await expect(bar).toBeVisible()
    await expect(bar).toContainText('Rust Backend')

    // Pause
    await bar.getByRole('button', { name: 'Pause', exact: true }).click()
    await expect(bar.getByRole('button', { name: 'Fortsetzen', exact: true })).toBeVisible()
    let state = await getMockState(page)
    expect(state.entries.find((e) => e.end_time === null)?.pauses.some((p) => p.end_time === null)).toBe(true)

    // Resume
    await bar.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
    await expect(bar.getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
    state = await getMockState(page)
    expect(state.entries.find((e) => e.end_time === null)?.pauses.some((p) => p.end_time === null)).toBe(false)

    // Stop
    await bar.getByRole('button', { name: 'Beenden', exact: true }).click()
    await expect(bar).toBeHidden()
    state = await getMockState(page)
    expect(state.entries.find((e) => e.end_time === null)).toBeUndefined()
    assertNoErrors()
  })

  test('TimeEntryActionsMenu: edit entry, split entry, delete entry (cancel & confirm)', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // Find seeded entry "Team-Abstimmung" in Heute timeline
    const entryRow = page.locator('main').locator('div').filter({ hasText: 'Team-Abstimmung' }).filter({
      has: page.getByRole('button', { name: 'Aktionen', exact: true }),
    }).last()
    await expect(entryRow).toBeVisible()

    // 1. Open "Bearbeiten" dialog and update note
    await entryRow.getByRole('button', { name: 'Aktionen', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Bearbeiten' }).click()

    const editDialog = page.getByRole('dialog').filter({ hasText: /Eintrag bearbeiten|Zeiteintrag/i })
    await expect(editDialog).toBeVisible()
    const noteField = editDialog.locator('textarea').first()
    await noteField.fill('Aktualisierte Standup-Notiz')
    await editDialog.getByRole('button', { name: 'Speichern' }).click()
    await expect(editDialog).toBeHidden()

    expect((await getMockState(page)).entries.find((e) => e.id === 'entry-2')?.note).toBe(
      'Aktualisierte Standup-Notiz'
    )

    // 2. Open "Spalten" (SplitEntryDialog) on entry-1 (UI & Frontend, 08:30 - 10:15)
    const uiEntryRow = page.locator('main').locator('div').filter({ hasText: 'UI & Frontend' }).filter({
      has: page.getByRole('button', { name: 'Aktionen', exact: true }),
    }).last()
    await uiEntryRow.getByRole('button', { name: 'Aktionen', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Spalten' }).click()

    const splitDialog = dialogByTitle(page, 'Eintrag spalten')
    await expect(splitDialog).toBeVisible()
    await expect(splitDialog).toContainText('UI & Frontend')

    // Save the 2-segment split
    const countBefore = (await getMockState(page)).entries.length
    await clearMockCalls(page)
    await splitDialog.getByRole('button', { name: 'Speichern' }).click()
    await expect(splitDialog).toBeHidden()

    expect((await getMockCalls(page, 'split_time_entry')).length).toBe(1)
    expect((await getMockState(page)).entries.length).toBe(countBefore + 1)

    // 3. Delete entry: cancel first, then confirm
    await entryRow.getByRole('button', { name: 'Aktionen', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Löschen' }).click()

    const deleteDialog = dialogByTitle(page, 'Eintrag löschen')
    await expect(deleteDialog).toBeVisible()
    await deleteDialog.getByRole('button', { name: 'Abbrechen' }).click()
    await expect(deleteDialog).toBeHidden()
    expect((await getMockState(page)).entries.some((e) => e.id === 'entry-2')).toBe(true)

    await entryRow.getByRole('button', { name: 'Aktionen', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Löschen' }).click()
    await expect(deleteDialog).toBeVisible()
    await deleteDialog.getByRole('button', { name: 'Löschen' }).click()
    await expect(deleteDialog).toBeHidden()
    expect((await getMockState(page)).entries.some((e) => e.id === 'entry-2')).toBe(false)
    assertNoErrors()
  })

  test('conditional ConfirmDialog opens when restarting a timeline entry linked to a completed Todo', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // Mark todo-1 (linked to entry-1: UI & Frontend) as done in mock state
    await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      const t1 = s?.todos.find((t) => t.id === 'todo-1')
      if (t1) {
        t1.status_id = 'st-done'
        t1.status_name = 'Erledigt'
        t1.status_system_role = 'done'
      }
    })

    const uiEntryRow = page.locator('main').locator('div').filter({ hasText: 'UI & Frontend' }).filter({
      has: page.getByRole('button', { name: 'Aktionen', exact: true }),
    }).last()
    await uiEntryRow.getByRole('button', { name: 'Aktionen', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Wieder starten' }).click()

    // Conditional ConfirmDialog MUST appear!
    const confirmDialog = page.getByRole('dialog').filter({
      hasText: /ist bereits abgeschlossen/,
    })
    await expect(confirmDialog).toBeVisible()

    // Cancel -> does NOT restart
    await confirmDialog.getByRole('button', { name: 'Abbrechen' }).click()
    await expect(confirmDialog).toBeHidden()
    expect((await getMockState(page)).entries.find((e) => e.end_time === null)?.activity_id).toBe(
      'act-rust'
    )

    // Confirm -> restarts UI & Frontend on todo-1!
    await uiEntryRow.getByRole('button', { name: 'Aktionen', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Wieder starten' }).click()
    await expect(confirmDialog).toBeVisible()
    await confirmDialog.getByRole('button', { name: 'Löschen' }).click()
    await expect(confirmDialog).toBeHidden()

    await expect
      .poll(async () => (await getMockState(page)).entries.find((e) => e.end_time === null)?.activity_id)
      .toBe('act-ui')
    assertNoErrors()
  })

  test('MergeEntriesDialog appears ONLY for contiguous identical entries and merges them', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // Create a second contiguous entry for act-standup right next to entry-2
    await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      if (!s) return
      const e2 = s.entries.find((e) => e.id === 'entry-2')
      if (!e2) return
      const idx = s.entries.indexOf(e2)
      const start = new Date(`${e2.end_time}Z`)
      start.setMinutes(start.getMinutes() + 5)
      const end = new Date(start.getTime() + 15 * 60 * 1000)
      s.entries.splice(idx, 0, {
        id: 'entry-2b',
        activity_id: 'act-standup',
        start_time: start.toISOString().slice(0, 19),
        end_time: end.toISOString().slice(0, 19),
        note: 'Follow-up Standup',
        todo_id: null,
        tag_ids: ['tag-meet'],
        pauses: [],
      })
      window.dispatchEvent(new Event('timer-updated'))
    })

    const standupRow = page.locator('main').locator('div').filter({ hasText: 'Team-Abstimmung' }).filter({
      has: page.getByRole('button', { name: 'Aktionen', exact: true }),
    }).last()
    await standupRow.getByRole('button', { name: 'Aktionen', exact: true }).click()

    const mergeItem = page.getByRole('menuitem', { name: /2 Einträge zusammenführen/ })
    await expect(mergeItem).toBeVisible()
    await mergeItem.click()

    const mergeDialog = dialogByTitle(page, 'Einträge zusammenführen')
    await expect(mergeDialog).toBeVisible()
    await expect(mergeDialog).toContainText('Team-Abstimmung')

    // Switch between Global and Pro Lücke tabs
    await mergeDialog.getByRole('button', { name: 'Pro Lücke' }).click()
    await expect(mergeDialog).toContainText('Lücke ·')
    await mergeDialog.getByRole('button', { name: 'Global' }).click()

    await clearMockCalls(page)
    await mergeDialog.getByRole('button', { name: 'Zusammenführen' }).click()
    await expect(mergeDialog).toBeHidden()

    expect((await getMockCalls(page, 'process_contiguous_entries')).length).toBe(1)
    const state = await getMockState(page)
    expect(state.entries.filter((e) => e.activity_id === 'act-standup').length).toBe(1)
    assertNoErrors()
  })

  test('DayAdjustmentDialog opens from header progress widget, saves adjustment, and can reset it', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // Click TopNavProgressWidget in header
    const progressWidget = page.locator('header [role="button"]').first()
    await progressWidget.click()

    const dialog = dialogByTitle(page, 'Soll-Zeit / Abwesenheit anpassen')
    await expect(dialog).toBeVisible()

    // Click 0h preset & fill note
    await dialog.getByRole('button', { name: /0h/ }).click()
    await dialog.getByPlaceholder(/Urlaub, Gleittag/i).fill('E2E Gleittag')
    await dialog.getByRole('button', { name: 'Speichern' }).click()
    await expect(dialog).toBeHidden()

    let state = await getMockState(page)
    expect(state.dayAdjustments.length).toBe(1)
    expect(state.dayAdjustments[0].target_minutes).toBe(0)
    expect(state.dayAdjustments[0].note).toBe('E2E Gleittag')

    // Re-open -> now shows "Tages-Soll bearbeiten" with "Zurücksetzen" button
    await expect(progressWidget).toContainText('/0h')
    await progressWidget.click()
    const editDialog = dialogByTitle(page, 'Tages-Soll bearbeiten')
    await expect(editDialog).toBeVisible()
    await editDialog.getByRole('button', { name: 'Zurücksetzen' }).click()
    await expect(editDialog).toBeHidden()

    state = await getMockState(page)
    expect(state.dayAdjustments.length).toBe(0)
    assertNoErrors()
  })

  test('timeline day header worked-time display updates live while timer is running', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install()
    await gotoApp(page)

    const heuteHeader = page.locator('main .card > div:first-child').filter({ hasText: 'Heute' }).first()
    await expect(heuteHeader).toBeVisible()

    const workedTimeSpan = heuteHeader.locator('span.text-primary')
    await expect(workedTimeSpan).toBeVisible()
    const initialText = await workedTimeSpan.innerText()

    await page.clock.runFor(65_000)
    await expect(workedTimeSpan).not.toHaveText(initialText)
    assertNoErrors()
  })
})
