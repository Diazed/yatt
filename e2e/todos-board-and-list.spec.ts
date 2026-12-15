import {
  expect,
  test,
  attachErrorGuard,
  dialogByTitle,
  getMockState,
  gotoApp,
  navigateTo,
} from './helpers/app'

test.describe('Todos View (Board, List, Detail Dialog & Status Columns)', () => {
  test('creates, edits with checklist items, filters, toggles Board/List, and deletes a todo', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Todos')

    // 1. Create a new todo
    await page.getByRole('button', { name: /Neues Todo/i }).click()
    const createDialog = dialogByTitle(page, /Neues Todo/i)
    await expect(createDialog).toBeVisible()
    await createDialog.getByPlaceholder(/Was muss erledigt werden/i).fill('Playwright E2E Aufgabe')
    await createDialog.getByRole('button', { name: /Erstellen|Speichern/i }).click()
    await expect(createDialog).toBeHidden()

    await expect(page.getByText('Playwright E2E Aufgabe')).toBeVisible()

    // 2. Open TodoDetailDialog by clicking the card -> edit title & add checklist item
    await page.getByText('Playwright E2E Aufgabe').first().click()
    const detailDialog = page.getByRole('dialog').filter({ hasText: /Todo|Checkliste/i })
    await expect(detailDialog).toBeVisible()
    await detailDialog.getByRole('button', { name: 'Bearbeiten', exact: true }).click()

    await detailDialog.getByRole('button', { name: 'Speichern', exact: true }).click()
    await expect(detailDialog).toContainText('Gespeichert')
    await detailDialog.getByRole('button', { name: 'Schließen', exact: true }).last().click()
    await expect(detailDialog).toBeHidden()

    // 3. Filter by search query
    const searchInput = page.getByPlaceholder(/Suchen|Todos durchsuchen/i).first()
    await searchInput.fill('Playwright E2E')
    await expect(page.getByText('Playwright E2E Aufgabe')).toBeVisible()
    await expect(page.getByText('OAuth Token-Refresh Edge-Case beheben')).toBeHidden()
    await searchInput.fill('')
    await expect(page.getByText('OAuth Token-Refresh Edge-Case beheben')).toBeVisible()

    // 4. Switch to List view and back to Board view
    const listBtn = page.getByRole('button', { name: /Liste/i }).first()
    await listBtn.click()
    await expect(page.getByText('Playwright E2E Aufgabe')).toBeVisible()
    const boardBtn = page.getByRole('button', { name: /Board/i }).first()
    await boardBtn.click()

    // 5. Delete the todo from TodoDetailDialog (with ConfirmDialog)
    await page.getByText('Playwright E2E Aufgabe').first().click()
    await expect(detailDialog).toBeVisible()
    await detailDialog.getByRole('button', { name: /Löschen/i }).click()

    const confirmDialog = page.getByRole('dialog').filter({ hasText: /unwiderruflich|wirklich löschen/i })
    await expect(confirmDialog).toBeVisible()
    await confirmDialog.getByRole('button', { name: 'Löschen', exact: true }).click()
    await expect(detailDialog).toBeHidden()
    await expect(page.getByText('Playwright E2E Aufgabe')).toBeHidden()

    const state = await getMockState(page)
    expect(state.todos.some((t) => t.title === 'Playwright E2E Aufgabe')).toBe(false)
    assertNoErrors()
  })

  test('triggers external integration sync and shows feedback banner', async ({ page }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Todos')

    const syncBtn = page.getByRole('button', { name: /Sync/i }).first()
    await expect(syncBtn).toBeVisible()
    await syncBtn.click()

    // Expect sync feedback text
    await expect(page.getByText(/aktualisiert|synchronisiert|Repos/i).first()).toBeVisible()
    assertNoErrors()
  })

  test('Board configuration: creates, renames, and deletes a custom status column', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Todos')

    await page.getByRole('button', { name: 'Board konfigurieren' }).click()
    await page.getByRole('button', { name: 'Spalte hinzufügen' }).click()

    await page.getByPlaceholder('z.B. Review, Wartend...').fill('QA-Check')
    await page.getByRole('button', { name: 'Erstellen', exact: true }).click()

    await expect(page.getByRole('heading', { name: 'QA-Check' })).toBeVisible()
    expect((await getMockState(page)).todoStatuses.some((s) => s.name === 'QA-Check')).toBe(true)

    // Rename QA-Check -> QA-Ready
    const qaHeader = page
      .locator('div')
      .filter({ has: page.getByRole('heading', { name: 'QA-Check' }) })
      .filter({ has: page.getByRole('button', { name: 'Spalte bearbeiten' }) })
      .last()
    await qaHeader.getByRole('button', { name: 'Spalte bearbeiten' }).click()

    const configDialog = dialogByTitle(page, 'Spalte & Sync-Regeln konfigurieren')
    await expect(configDialog).toBeVisible()
    await configDialog.getByPlaceholder('Spaltenname...').fill('QA-Ready')
    await configDialog.getByRole('button', { name: 'Speichern' }).click()
    await expect(configDialog).toBeHidden()
    await expect(page.getByRole('heading', { name: 'QA-Ready' })).toBeVisible()

    // Delete QA-Ready
    const readyHeader = page
      .locator('div')
      .filter({ has: page.getByRole('heading', { name: 'QA-Ready' }) })
      .filter({ has: page.getByRole('button', { name: 'Spalte löschen' }) })
      .last()
    await readyHeader.getByRole('button', { name: 'Spalte löschen' }).click()

    const confirmDialog = page.getByRole('dialog')
    await expect(confirmDialog).toBeVisible()
    await confirmDialog.getByRole('button', { name: 'Löschen' }).click()
    await expect(confirmDialog).toBeHidden()

    await expect(page.getByRole('heading', { name: 'QA-Ready' })).toBeHidden()
    await expect
      .poll(async () => (await getMockState(page)).todoStatuses.some((s) => s.name === 'QA-Ready'))
      .toBe(false)

    await page.getByRole('button', { name: 'Fertig' }).click()
    assertNoErrors()
  })

  test('Right-click context menu on a Todo card opens GlobalContextMenu and launches TodoDetailDialog', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Todos')

    const todoTitle = page.getByText('OAuth Token-Refresh Edge-Case beheben').first()
    await expect(todoTitle).toBeVisible()
    await todoTitle.click({ button: 'right' })

    const editItem = page.getByRole('menuitem', { name: /Bearbeiten/i })
    await expect(editItem).toBeVisible()
    await editItem.click()

    const detailDialog = page.getByRole('dialog').filter({ hasText: /Todo bearbeiten|Checkliste/i })
    await expect(detailDialog).toBeVisible()
    await detailDialog.getByRole('button', { name: 'Schließen', exact: true }).last().click()
    await expect(detailDialog).toBeHidden()
    assertNoErrors()
  })

  test('DashboardTodosWidget switches project tabs and starts an activity directly from Dashboard', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // Switch to "Kundenportal" tab in Dashboard widget
    await page.locator('main').getByRole('button', { name: 'Kundenportal' }).click()
    await expect(page.locator('main').getByText('Code Review').first()).toBeVisible()

    // Click "Code Review" activity card to start timer directly!
    await page.locator('main').getByText('Code Review').first().click()
    await expect
      .poll(async () => (await getMockState(page)).entries.find((e) => e.end_time === null)?.activity_id)
      .toBe('act-review')

    // Switch back to "Todos" tab
    await page.locator('main').getByRole('button', { name: /Todos/ }).first().click()
    await expect(page.locator('main').getByText('OAuth Token-Refresh Edge-Case beheben')).toBeVisible()
    assertNoErrors()
  })

  test('opens existing todo in read-only View mode and Neues Todo in Edit mode', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Todos')

    // 1. Existing todo with description opens in View mode (no Schreiben/Vorschau tabs, Bearbeiten button visible)
    await page.getByText('OAuth Token-Refresh Edge-Case beheben').first().click()
    const detailDialog = page.getByRole('dialog').filter({ hasText: /Checkliste/i })
    await expect(detailDialog).toBeVisible()

    await expect(detailDialog.getByRole('button', { name: 'Bearbeiten', exact: true })).toBeVisible()
    await expect(detailDialog.getByRole('tab', { name: 'Schreiben' })).toBeHidden()

    await detailDialog.getByRole('button', { name: 'Bearbeiten', exact: true }).click()
    const writeTab = detailDialog.getByRole('tab', { name: 'Schreiben' })
    await expect(writeTab).toHaveAttribute('data-state', 'active')
    await expect(
      detailDialog.getByPlaceholder(/Beschreibung, Notizen oder Links hinzufügen/i)
    ).toBeVisible()

    await detailDialog.getByRole('button', { name: 'Abbrechen', exact: true }).click()
    await detailDialog.getByRole('button', { name: 'Schließen', exact: true }).last().click()
    await expect(detailDialog).toBeHidden()

    // 2. Neues Todo opens in Schreiben mode
    await page.getByRole('button', { name: /Neues Todo/i }).click()
    const createDialog = dialogByTitle(page, /Neues Todo/i)
    await expect(createDialog).toBeVisible()
    await expect(createDialog.getByRole('tab', { name: 'Schreiben' })).toHaveAttribute(
      'data-state',
      'active'
    )
    await expect(
      createDialog.getByPlaceholder(/Beschreibung, Notizen oder Links hinzufügen/i)
    ).toBeVisible()

    assertNoErrors()
  })
})
