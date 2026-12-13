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

test.describe('External Todo Conditional Dialogs', () => {
  test('TodoActivityPickerDialog opens when starting timer on a todo without activity and persists selection', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Todos')

    // Create a new todo WITHOUT project/activity
    await page.getByRole('button', { name: /Neues Todo/i }).click()
    const createDialog = dialogByTitle(page, /Neues Todo/i)
    await expect(createDialog).toBeVisible()
    await createDialog.getByPlaceholder(/Was muss erledigt werden/i).fill('Ohne Aktivität testen')
    await createDialog.getByRole('button', { name: /Erstellen|Speichern/i }).click()
    await expect(createDialog).toBeHidden()

    // Find the created todo card, hover it to reveal play button, and click start timer
    const card = page.locator('.group').filter({ hasText: 'Ohne Aktivität testen' }).first()
    await expect(card).toBeVisible()
    await card.hover()
    await card.getByRole('button', { name: 'Timer starten' }).click()

    // TodoActivityPickerDialog MUST open
    const picker = dialogByTitle(page, 'Tätigkeit zum Starten wählen')
    await expect(picker).toBeVisible()
    await expect(picker).toContainText('Ohne Aktivität testen')

    await picker.getByRole('button', { name: 'Timer starten' }).click()
    await expect(picker).toBeHidden()

    // Validate persisted activity_id and running timer
    const state = await getMockState(page)
    const createdTodo = state.todos.find((t) => t.title === 'Ohne Aktivität testen')
    expect(createdTodo?.activity_id).toBeTruthy()
    expect(createdTodo?.is_timer_running).toBe(true)

    const activeEntry = state.entries.find((e) => e.end_time === null)
    expect(activeEntry?.todo_id).toBe(createdTodo?.id)
    assertNoErrors()
  })

  test('ExternalCompleteDialog opens for open GitLab todo, supports "Nur lokal erledigen" without closing externally', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await clearMockCalls(page)

    // Active timer is on todo-2 (#42, GitLab opened). Click "Erledigt" in ActiveTimerActions.
    await page.getByRole('button', { name: 'Erledigt', exact: true }).click()

    const dialog = dialogByTitle(page, 'Externes Ticket abschließen')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('#42')
    await expect(dialog).toContainText('Reporting-Export als CSV beschleunigen')

    await dialog.getByRole('button', { name: 'Nur lokal erledigen' }).click()
    await expect(dialog).toBeHidden()

    const completeCalls = await getMockCalls(page, 'complete_external_todo')
    expect(completeCalls.length).toBe(1)
    expect(completeCalls[0].args.closeExternally).toBe(false)

    const state = await getMockState(page)
    const todo2 = state.todos.find((t) => t.id === 'todo-2')
    expect(todo2?.status_system_role).toBe('done')
    expect(todo2?.gitlab_state).toBe('opened')
    expect(todo2?.local_completed_while_gitlab_open).toBe(true)
    assertNoErrors()
  })

  test('ExternalCompleteDialog books worklog, adopts active note, and closes externally on "Erledigen & Senden"', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await setMockSetting(page, 'gitlab_bidi_close_on_complete', 'true')
    await setMockSetting(page, 'gitlab_bidi_sync_worklog', 'true')
    await setMockSetting(page, 'gitlab_bidi_worklog_mode', 'on_complete')
    await setMockSetting(page, 'gitlab_bidi_allow_comments', 'true')
    await page.evaluate(() => window.dispatchEvent(new Event('integrations-bidi-settings-updated')))
    await clearMockCalls(page)

    await page.getByRole('button', { name: 'Erledigt', exact: true }).click()

    const dialog = dialogByTitle(page, 'Externes Ticket abschließen')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('Ungebuchte Zeit ans Ticket buchen')
    await expect(dialog).toContainText('+1h 10m')

    // Click "Aktive Notiz übernehmen"
    const adoptBtn = dialog.getByRole('button', { name: 'Aktive Notiz übernehmen' })
    await expect(adoptBtn).toBeVisible()
    await adoptBtn.click()
    await expect(dialog.locator('textarea')).toHaveValue(/SQLite-Abfragen/)

    await dialog.getByRole('button', { name: 'Erledigen & Senden' }).click()
    await expect(dialog).toBeHidden()

    const wlCalls = await getMockCalls(page, 'log_external_worklog')
    expect(wlCalls.length).toBe(1)
    expect(wlCalls[0].args.todoId).toBe('todo-2')
    expect(wlCalls[0].args.seconds).toBe(4200)

    const completeCalls = await getMockCalls(page, 'complete_external_todo')
    expect(completeCalls.length).toBe(1)
    expect(completeCalls[0].args.closeExternally).toBe(true)
    expect(String(completeCalls[0].args.comment)).toContain('SQLite-Abfragen')

    const state = await getMockState(page)
    const todo2 = state.todos.find((t) => t.id === 'todo-2')
    expect(todo2?.gitlab_state).toBe('closed')
    expect(todo2?.external_logged_seconds).toBe(4200)
    assertNoErrors()
  })

  test('ExternalCompleteDialog is skipped when gitlab_bidi_close_on_complete is false', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await setMockSetting(page, 'gitlab_bidi_close_on_complete', 'false')
    await clearMockCalls(page)

    await page.getByRole('button', { name: 'Erledigt', exact: true }).click()

    await expect(dialogByTitle(page, 'Externes Ticket abschließen')).toBeHidden()
    await expect
      .poll(async () => (await getMockState(page)).todos.find((t) => t.id === 'todo-2')?.status_system_role)
      .toBe('done')
    expect((await getMockCalls(page, 'complete_external_todo')).length).toBe(0)
    assertNoErrors()
  })

  test('Worklog prompt ("Zeit ans Ticket buchen") opens when stopping timer in on_switch mode and books time', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await setMockSetting(page, 'gitlab_bidi_sync_worklog', 'true')
    await setMockSetting(page, 'gitlab_bidi_worklog_mode', 'on_switch')
    await clearMockCalls(page)

    // Stop active timer (running on todo-2 with 4200s unlogged)
    await activeTimerBar(page).getByRole('button', { name: 'Beenden', exact: true }).click()

    const prompt = dialogByTitle(page, 'Zeit ans Ticket buchen')
    await expect(prompt).toBeVisible()
    await expect(prompt).toContainText('#42')
    await expect(prompt).toContainText('+1h 10m')

    await prompt.getByRole('button', { name: 'Zeit buchen' }).click()
    await expect(prompt).toBeHidden()

    const wlCalls = await getMockCalls(page, 'log_external_worklog')
    expect(wlCalls.length).toBe(1)
    expect(wlCalls[0].args.todoId).toBe('todo-2')
    expect(wlCalls[0].args.seconds).toBe(4200)

    const state = await getMockState(page)
    expect(state.todos.find((t) => t.id === 'todo-2')?.external_logged_seconds).toBe(4200)
    assertNoErrors()
  })

  test('GitLab Merge Request defaults "Auch in GitLab abschließen" checkbox to UNCHECKED', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // Turn todo-2 into a GitLab Merge Request
    await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      const t2 = s?.todos.find((t) => t.id === 'todo-2')
      if (t2) {
        ;(t2 as unknown as { gitlab_item_type: string }).gitlab_item_type = 'merge_request'
      }
    })

    await page.getByRole('button', { name: 'Erledigt', exact: true }).click()
    const dialog = dialogByTitle(page, 'Externes Ticket abschließen')
    await expect(dialog).toBeVisible()

    const closeCheckbox = dialog.getByRole('checkbox').first()
    await expect(closeCheckbox).not.toBeChecked()

    await dialog.getByRole('button', { name: 'Abbrechen' }).click()
    await expect(dialog).toBeHidden()
    assertNoErrors()
  })

  test('Worklog mode "auto" books unlogged time silently without opening the prompt dialog', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await setMockSetting(page, 'gitlab_bidi_sync_worklog', 'true')
    await setMockSetting(page, 'gitlab_bidi_worklog_mode', 'auto')
    await clearMockCalls(page)

    await activeTimerBar(page).getByRole('button', { name: 'Beenden', exact: true }).click()

    await expect.poll(async () => (await getMockCalls(page, 'log_external_worklog')).length).toBe(1)
    await expect(dialogByTitle(page, 'Zeit ans Ticket buchen')).toBeHidden()

    const wlCalls = await getMockCalls(page, 'log_external_worklog')
    expect(wlCalls[0].args.todoId).toBe('todo-2')
    expect(wlCalls[0].args.seconds).toBe(4200)
    assertNoErrors()
  })

  test('Jira ticket in ExternalCompleteDialog shows Jira labels, books worklog, and closes in Jira', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await setMockSetting(page, 'jira_bidi_close_on_complete', 'true')
    await setMockSetting(page, 'jira_bidi_sync_worklog', 'true')
    await setMockSetting(page, 'jira_bidi_worklog_mode', 'on_complete')

    // Inject an open Jira todo
    await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      if (!s) return
      const base = s.todos[0]
      s.todos.push({
        ...JSON.parse(JSON.stringify(base)),
        id: 'todo-jira-1',
        title: 'Jira Ticket abschließen',
        gitlab_repo_id: null,
        gitlab_issue_id: null,
        gitlab_iid: null,
        gitlab_state: null,
        jira_project_id: 'jp-1',
        jira_project_key: 'YATT',
        jira_issue_id: '10099',
        jira_issue_key: 'YATT-99',
        jira_url: 'https://jira.example.com/browse/YATT-99',
        jira_state: 'In Progress',
        jira_status_category: 'indeterminate',
        tracked_seconds: 1800,
        external_logged_seconds: 0,
      })
      window.dispatchEvent(new CustomEvent('complete-todo-by-id', { detail: 'todo-jira-1' }))
    })

    const dialog = dialogByTitle(page, 'Externes Ticket abschließen')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('YATT-99')
    await expect(dialog).toContainText('Auch in Jira abschließen')
    await expect(dialog).toContainText('+30m')

    await clearMockCalls(page)
    await dialog.getByRole('button', { name: 'Erledigen & Senden' }).click()
    await expect(dialog).toBeHidden()

    expect((await getMockCalls(page, 'log_external_worklog')).length).toBe(1)
    const completeCalls = await getMockCalls(page, 'complete_external_todo')
    expect(completeCalls.length).toBe(1)
    expect(completeCalls[0].args.closeExternally).toBe(true)
    assertNoErrors()
  })

  test('TodoDetailDialog external actions: assign to me, manual worklog booking, and post comment', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // Make todo-2 assigned to someone else so "Mir zuweisen" appears
    await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      const t2 = s?.todos.find((t) => t.id === 'todo-2')
      if (t2) {
        ;(t2 as unknown as { external_assigned_to_me: boolean; external_assignee_name: string }).external_assigned_to_me = false
        ;(t2 as unknown as { external_assigned_to_me: boolean; external_assignee_name: string }).external_assignee_name = 'Alex'
      }
      window.dispatchEvent(new CustomEvent('open-todo-by-id', { detail: 'todo-2' }))
    })

    const dialog = page.getByRole('dialog').filter({ hasText: 'GitLab-Kommentare' })
    await expect(dialog).toBeVisible()
    await clearMockCalls(page)

    // 1. Click "Mir zuweisen"
    await dialog.getByRole('button', { name: 'Mir zuweisen' }).click()
    await expect.poll(async () => (await getMockCalls(page, 'assign_external_todo_to_me')).length).toBe(1)

    // 2. Manual worklog booking in TodoTimeTrackingPanel
    await dialog.getByRole('button', { name: /\+1h 10m ans Ticket buchen/ }).click()
    await expect.poll(async () => (await getMockCalls(page, 'log_external_worklog')).length).toBe(1)
    await expect(dialog).toContainText('Zeit mit Ticket synchronisiert')

    // 3. Post a comment in GitLab-Kommentare (expanded by default)
    const commentBox = dialog.getByPlaceholder('Kommentar an GitLab senden...')
    await expect(commentBox).toBeVisible()
    await commentBox.fill('E2E Testkommentar für GitLab')
    await dialog.getByRole('button', { name: 'Senden', exact: true }).click()
    await expect.poll(async () => (await getMockCalls(page, 'add_external_comment')).length).toBe(1)
    assertNoErrors()
  })
})
