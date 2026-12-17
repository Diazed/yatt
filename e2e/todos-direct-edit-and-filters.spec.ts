import {
  expect,
  test,
  attachErrorGuard,
  clearMockCalls,
  getMockCalls,
  getMockState,
  gotoApp,
  navigateTo,
} from './helpers/app'

interface MutableMockTodoFields {
  has_unread_updates?: boolean
  unread_reason?: string | null
  gitlab_labels?: string[]
}

test.describe('Todos Direct Editing, Update-Bubbles & List Status Filter', () => {
  test('Update-Bubble appears on Board & List, clears on opening TodoDetailDialog and via context menu', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Todos')

    // 1. Inject unread update on todo-2 -> visible on Board card and List row
    await page.evaluate(() => {
      const state = window.__YATT_DEV_MOCK__?.getState()
      const t2 = state?.todos.find((t) => t.id === 'todo-2') as
        | (typeof state extends undefined ? never : MutableMockTodoFields)
        | undefined
      if (t2) {
        t2.has_unread_updates = true
        t2.unread_reason = 'Neuer Kommentar'
      }
      window.dispatchEvent(new Event('todos-updated'))
    })

    const boardCard2 = page.locator('[data-todo-card-id="todo-2"]')
    const boardBubble2 = boardCard2.getByTestId('todo-unread-bubble')
    await expect(boardBubble2).toBeVisible()
    await expect(boardBubble2).toHaveAttribute('aria-label', 'Neuer Kommentar')

    await page.getByRole('button', { name: 'Liste', exact: true }).click()
    const listRow2 = page
      .locator('tr')
      .filter({ hasText: 'Reporting-Export als CSV beschleunigen' })
      .first()
    await expect(listRow2.getByTestId('todo-unread-bubble')).toBeVisible()

    // 2. Switch back to Board, open TodoDetailDialog for todo-2 -> mark_todo_read called & bubble clears
    await page.getByRole('button', { name: 'Board', exact: true }).click()
    await clearMockCalls(page)
    await boardCard2.getByText('Reporting-Export als CSV beschleunigen').click()

    const detailDialog = page.getByRole('dialog', { name: 'Todo', exact: true })
    await expect(detailDialog).toBeVisible()

    await expect
      .poll(async () => (await getMockCalls(page, 'mark_todo_read')).length)
      .toBe(1)
    expect((await getMockCalls(page, 'mark_todo_read'))[0].args.id).toBe('todo-2')

    await detailDialog.getByRole('button', { name: 'Schließen', exact: true }).last().click()
    await expect(detailDialog).toBeHidden()
    await expect(boardBubble2).toBeHidden()

    await page.getByRole('button', { name: 'Liste', exact: true }).click()
    await expect(listRow2.getByTestId('todo-unread-bubble')).toBeHidden()

    // 3. Inject unread update on todo-3 -> clear via right-click context menu "Als gelesen markieren"
    await page.getByRole('button', { name: 'Board', exact: true }).click()
    await page.evaluate(() => {
      const state = window.__YATT_DEV_MOCK__?.getState()
      const t3 = state?.todos.find((t) => t.id === 'todo-3') as MutableMockTodoFields | undefined
      if (t3) {
        t3.has_unread_updates = true
        t3.unread_reason = 'Status geändert'
      }
      window.dispatchEvent(new Event('todos-updated'))
    })

    const boardCard3 = page.locator('[data-todo-card-id="todo-3"]')
    const boardBubble3 = boardCard3.getByTestId('todo-unread-bubble')
    await expect(boardBubble3).toBeVisible()

    await clearMockCalls(page)
    await boardCard3.getByText('OAuth Token-Refresh Edge-Case beheben').click({ button: 'right' })
    const markReadItem = page.getByRole('menuitem', { name: 'Als gelesen markieren' })
    await expect(markReadItem).toBeVisible()
    await markReadItem.click()

    await expect
      .poll(async () => (await getMockCalls(page, 'mark_todo_read')).length)
      .toBe(1)
    expect((await getMockCalls(page, 'mark_todo_read'))[0].args.id).toBe('todo-3')
    await expect(boardBubble3).toBeHidden()

    assertNoErrors()
  })

  test('Direct Status & Labels editing on Board cards and in TodoDetailDialog View mode', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Todos')

    // 1. Board card context menu moves todo-3 to "In Arbeit"
    const boardCard3 = page.locator('[data-todo-card-id="todo-3"]')
    await clearMockCalls(page)
    await boardCard3.getByText('OAuth Token-Refresh Edge-Case beheben').click({ button: 'right' })
    await page.getByRole('menuitem', { name: 'Status wechseln' }).hover()
    await page.getByRole('menuitem', { name: 'In Arbeit' }).click()

    await expect
      .poll(async () => (await getMockCalls(page, 'move_todo')).length)
      .toBe(1)
    const moveBoardCalls = await getMockCalls(page, 'move_todo')
    expect(moveBoardCalls[0].args.id).toBe('todo-3')
    expect(moveBoardCalls[0].args.targetStatusId).toBe('st-prog')
    const inProgressCol = page
      .locator('main div.rounded-xl')
      .filter({ has: page.getByRole('heading', { name: 'In Arbeit', level: 3 }) })
      .first()
    await expect(inProgressCol.locator('[data-todo-card-id="todo-3"]')).toHaveCount(1)

    // 2. TodoDetailDialog View mode TodoLabelsPopover adds a GitLab label and toggles a local tag on todo-2
    const boardCard2 = page.locator('[data-todo-card-id="todo-2"]')
    await expect(boardCard2.getByRole('button', { name: 'Labels bearbeiten' })).toHaveCount(0)
    await boardCard2.getByText('Reporting-Export als CSV beschleunigen').click()
    const detailDialog2 = page.getByRole('dialog', { name: 'Todo', exact: true })
    await expect(detailDialog2).toBeVisible()

    await clearMockCalls(page)
    await detailDialog2.getByRole('button', { name: 'Labels bearbeiten' }).first().click()

    const labelSearch = page.getByPlaceholder('Label suchen oder hinzufügen...')
    await expect(labelSearch).toBeVisible()

    const bugOption = page.getByRole('button', { name: 'bug', exact: true })
    await expect(bugOption).toBeVisible()
    await bugOption.click()

    await expect
      .poll(async () => (await getMockCalls(page, 'update_todo_external_labels')).length)
      .toBe(1)
    const extLabelCalls = await getMockCalls(page, 'update_todo_external_labels')
    expect(extLabelCalls[0].args.todoId).toBe('todo-2')
    expect(extLabelCalls[0].args.labels).toEqual(expect.arrayContaining(['bug']))

    const frontendTagOption = page.getByRole('button', { name: 'Frontend', exact: true })
    await expect(frontendTagOption).toBeVisible()
    await frontendTagOption.click()

    await expect
      .poll(async () => (await getMockCalls(page, 'update_todo_tags')).length)
      .toBe(1)
    const tagCalls = await getMockCalls(page, 'update_todo_tags')
    expect(tagCalls[0].args.id).toBe('todo-2')
    expect(tagCalls[0].args.tagIds).toEqual(expect.arrayContaining(['tag-fe']))

    await page.keyboard.press('Escape')
    await expect(labelSearch).toBeHidden()
    await detailDialog2.getByRole('button', { name: 'Schließen', exact: true }).last().click()
    await expect(detailDialog2).toBeHidden()
    await expect(boardCard2).toContainText('bug')
    await expect(boardCard2).toContainText('Frontend')

    // 3. TodoDetailDialog View mode: change Status directly without clicking "Bearbeiten"
    await boardCard3.getByText('OAuth Token-Refresh Edge-Case beheben').click()
    const detailDialog = page.getByRole('dialog', { name: 'Todo', exact: true })
    await expect(detailDialog).toBeVisible()
    await expect(detailDialog.getByRole('button', { name: 'Bearbeiten', exact: true })).toBeVisible()

    await clearMockCalls(page)
    await detailDialog.getByRole('button', { name: 'Status ändern' }).click()
    await page.getByRole('menuitem', { name: 'Review' }).click()

    await expect
      .poll(async () => (await getMockCalls(page, 'move_todo')).length)
      .toBe(1)
    const moveDialogCalls = await getMockCalls(page, 'move_todo')
    expect(moveDialogCalls[0].args.id).toBe('todo-3')
    expect(moveDialogCalls[0].args.targetStatusId).toBe('st-rev')
    await expect(detailDialog.getByRole('button', { name: 'Bearbeiten', exact: true })).toBeVisible()
    await expect(detailDialog.getByRole('button', { name: 'Status ändern' })).toContainText('Review')

    await detailDialog.getByRole('button', { name: 'Schließen', exact: true }).last().click()
    await expect(detailDialog).toBeHidden()

    // 4. Inject a Jira todo (YATT-99), open in View mode, transition Jira status directly
    await page.evaluate(() => {
      const state = window.__YATT_DEV_MOCK__?.getState()
      if (!state) return
      const base = state.todos[0]
      state.todos.push({
        ...JSON.parse(JSON.stringify(base)),
        id: 'todo-jira-99',
        title: 'Jira Workflow direkt umstellen',
        gitlab_repo_id: null,
        gitlab_repo_path: null,
        gitlab_issue_id: null,
        gitlab_iid: null,
        gitlab_url: null,
        gitlab_state: null,
        gitlab_labels: [],
        jira_project_id: 'jp-1',
        jira_project_key: 'YATT',
        jira_issue_id: '10099',
        jira_issue_key: 'YATT-99',
        jira_url: 'https://jira.example.com/browse/YATT-99',
        jira_state: 'In Progress',
        jira_status_category: 'indeterminate',
        status_id: 'st-prog',
        status_name: 'In Arbeit',
        status_system_role: 'in_progress',
        is_timer_running: false,
      })
      window.dispatchEvent(new Event('todos-updated'))
    })

    const jiraCard = page.locator('[data-todo-card-id="todo-jira-99"]')
    await expect(jiraCard).toBeVisible()
    await jiraCard.getByText('Jira Workflow direkt umstellen').click()

    const jiraDialog = page.getByRole('dialog').filter({ hasText: 'YATT-99' })
    await expect(jiraDialog).toBeVisible()
    await expect(jiraDialog.getByRole('button', { name: 'Bearbeiten', exact: true })).toBeVisible()

    const jiraStatusBtn = jiraDialog.getByRole('button', { name: 'Jira-Status ändern' })
    await expect(jiraStatusBtn).toContainText('In Progress')

    await clearMockCalls(page)
    await jiraStatusBtn.click()
    const inReviewTransition = page.getByRole('button', { name: 'In Review', exact: true })
    await expect(inReviewTransition).toBeVisible()
    await inReviewTransition.click()

    await expect
      .poll(async () => (await getMockCalls(page, 'transition_jira_todo')).length)
      .toBe(1)
    const transitionCalls = await getMockCalls(page, 'transition_jira_todo')
    expect(transitionCalls[0].args.todoId).toBe('todo-jira-99')
    expect(transitionCalls[0].args.transitionId).toBe('22')

    await expect(jiraStatusBtn).toContainText('In Review')
    expect((await getMockState(page)).todos.find((t) => t.id === 'todo-jira-99')?.status_id).toBe(
      'st-rev'
    )

    assertNoErrors()
  })

  test('Configurable Status visibility in List View persists and restores after reload', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Todos')

    // 1. Switch to List view -> "Erledigt" (todo-4) hidden by default, badge shows 3/4
    await page.getByRole('button', { name: 'Liste', exact: true }).click()

    const statusFilterBtn = page.getByRole('button', { name: 'Status-Filter konfigurieren' })
    await expect(statusFilterBtn).toBeVisible()
    await expect(statusFilterBtn).toContainText('3/4')

    await expect(page.getByText('OAuth Token-Refresh Edge-Case beheben')).toBeVisible()
    await expect(page.getByText('Release Notes v0.2 finalisieren')).toBeHidden()

    // 2. Enable "Erledigt" -> todo-4 appears, persisted via set_setting
    await clearMockCalls(page)
    await statusFilterBtn.click()
    await page.getByRole('menuitemcheckbox', { name: /Erledigt/ }).click()

    await expect(page.getByText('Release Notes v0.2 finalisieren')).toBeVisible()
    await expect
      .poll(async () =>
        (await getMockCalls(page, 'set_setting')).some(
          (c) => c.args.key === 'todo_list_hidden_status_ids' && c.args.value === '[]'
        )
      )
      .toBe(true)

    // 3. Hide "Offen" -> todo-3 disappears, persisted via set_setting
    await clearMockCalls(page)
    await page.getByRole('menuitemcheckbox', { name: /Offen/ }).click()

    await expect(page.getByText('OAuth Token-Refresh Edge-Case beheben')).toBeHidden()
    await expect
      .poll(async () =>
        (await getMockCalls(page, 'set_setting')).some(
          (c) => c.args.key === 'todo_list_hidden_status_ids' && c.args.value === '["st-todo"]'
        )
      )
      .toBe(true)

    await page.keyboard.press('Escape')
    await expect(statusFilterBtn).toContainText('3/4')

    // 4. Reload Todos view (remount via navigation) -> configured filter & list view are restored
    await navigateTo(page, 'Dashboard')
    await navigateTo(page, 'Todos')

    await expect(statusFilterBtn).toBeVisible()
    await expect(statusFilterBtn).toContainText('3/4')
    await expect(page.getByText('OAuth Token-Refresh Edge-Case beheben')).toBeHidden()
    await expect(page.getByText('Release Notes v0.2 finalisieren')).toBeVisible()

    // 5. Test "Alle" and "Nur offene" quick buttons
    await statusFilterBtn.click()
    await page.getByRole('button', { name: 'Alle', exact: true }).click()
    await page.keyboard.press('Escape')

    await expect(page.getByText('OAuth Token-Refresh Edge-Case beheben')).toBeVisible()
    await expect(page.getByText('Release Notes v0.2 finalisieren')).toBeVisible()
    await expect(statusFilterBtn).not.toContainText('3/4')

    await statusFilterBtn.click()
    await page.getByRole('button', { name: 'Nur offene', exact: true }).click()
    await page.keyboard.press('Escape')

    await expect(page.getByText('OAuth Token-Refresh Edge-Case beheben')).toBeVisible()
    await expect(page.getByText('Release Notes v0.2 finalisieren')).toBeHidden()
    await expect(statusFilterBtn).toContainText('3/4')

    assertNoErrors()
  })
})
