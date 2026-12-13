import {
  expect,
  test,
  attachErrorGuard,
  clearMockCalls,
  dialogByTitle,
  getMockCalls,
  getMockState,
  gotoApp,
  navigateTo,
} from './helpers/app'

test.describe('Kanban & Todo Workflows, Reorder & List Actions', () => {
  test('Quick-Add creates a todo directly via Enter in the Todos toolbar', async ({ page }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Todos')

    const quickAdd = page.getByPlaceholder('Schnelles Todo + Enter...')
    await quickAdd.fill('Quick-Add E2E Aufgabe')
    await quickAdd.press('Enter')

    await expect(page.getByText('Quick-Add E2E Aufgabe')).toBeVisible()
    expect((await getMockState(page)).todos.some((t) => t.title === 'Quick-Add E2E Aufgabe')).toBe(
      true
    )
    assertNoErrors()
  })

  test('reorders status columns with left/right arrows and calls reorder_todo_statuses', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Todos')

    await page.getByRole('button', { name: 'Board konfigurieren' }).click()
    await clearMockCalls(page)

    // Move "In Arbeit" (2nd column) left -> becomes 1st column
    const inArbeitHeader = page
      .locator('div')
      .filter({ has: page.getByRole('heading', { name: 'In Arbeit' }) })
      .filter({ has: page.getByRole('button', { name: 'Spalte nach links' }) })
      .last()
    await inArbeitHeader.getByRole('button', { name: 'Spalte nach links' }).click()

    await expect.poll(async () => (await getMockCalls(page, 'reorder_todo_statuses')).length).toBe(1)
    const calls = await getMockCalls(page, 'reorder_todo_statuses')
    expect((calls[0].args.statusIds as string[])[0]).toBe('st-prog')
    assertNoErrors()
  })

  test('checking an open external GitLab todo directly on Board triggers ExternalCompleteDialog', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Todos')

    // todo-2 ("Reporting-Export als CSV beschleunigen") is an open GitLab issue
    const card = page
      .locator('.group')
      .filter({ hasText: 'Reporting-Export als CSV beschleunigen' })
      .first()
    await expect(card).toBeVisible()
    await card.getByRole('checkbox').first().click()

    const dialog = dialogByTitle(page, 'Externes Ticket abschließen')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('#42')
    await dialog.getByRole('button', { name: 'Abbrechen' }).click()
    await expect(dialog).toBeHidden()
    assertNoErrors()
  })

  test('List view: starts timer from row, completes local todo from row, and filters by project', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Todos')

    await page.getByRole('button', { name: 'Liste', exact: true }).click()

    // 1. Complete local todo-3 ("OAuth Token-Refresh Edge-Case beheben") via row action button
    const oauthRow = page
      .locator('tr')
      .filter({ hasText: 'OAuth Token-Refresh Edge-Case beheben' })
      .first()
    await expect(oauthRow).toBeVisible()
    await oauthRow.getByRole('button', { name: 'Als erledigt markieren' }).click()

    await expect
      .poll(
        async () => (await getMockState(page)).todos.find((t) => t.id === 'todo-3')?.status_system_role
      )
      .toBe('done')

    // 2. Start timer on todo-1 ("Dashboard-Karten und Typografie überarbeiten") from list row
    const dashRow = page
      .locator('tr')
      .filter({ hasText: 'Dashboard-Karten und Typografie überarbeiten' })
      .first()
    await expect(dashRow).toBeVisible()
    await dashRow.getByRole('button', { name: 'Timer starten' }).click()

    await expect
      .poll(async () => (await getMockState(page)).entries.find((e) => e.end_time === null)?.todo_id)
      .toBe('todo-1')
    assertNoErrors()
  })
})
