import {
  expect,
  test,
  attachErrorGuard,
  clearMockCalls,
  dialogByTitle,
  getMockCalls,
  gotoApp,
  navigateTo,
} from './helpers/app'

// 1x1 transparent PNG
const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
)

test.describe('Todos & Board Advanced Features', () => {
  test('configures non-auto-applied ("Nur Lesen") GitLab & Jira rules on a status column', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Todos')

    await page.getByRole('button', { name: 'Board konfigurieren' }).click()

    const reviewHeader = page
      .locator('main div')
      .filter({ has: page.getByRole('heading', { name: 'Review', exact: true }) })
      .filter({ has: page.getByRole('button', { name: 'Spalte bearbeiten' }) })
      .last()
    await reviewHeader.getByRole('button', { name: 'Spalte bearbeiten' }).click()

    const configDialog = dialogByTitle(page, 'Spalte & Sync-Regeln konfigurieren')
    await expect(configDialog).toBeVisible()

    // Default mock state: GitLab connected, Jira NOT connected -> Jira section hidden, AppColorPicker visible
    await expect(configDialog.getByRole('button', { name: 'Weitere Farben' })).toBeVisible()
    await expect(configDialog.getByPlaceholder(/GitLab-Label/i)).toBeVisible()
    await expect(configDialog.getByPlaceholder(/Jira-Status/i)).toBeHidden()
    await configDialog.getByRole('button', { name: 'Abbrechen' }).click()
    await expect(configDialog).toBeHidden()

    // Inject a Jira connection and re-open config mode
    await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      if (!s) return
      s.jiraConnections.push({
        id: 'jira-conn-1',
        name: 'Company Jira',
        base_url: 'https://jira.example.com',
        email: 'maik@example.com',
        has_token: true,
        created_at: new Date().toISOString(),
      })
    })
    await page.getByRole('button', { name: 'Fertig' }).click()
    await page.getByRole('button', { name: 'Board konfigurieren' }).click()
    await reviewHeader.getByRole('button', { name: 'Spalte bearbeiten' }).click()
    await expect(configDialog).toBeVisible()
    await expect(configDialog.getByPlaceholder(/Jira-Status/i)).toBeVisible()

    // Add GitLab label "Waiting QA" and toggle it to "Nur Lesen"
    const glInput = configDialog.getByPlaceholder(/GitLab-Label/i)
    await glInput.fill('Waiting QA')
    await glInput.press('Enter')
    const qaRow = configDialog.locator('div').filter({ hasText: 'Waiting QA' }).filter({
      has: page.getByRole('button', { name: 'Nur Lesen' }),
    }).last()
    await qaRow.getByRole('button', { name: 'Nur Lesen' }).click()

    // Add Jira status "Blocked" and toggle it to "Nur Lesen"
    const jiraInput = configDialog.getByPlaceholder(/Jira-Status/i)
    await jiraInput.fill('Blocked')
    await jiraInput.press('Enter')
    const blockedRow = configDialog.locator('div').filter({ hasText: 'Blocked' }).filter({
      has: page.getByRole('button', { name: 'Nur Lesen' }),
    }).last()
    await blockedRow.getByRole('button', { name: 'Nur Lesen' }).click()

    await clearMockCalls(page)
    await configDialog.getByRole('button', { name: 'Speichern' }).click()
    await expect(configDialog).toBeHidden()

    await expect
      .poll(async () => (await getMockCalls(page, 'update_todo_status')).length)
      .toBe(1)
    const calls = await getMockCalls(page, 'update_todo_status')
    expect(calls[0].args.gitlabLabelRules).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ value: 'Waiting QA', auto_apply: false }),
      ])
    )
    expect(calls[0].args.jiraStatusRules).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ value: 'Blocked', auto_apply: false }),
      ])
    )
    assertNoErrors()
  })

  test('uploads an image attachment in TodoDetailDialog, previews in Markdown & Lightbox, and deletes it', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Todos')

    await page.getByText('OAuth Token-Refresh Edge-Case beheben').first().click()
    const detailDialog = page.getByRole('dialog', { name: 'Todo' })
    await expect(detailDialog).toBeVisible()
    await detailDialog.getByRole('button', { name: 'Bearbeiten', exact: true }).click()

    await clearMockCalls(page)
    const fileInput = detailDialog.locator('input[type="file"]').first()
    await fileInput.setInputFiles({
      name: 'screenshot.png',
      mimeType: 'image/png',
      buffer: TINY_PNG_BUFFER,
    })

    await expect
      .poll(async () => (await getMockCalls(page, 'save_todo_attachment')).length)
      .toBe(1)

    // Markdown textarea now contains yatt-attachment:// link
    await detailDialog.getByRole('tab', { name: 'Schreiben' }).click()
    const textarea = detailDialog.getByPlaceholder(/Beschreibung, Notizen oder Links hinzufügen/i)
    await expect(textarea).toHaveValue(/yatt-attachment:\/\//)

    // Switch to Vorschau and verify image renders & opens Lightbox
    await detailDialog.getByRole('tab', { name: 'Vorschau' }).click()
    const previewImg = detailDialog.locator('img[data-image-src]').first()
    await expect(previewImg).toBeVisible()
    await previewImg.click()

    const closeLightbox = page.getByRole('button', { name: 'Vorschau schließen' })
    await expect(closeLightbox).toBeVisible()
    await closeLightbox.click()
    await expect(closeLightbox).toBeHidden()

    // Delete attachment
    await clearMockCalls(page)
    await detailDialog.getByRole('button', { name: 'Bild löschen' }).first().click()
    await expect
      .poll(async () => (await getMockCalls(page, 'delete_todo_attachment')).length)
      .toBe(1)
    assertNoErrors()
  })

  test('separates View and Edit modes with Cancel discard and direct context-menu Edit', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Todos')

    // 1. Click card -> View mode (checklist hidden when empty)
    await page.getByText('OAuth Token-Refresh Edge-Case beheben').first().click()
    const detailDialog = page.getByRole('dialog', { name: 'Todo' })
    await expect(detailDialog).toBeVisible()
    await expect(detailDialog.getByRole('button', { name: 'Checkliste' })).toBeHidden()
    await expect(detailDialog.getByRole('button', { name: 'Bearbeiten', exact: true })).toBeVisible()
    await expect(detailDialog.getByRole('button', { name: 'Speichern', exact: true })).toBeHidden()

    // 2. Enter Edit mode (checklist visible) -> change title -> Abbrechen discards and returns to View mode
    await detailDialog.getByRole('button', { name: 'Bearbeiten', exact: true }).click()
    await expect(detailDialog.getByRole('button', { name: 'Checkliste' })).toBeVisible()
    const titleInput = detailDialog.getByPlaceholder(/Was muss erledigt werden/i)
    await titleInput.fill('Verworfener Titel')
    await detailDialog.getByRole('button', { name: 'Abbrechen', exact: true }).click()

    await expect(detailDialog.getByRole('button', { name: 'Bearbeiten', exact: true })).toBeVisible()
    await expect(detailDialog).toContainText('OAuth Token-Refresh Edge-Case beheben')

    // 3. Edit title -> Speichern saves and returns to View mode
    await detailDialog.getByRole('button', { name: 'Bearbeiten', exact: true }).click()
    await detailDialog.getByPlaceholder(/Was muss erledigt werden/i).fill('Aktualisierter Titel')
    await detailDialog.getByRole('button', { name: 'Speichern', exact: true }).click()
    await expect(detailDialog.getByRole('button', { name: 'Bearbeiten', exact: true })).toBeVisible()
    await expect(detailDialog).toContainText('Aktualisierter Titel')
    assertNoErrors()
  })
})
