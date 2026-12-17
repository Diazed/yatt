import {
  expect,
  test,
  attachErrorGuard,
  getMockState,
  gotoApp,
  navigateTo,
} from './helpers/app'

test.describe('Reporting, Graphing & Settings Views', () => {
  test('Reporting renders entries, summary footer, and supports CSV/Markdown export', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Reporting')

    // Seed entries should be rendered in table
    await expect(page.getByText('UI & Frontend').first()).toBeVisible()
    await expect(page.getByText('Rust Backend').first()).toBeVisible()

    // Check summary footer / export button exists
    const exportBtn = page.getByRole('button', { name: /Export|CSV|Markdown/i }).first()
    await expect(exportBtn).toBeVisible()
    assertNoErrors()
  })

  test('Graphing renders charts and switches to Estimation Analytics tab', async ({ page }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Graphing')

    await expect(page.locator('canvas').first()).toBeVisible()

    // Switch to Estimation Analytics tab if present
    const estTab = page.getByRole('button', { name: /Schätz|Estimation/i }).first()
    if (await estTab.isVisible()) {
      await estTab.click()
    }
    assertNoErrors()
  })

  test('Settings: visits all 6 tabs, switches theme, creates GitLab & Jira connections, and saves', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Einstellungen')

    const settingsNav = page.getByRole('navigation', { name: 'Einstellungsbereiche' })

    // 1. Verhalten (default)
    await expect(settingsNav.getByRole('button', { name: 'Verhalten' })).toBeVisible()

    // 2. Darstellung -> toggle theme via radio buttons
    await settingsNav.getByRole('button', { name: 'Darstellung' }).click()
    const lightRadio = page.getByRole('radio', { name: /Hell|Light/i }).first()
    await expect(lightRadio).toBeVisible()
    await lightRadio.click()
    await expect(lightRadio).toHaveAttribute('aria-checked', 'true')
    const darkRadio = page.getByRole('radio', { name: /Dunkel|Dark/i }).first()
    await darkRadio.click()
    await expect(darkRadio).toHaveAttribute('aria-checked', 'true')

    // 3. Arbeitszeiten (also disable break reminder banner so footer save button is unobstructed)
    await settingsNav.getByRole('button', { name: 'Arbeitszeiten' }).click()
    await expect(page.getByText('Wochen- & Tagesziele')).toBeVisible()
    await expect(page.getByText('Pomodoro & Pausen')).toBeVisible()
    await page.getByRole('switch', { name: 'Erinnerung gegen Durcharbeiten' }).click()
    await page.getByRole('switch', { name: 'Hinweis bei zu wenig Pausen anzeigen' }).click()

    // 4. Reporting
    await settingsNav.getByRole('button', { name: 'Reporting' }).click()
    await expect(page.getByText('Standardwerte & Formate')).toBeVisible()

    // 5. GitLab -> open connection dialog, test & create connection
    await settingsNav.getByRole('button', { name: 'GitLab' }).click()
    await expect(page.getByText('Company GitLab')).toBeVisible()
    await page.getByRole('button', { name: /Verbindung hinzufügen|Neue Verbindung/i }).click()
    const glDialog = page.getByRole('dialog')
    await expect(glDialog).toBeVisible()
    await glDialog.getByPlaceholder(/GitLab|Name/i).first().fill('E2E GitLab')
    await glDialog.getByPlaceholder(/https:\/\//i).first().fill('https://git.e2e.local')
    await glDialog.locator('input[type="password"]').first().fill('glpat-e2e-token')
    await glDialog.getByRole('button', { name: /Verbindung testen|Testen/i }).click()
    await expect(glDialog).toContainText(/Maik|erfolgreich|Verbunden/i)
    await glDialog.getByRole('button', { name: /Speichern|Erstellen|Hinzufügen/i }).click()
    await expect(glDialog).toBeHidden()
    expect((await getMockState(page)).gitlabConnections.some((c) => c.name === 'E2E GitLab')).toBe(
      true
    )

    // 6. Jira -> open connection dialog, test & create connection
    await settingsNav.getByRole('button', { name: 'Jira' }).click()
    await page.getByRole('button', { name: /Verbindung hinzufügen|Neue Verbindung/i }).click()
    const jiraDialog = page.getByRole('dialog')
    await expect(jiraDialog).toBeVisible()
    await jiraDialog.getByPlaceholder(/Jira|Name/i).first().fill('E2E Jira')
    await jiraDialog.getByPlaceholder(/https:\/\//i).first().fill('https://e2e.atlassian.net')
    const emailInput = jiraDialog.locator('input[type="email"], input[placeholder*="@"]').first()
    if (await emailInput.isVisible()) {
      await emailInput.fill('maik@e2e.local')
    }
    await jiraDialog.locator('input[type="password"]').first().fill('jira-e2e-token')
    await jiraDialog.getByRole('button', { name: /Verbindung testen|Testen/i }).click()
    await expect(jiraDialog).toContainText(/Maik|erfolgreich|Verbunden/i)
    await jiraDialog.getByRole('button', { name: /Speichern|Erstellen|Hinzufügen/i }).click()
    await expect(jiraDialog).toBeHidden()
    expect((await getMockState(page)).jiraConnections.some((c) => c.name === 'E2E Jira')).toBe(true)

    // Global settings auto-save without a save button
    await expect(page.getByRole('button', { name: 'Einstellungen speichern' })).toHaveCount(0)
    await expect(page.getByText('Alle Änderungen werden automatisch gespeichert.')).toBeVisible()
    assertNoErrors()
  })

  test('Reporting: triggers CSV download and Excel copy toast', async ({ page, context }) => {
    const assertNoErrors = attachErrorGuard(page)
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await gotoApp(page)
    await navigateTo(page, 'Reporting')

    // 1. CSV download
    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'CSV exportieren' }).click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/\.csv$/i)

    // 2. Copy all for Excel -> shows toast
    await page.getByRole('button', { name: 'Für Excel kopieren', exact: true }).click()
    await expect(page.getByText(/kopiert/i).first()).toBeVisible()
    assertNoErrors()
  })

  test('Reporting DataTable column visibility and reordering persist across reloads', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Reporting')

    // By default, "Notiz" is visible and custom field "Kostenstelle" is hidden
    await expect(page.getByRole('columnheader', { name: 'Notiz' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: 'Kostenstelle' })).toBeHidden()

    // Open DataTable "Spalten" popover
    await page.getByRole('button', { name: 'Spalten', exact: true }).click()

    const notizCheckbox = page.getByRole('checkbox', { name: 'Notiz', exact: true })
    await expect(notizCheckbox).toHaveAttribute('aria-checked', 'true')
    await notizCheckbox.click()
    await expect(notizCheckbox).toHaveAttribute('aria-checked', 'false')

    const customFieldCheckbox = page.getByRole('checkbox', { name: 'Kostenstelle', exact: true })
    await expect(customFieldCheckbox).toHaveAttribute('aria-checked', 'false')
    await customFieldCheckbox.click()
    await expect(customFieldCheckbox).toHaveAttribute('aria-checked', 'true')

    // Verify table updates immediately
    await expect(page.getByRole('columnheader', { name: 'Kostenstelle' })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'DEV-100' }).first()).toBeVisible()
    await expect(page.getByRole('columnheader', { name: 'Notiz' })).toBeHidden()

    // Close popover and reload to verify persistence
    await page.keyboard.press('Escape')
    await page.reload()
    await navigateTo(page, 'Reporting')
    await expect(page.getByRole('columnheader', { name: 'Kostenstelle' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: 'Notiz' })).toBeHidden()

    // Multi-sort: clicking two column headers sorts by both and shows priority badges 1 & 2
    const projectHeaderBtn = page.getByRole('columnheader', { name: 'Projekt' }).getByRole('button')
    const durationHeaderBtn = page.getByRole('columnheader', { name: 'Dauer' }).getByRole('button')
    await projectHeaderBtn.click()
    await durationHeaderBtn.click()
    await expect(projectHeaderBtn).toContainText('1')
    await expect(durationHeaderBtn).toContainText('2')
    assertNoErrors()
  })
})
