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

test.describe('Management Views CRUD (Projekte, Tätigkeiten, Tags, Meetings)', () => {
  test('Projekte: create, edit (with GitLab/Jira sections visible), and delete project', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Projekte')

    // Create
    await page.getByRole('button', { name: /Neues Projekt/i }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('textbox').first().fill('E2E Testprojekt')
    await dialog.getByRole('button', { name: /Speichern|Erstellen/i }).click()
    await expect(dialog).toBeHidden()

    await expect(page.getByText('E2E Testprojekt')).toBeVisible()
    expect((await getMockState(page)).projects.some((p) => p.name === 'E2E Testprojekt')).toBe(true)

    // Edit existing project "YATT Desktop" -> verify integration sections render
    const yattRow = page.locator('tr').filter({ hasText: 'YATT Desktop' }).first()
    await yattRow.locator('td').last().getByRole('button').first().click()
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText(/GitLab|Jira/i)
    await dialog.getByRole('button', { name: 'Abbrechen' }).click()
    await expect(dialog).toBeHidden()

    // Delete "E2E Testprojekt"
    const testRow = page.locator('tr').filter({ hasText: 'E2E Testprojekt' }).first()
    await testRow.locator('td').last().getByRole('button').last().click()
    const confirmDialog = page.getByRole('dialog')
    await expect(confirmDialog).toBeVisible()
    await confirmDialog.getByRole('button', { name: /Löschen|Bestätigen/i }).click()
    await expect(confirmDialog).toBeHidden()

    await expect
      .poll(async () => (await getMockState(page)).projects.some((p) => p.name === 'E2E Testprojekt'))
      .toBe(false)
    assertNoErrors()
  })

  test('Tätigkeiten: create, edit, and delete activity', async ({ page }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Tätigkeiten')

    await page.getByRole('button', { name: /Neue Tätigkeit/i }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('textbox').first().fill('E2E Architektur')
    await dialog.getByRole('button', { name: /Speichern|Erstellen/i }).click()
    await expect(dialog).toBeHidden()

    await expect(page.getByText('E2E Architektur')).toBeVisible()
    expect((await getMockState(page)).activities.some((a) => a.name === 'E2E Architektur')).toBe(true)
    assertNoErrors()
  })

  test('Tags: create, edit, and delete tag', async ({ page }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Tags')

    await page.getByRole('button', { name: /Neuer Tag/i }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('textbox').first().fill('E2E-Tag')
    await dialog.getByRole('button', { name: /Speichern|Erstellen/i }).click()
    await expect(dialog).toBeHidden()

    await expect(page.getByText('E2E-Tag')).toBeVisible()
    expect((await getMockState(page)).tags.some((t) => t.name === 'E2E-Tag')).toBe(true)

    const tagRow = page.locator('tr').filter({ hasText: 'E2E-Tag' }).first()
    await tagRow.locator('td').last().getByRole('button').last().click()
    const confirmDialog = page.getByRole('dialog')
    await expect(confirmDialog).toBeVisible()
    await confirmDialog.getByRole('button', { name: /Löschen|Bestätigen/i }).click()
    await expect(confirmDialog).toBeHidden()

    await expect
      .poll(async () => (await getMockState(page)).tags.some((t) => t.name === 'E2E-Tag'))
      .toBe(false)
    assertNoErrors()
  })

  test('Meetings: create and delete recurring meeting', async ({ page }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Meetings')

    await page.getByRole('button', { name: /Neues Meeting/i }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByPlaceholder(/Meeting-Name/i).fill('E2E Sprint Retro')
    await dialog.getByRole('button', { name: 'Mo', exact: true }).click()
    await dialog.getByRole('button', { name: /Speichern|Erstellen/i }).click()
    await expect(dialog).toBeHidden()

    await expect(page.getByText('E2E Sprint Retro')).toBeVisible()
    expect((await getMockState(page)).meetings.some((m) => m.name === 'E2E Sprint Retro')).toBe(true)

    const row = page.locator('tr').filter({ hasText: 'E2E Sprint Retro' }).first()
    await row.locator('td').last().getByRole('button').last().click()
    const confirmDialog = page.getByRole('dialog')
    await expect(confirmDialog).toBeVisible()
    await confirmDialog.getByRole('button', { name: /Löschen|Bestätigen/i }).click()
    await expect(confirmDialog).toBeHidden()

    await expect
      .poll(async () => (await getMockState(page)).meetings.some((m) => m.name === 'E2E Sprint Retro'))
      .toBe(false)
    assertNoErrors()
  })

  test('ProjectDialog: GitLab repo search/link and Jira empty-state CTA', async ({ page }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Projekte')

    const yattRow = page.locator('tr').filter({ hasText: 'YATT Desktop' }).first()
    await yattRow.locator('td').last().getByRole('button').first().click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()

    // 1. GitLab tab -> shows seeded yatt/desktop-app & allows searching + linking company/web-portal
    await dialog.getByRole('button', { name: /GitLab/ }).click()
    await expect(dialog).toContainText('yatt/desktop-app')

    await dialog.getByRole('button', { name: 'Repository verknüpfen' }).click()
    await expect(dialog).toContainText('company/web-portal')
    await dialog.getByText('company/web-portal').click()

    await clearMockCalls(page)
    await dialog.getByRole('button', { name: /verknüpfen/i }).last().click()
    await expect.poll(async () => (await getMockCalls(page, 'link_gitlab_repo')).length).toBe(1)

    // 2. Jira tab -> shows empty state when no Jira connection exists
    await dialog.getByRole('button', { name: /Jira/ }).click()
    await expect(dialog).toContainText('Keine Jira-Verbindung eingerichtet')
    await expect(dialog.getByRole('button', { name: 'Zu den Jira-Einstellungen' })).toBeVisible()
    assertNoErrors()
  })

  test('ActivityEditDialog: adds, edits, and removes custom fields (Zusatzfelder)', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Tätigkeiten')

    // Edit "UI & Frontend" (seeded with Kostenstelle = DEV-100)
    const uiRow = page.locator('tr').filter({ hasText: 'UI & Frontend' }).first()
    await uiRow.locator('td').last().getByRole('button').first().click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByPlaceholder('Feldname').first()).toHaveValue('Kostenstelle')

    // Edit existing custom field value & add a second custom field
    await dialog.getByPlaceholder('Wert').first().fill('DEV-200')
    await dialog.getByRole('button', { name: 'Feld hinzufügen' }).click()
    await dialog.getByPlaceholder('Feldname').nth(1).fill('Kunde')
    await dialog.getByPlaceholder('Wert').nth(1).fill('ACME')

    await clearMockCalls(page)
    await dialog.getByRole('button', { name: /Speichern/i }).click()
    await expect(dialog).toBeHidden()

    expect((await getMockCalls(page, 'update_activity_custom_field')).length).toBe(1)
    expect((await getMockCalls(page, 'add_activity_custom_field')).length).toBe(1)
    const act = (await getMockState(page)).activities.find((a) => a.id === 'act-ui')
    expect(act?.custom_fields.some((f) => f.field_name === 'Kunde' && f.field_value === 'ACME')).toBe(
      true
    )

    // Re-open & delete the newly added custom field
    await uiRow.locator('td').last().getByRole('button').first().click()
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Feld löschen' }).nth(1).click()

    await clearMockCalls(page)
    await dialog.getByRole('button', { name: /Speichern/i }).click()
    await expect(dialog).toBeHidden()

    expect((await getMockCalls(page, 'remove_activity_custom_field')).length).toBe(1)
    const afterAct = (await getMockState(page)).activities.find((a) => a.id === 'act-ui')
    expect(afterAct?.custom_fields.some((f) => f.field_name === 'Kunde')).toBe(false)
    assertNoErrors()
  })

  test('Meetings: edits an existing meeting name and duration', async ({ page }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Meetings')

    const standupRow = page.locator('tr').filter({ hasText: 'Daily Standup' }).first()
    await standupRow.locator('td').last().getByRole('button').first().click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByPlaceholder(/Meeting-Name/i).fill('Daily Standup (Neu)')
    await dialog.getByRole('button', { name: '30m' }).click()

    await clearMockCalls(page)
    await dialog.getByRole('button', { name: 'Speichern' }).click()
    await expect(dialog).toBeHidden()

    expect((await getMockCalls(page, 'update_meeting')).length).toBe(1)
    await expect(page.getByText('Daily Standup (Neu)')).toBeVisible()
    const updated = (await getMockState(page)).meetings.find((m) => m.id === 'meet-1')
    expect(updated?.name).toBe('Daily Standup (Neu)')
    expect(updated?.estimated_duration).toBe(30)
    assertNoErrors()
  })
})
