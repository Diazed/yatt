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

test.describe('Integrations Full Lifecycle (GitLab & Jira in ProjectDialog)', () => {
  test('GitLab repo in ProjectDialog: single-repo sync and unlink', async ({ page }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Projekte')

    const yattRow = page.locator('tr').filter({ hasText: 'YATT Desktop' }).first()
    await yattRow.locator('td').last().getByRole('button').first().click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: /GitLab/ }).click()
    await expect(dialog).toContainText('yatt/desktop-app')

    // 1. Trigger single-repo sync
    await clearMockCalls(page)
    await dialog.getByRole('button', { name: 'Jetzt synchronisieren' }).first().click()
    await expect.poll(async () => (await getMockCalls(page, 'sync_gitlab_repo')).length).toBe(1)

    // 2. Unlink repo
    await clearMockCalls(page)
    await dialog.getByRole('button', { name: 'Verknüpfung trennen' }).first().click()
    const confirmDialog = page.getByRole('dialog').last()
    if (await confirmDialog.getByRole('button', { name: /Trennen|Löschen|Bestätigen/i }).isVisible()) {
      await confirmDialog.getByRole('button', { name: /Trennen|Löschen|Bestätigen/i }).click()
    }
    await expect.poll(async () => (await getMockCalls(page, 'unlink_gitlab_repo')).length).toBe(1)
    expect((await getMockState(page)).gitlabRepos.length).toBe(0)
    assertNoErrors()
  })

  test('Jira project in ProjectDialog: search remote project, link, sync, and unlink', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // Seed a Jira connection so Jira linking UI is active
    await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      s?.jiraConnections.push({
        id: 'jconn-seed',
        name: 'Company Jira',
        base_url: 'https://company.atlassian.net',
        auth_type: 'cloud',
        email: 'maik@company.de',
        account_id: 'acc-1',
        display_name: 'Maik',
        has_token: true,
        created_at: new Date().toISOString(),
      })
    })

    await navigateTo(page, 'Projekte')
    const yattRow = page.locator('tr').filter({ hasText: 'YATT Desktop' }).first()
    await yattRow.locator('td').last().getByRole('button').first().click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: /Jira/ }).click()

    // 1. Click "Jira-Projekt verknüpfen" -> Remote Jira project "YATT Desktop Board" appears -> select & link
    await dialog.getByRole('button', { name: 'Jira-Projekt verknüpfen' }).click()
    await expect(dialog).toContainText('YATT Desktop Board')
    await dialog.getByText('YATT Desktop Board').click()

    await clearMockCalls(page)
    await dialog.getByRole('button', { name: /verknüpfen/i }).last().click()
    await expect.poll(async () => (await getMockCalls(page, 'link_jira_project')).length).toBe(1)
    expect((await getMockState(page)).jiraProjects.length).toBe(1)

    // 2. Sync linked Jira project
    await clearMockCalls(page)
    await dialog.getByRole('button', { name: 'Jetzt synchronisieren' }).first().click()
    await expect.poll(async () => (await getMockCalls(page, 'sync_jira_project')).length).toBe(1)

    // 3. Unlink Jira project
    await clearMockCalls(page)
    await dialog.getByRole('button', { name: 'Verknüpfung trennen' }).first().click()
    const confirmDialog = page.getByRole('dialog').last()
    if (await confirmDialog.getByRole('button', { name: /Trennen|Löschen|Bestätigen/i }).isVisible()) {
      await confirmDialog.getByRole('button', { name: /Trennen|Löschen|Bestätigen/i }).click()
    }
    await expect.poll(async () => (await getMockCalls(page, 'unlink_jira_project')).length).toBe(1)
    expect((await getMockState(page)).jiraProjects.length).toBe(0)
    assertNoErrors()
  })
})
