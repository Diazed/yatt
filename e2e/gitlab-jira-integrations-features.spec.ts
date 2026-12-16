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

test.describe('GitLab & Jira Integrations Features', () => {
  test('Auto-Sync settings live under overarching Synchronisation tab and persist via set_setting', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Einstellungen')

    const settingsNav = page.getByRole('navigation', { name: 'Einstellungsbereiche' })
    const syncTabBtn = settingsNav.getByRole('button', { name: 'Synchronisation' })
    await expect(syncTabBtn).toBeVisible()
    await expect(settingsNav).toContainText('Verknüpfungen')

    await syncTabBtn.click()
    await expect(
      page.getByRole('heading', { name: 'Hintergrund-Synchronisation' })
    ).toBeVisible()

    await clearMockCalls(page)
    await page.locator('button[role="combobox"]', { hasText: 'Alle 15 Minuten' }).click()
    await page.getByRole('option', { name: 'Alle 30 Minuten' }).click()

    await page
      .getByRole('switch', { name: 'Beim Start von YATT automatisch synchronisieren' })
      .click()

    await expect
      .poll(async () => {
        const calls = await getMockCalls(page, 'set_setting')
        return calls.map((c) => `${c.args.key}=${c.args.value}`)
      })
      .toEqual(
        expect.arrayContaining([
          'gitlab_sync_interval_minutes=30',
          'gitlab_sync_on_startup=false',
        ])
      )

    const state = await getMockState(page)
    expect(state.settings.find((s) => s.key === 'gitlab_sync_interval_minutes')?.value).toBe('30')
    expect(state.settings.find((s) => s.key === 'gitlab_sync_on_startup')?.value).toBe('false')

    // GitLab tab must no longer render "Hintergrund-Synchronisation"
    await settingsNav.getByRole('button', { name: 'GitLab' }).click()
    await expect(page.getByRole('heading', { name: 'GitLab-Instanzen' })).toBeVisible()
    await expect(page.getByText('Hintergrund-Synchronisation')).toBeHidden()
    assertNoErrors()
  })

  test('Insecure HTTP connections can be created for GitLab & Jira with allowInsecure and show "Unsicher" badge', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Einstellungen')

    const settingsNav = page.getByRole('navigation', { name: 'Einstellungsbereiche' })

    // 1. GitLab HTTP connection
    await settingsNav.getByRole('button', { name: 'GitLab' }).click()
    await page.getByRole('button', { name: /Verbindung hinzufügen/i }).click()
    const glDialog = dialogByTitle(page, 'Neue GitLab-Verbindung')
    await expect(glDialog).toBeVisible()

    await glDialog.getByPlaceholder(/Verbindungsname/i).fill('HTTP GitLab')
    await glDialog.getByPlaceholder('https://gitlab.com').fill('http://gitlab.local')
    await glDialog.locator('input[type="password"]').first().fill('glpat-insecure-token')
    await glDialog.getByRole('switch', { name: /Unsichere Verbindungen erlauben/i }).click()

    await clearMockCalls(page)
    await glDialog.getByRole('button', { name: 'Speichern', exact: true }).click()
    await expect(glDialog).toBeHidden()

    const glCreateCalls = await getMockCalls(page, 'create_gitlab_connection')
    expect(glCreateCalls.length).toBe(1)
    expect(glCreateCalls[0].args.allowInsecure).toBe(true)
    expect(glCreateCalls[0].args.baseUrl).toBe('http://gitlab.local')

    const glCard = page.locator('div.rounded-xl').filter({ hasText: 'HTTP GitLab' }).first()
    await expect(glCard).toBeVisible()
    await expect(glCard).toContainText('Unsicher')

    // 2. Jira HTTP connection
    await settingsNav.getByRole('button', { name: 'Jira' }).click()
    await page.getByRole('button', { name: /Verbindung hinzufügen/i }).click()
    const jiraDialog = dialogByTitle(page, 'Neue Jira-Verbindung')
    await expect(jiraDialog).toBeVisible()

    await jiraDialog.getByPlaceholder(/Verbindungsname/i).fill('HTTP Jira')
    await jiraDialog.getByPlaceholder(/atlassian\.net/i).fill('http://jira.local')
    await jiraDialog.getByPlaceholder('name@firma.de').fill('maik@jira.local')
    await jiraDialog.locator('input[type="password"]').first().fill('jira-insecure-token')
    await jiraDialog.getByRole('switch', { name: /Unsichere Verbindungen erlauben/i }).click()

    await clearMockCalls(page)
    await jiraDialog.getByRole('button', { name: 'Speichern', exact: true }).click()
    await expect(jiraDialog).toBeHidden()

    const jiraCreateCalls = await getMockCalls(page, 'create_jira_connection')
    expect(jiraCreateCalls.length).toBe(1)
    expect(jiraCreateCalls[0].args.allowInsecure).toBe(true)
    expect(jiraCreateCalls[0].args.baseUrl).toBe('http://jira.local')

    const jiraCard = page.locator('div.rounded-xl').filter({ hasText: 'HTTP Jira' }).first()
    await expect(jiraCard).toBeVisible()
    await expect(jiraCard).toContainText('Unsicher')
    assertNoErrors()
  })

  test('GitLab images render in description & comments via fetch_gitlab_image and open lightbox on click', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      if (!s) return
      const t2 = s.todos.find((t) => t.id === 'todo-2')
      if (t2) {
        t2.description = 'Übersicht:\n\n![Architektur](/uploads/abc123/arch.png){width=445 height=228}\n\nhihi'
      }
      s.externalComments['todo-2'] = [
        {
          id: 'comment-img-1',
          author_name: 'Maik',
          body: 'Kommentar-Bild:\n\n![Architektur](/uploads/abc123/arch.png){width=320 height=180}\n\nhaha',
          created_at: new Date().toISOString(),
          updated_at: null,
          internal: false,
        },
      ]
    })

    await clearMockCalls(page)
    await navigateTo(page, 'Todos')
    const card = page
      .locator('.group')
      .filter({ hasText: 'Reporting-Export als CSV beschleunigen' })
      .first()
    await expect(card).toBeVisible()
    await card.getByText('Reporting-Export als CSV beschleunigen').click()

    const dialog = page.getByRole('dialog').filter({ hasText: 'GitLab-Kommentare' })
    await expect(dialog).toBeVisible()

    await expect
      .poll(async () => (await getMockCalls(page, 'fetch_gitlab_image')).length)
      .toBeGreaterThanOrEqual(1)
    const fetchCalls = await getMockCalls(page, 'fetch_gitlab_image')
    expect(fetchCalls[0].args.todoId).toBe('todo-2')
    expect(fetchCalls[0].args.imageUrl).toBe('/uploads/abc123/arch.png')

    const allResolvedImgs = dialog.locator('img[data-image-src^="data:image/png;base64,"]')
    await expect(allResolvedImgs).toHaveCount(2)

    const commentImg = dialog
      .locator('article img[data-image-src^="data:image/png;base64,"]')
      .first()
    await expect(commentImg).toBeVisible()
    await expect(dialog).not.toContainText('width=')
    await expect(dialog).not.toContainText('height=')
    await expect(dialog).toContainText('hihi')
    await expect(dialog).toContainText('haha')

    // Description image (first rendered image in dialog) opens lightbox on click
    await allResolvedImgs.first().click()
    const lightbox = page
      .getByRole('dialog')
      .filter({ has: page.getByRole('button', { name: 'Vorschau schließen' }) })
    await expect(lightbox).toBeVisible()
    await expect(lightbox.locator('img[src^="data:image/png;base64,"]')).toBeVisible()
    await lightbox.getByRole('button', { name: 'Vorschau schließen' }).click()
    await expect(lightbox).toBeHidden()

    // Comment image also opens lightbox on click
    await commentImg.click()
    await expect(lightbox).toBeVisible()
    await lightbox.getByRole('button', { name: 'Vorschau schließen' }).click()
    await expect(lightbox).toBeHidden()
    assertNoErrors()
  })

  test('1-click copy external key copies full group/repo#iid from Board card and TodoGitLabInfoBanner', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.addInitScript(() => {
      const copied: string[] = []
      ;(window as unknown as { __copiedTexts: string[] }).__copiedTexts = copied
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            copied.push(text)
          },
          readText: async () => copied[copied.length - 1] ?? '',
        },
      })
    })

    await gotoApp(page)
    await navigateTo(page, 'Todos')

    const card = page
      .locator('.group')
      .filter({ hasText: 'Reporting-Export als CSV beschleunigen' })
      .first()
    await expect(card).toBeVisible()

    // 1. Copy from Board card
    await card.locator('[data-testid="copy-external-key"]').click()
    await expect
      .poll(async () =>
        page.evaluate(() => (window as unknown as { __copiedTexts: string[] }).__copiedTexts)
      )
      .toEqual(['yatt/desktop-app#42'])

    // 2. Open detail dialog and copy from TodoGitLabInfoBanner
    await card.getByText('Reporting-Export als CSV beschleunigen').click()
    const dialog = page.getByRole('dialog').filter({ hasText: 'GitLab-Kommentare' })
    await expect(dialog).toBeVisible()

    await dialog
      .locator('[data-testid="copy-external-key"]', { hasText: 'yatt/desktop-app#42' })
      .click()
    await expect
      .poll(async () =>
        page.evaluate(() => (window as unknown as { __copiedTexts: string[] }).__copiedTexts)
      )
      .toEqual(['yatt/desktop-app#42', 'yatt/desktop-app#42'])
    assertNoErrors()
  })

  test('GitLab timeline interleaves commits & comments chronologically and reorders on sort toggle', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // Mock commits are at -3600s (a1b2c3d4) and -7200s (f6e5d4c3); seed comment in between (-5400s)
    await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      if (!s) return
      s.externalComments['todo-2'] = [
        {
          id: 'comment-timeline-1',
          author_name: 'Elena',
          body: 'Zwischenstand: Benchmark vorbereitet',
          created_at: new Date(Date.now() - 5400_000).toISOString(),
          updated_at: null,
          internal: false,
        },
      ]
    })

    await clearMockCalls(page)
    await navigateTo(page, 'Todos')

    const card = page
      .locator('.group')
      .filter({ hasText: 'Reporting-Export als CSV beschleunigen' })
      .first()
    await expect(card).toBeVisible()
    await card.getByText('Reporting-Export als CSV beschleunigen').click()
    const dialog = page.getByRole('dialog').filter({ hasText: 'GitLab-Kommentare' })
    await expect(dialog).toBeVisible()

    await expect
      .poll(async () => (await getMockCalls(page, 'get_external_commits')).length)
      .toBe(1)
    const commitCalls = await getMockCalls(page, 'get_external_commits')
    expect(commitCalls[0].args.todoId).toBe('todo-2')

    const commitItems = dialog.locator('[data-testid="timeline-commit-item"]')
    await expect(commitItems).toHaveCount(2)
    await expect(dialog).toContainText('a1b2c3d4')
    await expect(dialog).toContainText('feat: Reporting-Export als CSV beschleunigen')
    await expect(dialog).toContainText('f6e5d4c3')
    await expect(dialog).toContainText('test: add batch query benchmark coverage')
    await expect(dialog).toContainText('Maik')

    // Verify chronological ascending order ("Älteste zuerst" by default): f6e5d4c3 -> comment -> a1b2c3d4
    const timelineEntries = dialog.locator(
      '[data-testid="timeline-commit-item"], article:has-text("Zwischenstand: Benchmark vorbereitet")'
    )
    await expect(timelineEntries).toHaveCount(3)
    await expect(timelineEntries.nth(0)).toContainText('f6e5d4c3')
    await expect(timelineEntries.nth(1)).toContainText('Zwischenstand: Benchmark vorbereitet')
    await expect(timelineEntries.nth(2)).toContainText('a1b2c3d4')

    // Toggle sort order to "Neueste zuerst" and verify descending chronological order
    await dialog.getByRole('button', { name: 'Älteste zuerst' }).click()
    await expect(dialog.getByRole('button', { name: 'Neueste zuerst' })).toBeVisible()
    await expect(timelineEntries.nth(0)).toContainText('a1b2c3d4')
    await expect(timelineEntries.nth(1)).toContainText('Zwischenstand: Benchmark vorbereitet')
    await expect(timelineEntries.nth(2)).toContainText('f6e5d4c3')
    assertNoErrors()
  })

  test('Confidential GitLab issue shows "Vertraulich" badge and hides "Interner Kommentar" checkbox', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // 1. Non-confidential GitLab todo: badge hidden, "Interner Kommentar" visible
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('open-todo-by-id', { detail: 'todo-2' }))
    })
    const dialog = page.getByRole('dialog').filter({ hasText: 'GitLab-Kommentare' })
    await expect(dialog).toBeVisible()
    await expect(dialog.locator('[data-testid="gitlab-confidential-badge"]')).toBeHidden()
    await expect(dialog.locator('label', { hasText: 'Interner Kommentar' })).toBeVisible()

    await dialog.getByRole('button', { name: 'Schließen', exact: true }).last().click()
    await expect(dialog).toBeHidden()

    // 2. Confidential GitLab todo: badge visible ("Vertraulich"), "Interner Kommentar" hidden
    await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      const t2 = s?.todos.find((t) => t.id === 'todo-2')
      if (t2) t2.gitlab_confidential = true
      window.dispatchEvent(new CustomEvent('open-todo-by-id', { detail: 'todo-2' }))
    })

    await expect(dialog).toBeVisible()
    const badge = dialog.locator('[data-testid="gitlab-confidential-badge"]')
    await expect(badge).toBeVisible()
    await expect(badge).toContainText('Vertraulich')
    await expect(dialog.locator('label', { hasText: 'Interner Kommentar' })).toBeHidden()
    assertNoErrors()
  })
})
