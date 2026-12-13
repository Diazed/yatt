import {
  expect,
  test,
  activeTimerBar,
  attachErrorGuard,
  getMockState,
  gotoApp,
  navigateTo,
  setMockSetting,
} from './helpers/app'

test.describe('Settings Behavior Rules (Live UI Effects)', () => {
  test('dashboard_activity_click_behavior: clicking active activity pauses in "pause" mode and stops in "stop" mode', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await setMockSetting(page, 'gitlab_bidi_worklog_mode', 'manual')

    // Switch Dashboard widget to "Kundenportal" tab -> "Code Review" has 0 open todos so clicking toggles timer directly
    await page.locator('main').getByRole('button', { name: 'Kundenportal' }).click()
    const reviewCard = page.locator('.activity-card').filter({ hasText: 'Code Review' }).first()
    await expect(reviewCard).toBeVisible()
    await reviewCard.click()
    await expect(activeTimerBar(page)).toContainText('Code Review')

    // 1. Default mode is 'pause' -> clicking active Code Review pauses timer
    await reviewCard.click()
    await expect(activeTimerBar(page).getByRole('button', { name: 'Fortsetzen', exact: true })).toBeVisible()
    // Clicking again resumes
    await reviewCard.click()
    await expect(activeTimerBar(page).getByRole('button', { name: 'Pause', exact: true })).toBeVisible()

    // 2. Switch setting to 'stop' -> clicking active Code Review stops timer completely!
    await setMockSetting(page, 'dashboard_activity_click_behavior', 'stop')
    await reviewCard.click()

    await expect(activeTimerBar(page)).toBeHidden()
    expect((await getMockState(page)).entries.find((e) => e.end_time === null)).toBeUndefined()
    assertNoErrors()
  })

  test('hide_active_note_on_pause: hides ActiveNoteWidget on pause and restores it on resume', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // Enable hide_active_note_on_pause in Settings -> Verhalten
    await navigateTo(page, 'Einstellungen')
    const settingsNav = page.getByRole('navigation', { name: 'Einstellungsbereiche' })
    await settingsNav.getByRole('button', { name: 'Arbeitszeiten' }).click()
    await page.getByRole('switch', { name: 'Erinnerung gegen Durcharbeiten' }).click()
    await page.getByRole('switch', { name: 'Hinweis bei zu wenig Pausen anzeigen' }).click()
    await settingsNav.getByRole('button', { name: 'Verhalten' }).click()
    await page.getByRole('switch', { name: 'Widget bei pausierter Tätigkeit ausblenden' }).click()
    await page.getByRole('button', { name: 'Einstellungen speichern' }).click()
    await expect(page.getByText(/Einstellungen.*gespeichert/i)).toBeVisible()
    await navigateTo(page, 'Dashboard')

    // Open ActiveNoteWidget
    await activeTimerBar(page).getByRole('button', { name: 'Notiz einblenden' }).click()
    const noteBox = page.getByPlaceholder('Notizen zur aktuellen Tätigkeit...')
    await expect(noteBox).toBeVisible()

    // Pause -> note widget automatically hides!
    await activeTimerBar(page).getByRole('button', { name: 'Pause', exact: true }).click()
    await expect(noteBox).toBeHidden()

    // Resume -> note widget automatically reappears!
    await activeTimerBar(page).getByRole('button', { name: 'Fortsetzen', exact: true }).click()
    await expect(noteBox).toBeVisible()
    assertNoErrors()
  })

  test('timeline_sort_order: reverses entry order inside day group between desc and asc', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    const todayContainer = page.locator('main').locator('.card').filter({ hasText: 'Heute' }).first()
    const getFirstActivityOrder = async () => {
      const text = await todayContainer.innerText()
      return {
        rustIdx: text.indexOf('Rust Backend'),
        uiIdx: text.indexOf('UI & Frontend'),
      }
    }

    // Default 'desc': Rust Backend (running, 10:50) appears BEFORE UI & Frontend (08:30)
    const descOrder = await getFirstActivityOrder()
    expect(descOrder.rustIdx).toBeGreaterThan(-1)
    expect(descOrder.uiIdx).toBeGreaterThan(-1)
    expect(descOrder.rustIdx).toBeLessThan(descOrder.uiIdx)

    // Switch to 'asc' via Settings -> Verhalten -> save -> back to Dashboard
    await navigateTo(page, 'Einstellungen')
    const settingsNav = page.getByRole('navigation', { name: 'Einstellungsbereiche' })
    await settingsNav.getByRole('button', { name: 'Arbeitszeiten' }).click()
    await page.getByRole('switch', { name: 'Erinnerung gegen Durcharbeiten' }).click()
    await page.getByRole('switch', { name: 'Hinweis bei zu wenig Pausen anzeigen' }).click()
    await settingsNav.getByRole('button', { name: 'Verhalten' }).click()

    await page.getByRole('combobox').nth(1).click()
    await page.getByRole('option', { name: 'Älteste zuerst' }).click()
    await page.getByRole('button', { name: 'Einstellungen speichern' }).click()
    await expect(page.getByText(/Einstellungen.*gespeichert/i)).toBeVisible()
    await navigateTo(page, 'Dashboard')

    // Now 'asc': UI & Frontend (08:30) appears BEFORE Rust Backend (10:50)!
    const ascOrder = await getFirstActivityOrder()
    expect(ascOrder.uiIdx).toBeLessThan(ascOrder.rustIdx)
    assertNoErrors()
  })

  test('show_seconds: displays seconds in timeline and header durations when enabled', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    await navigateTo(page, 'Einstellungen')
    const settingsNav = page.getByRole('navigation', { name: 'Einstellungsbereiche' })
    await settingsNav.getByRole('button', { name: 'Arbeitszeiten' }).click()
    await page.getByRole('switch', { name: 'Erinnerung gegen Durcharbeiten' }).click()
    await page.getByRole('switch', { name: 'Hinweis bei zu wenig Pausen anzeigen' }).click()
    await page.getByRole('switch', { name: /Sekunden/i }).first().click()
    await page.getByRole('button', { name: 'Einstellungen speichern' }).click()
    await expect(page.getByText(/Einstellungen.*gespeichert/i)).toBeVisible()
    await navigateTo(page, 'Dashboard')

    // Timeline entries now display HH:mm:ss timestamps (e.g. 08:30:00)
    await expect(page.locator('main')).toContainText('08:30:00')
    assertNoErrors()
  })
})
