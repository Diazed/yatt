import {
  expect,
  test,
  activeTimerBar,
  attachErrorGuard,
  clearMockCalls,
  getMockCalls,
  getMockState,
  gotoApp,
  navigateTo,
  setMockSetting,
} from './helpers/app'

test.describe('Pomodoro & BreakReminderBanner', () => {
  test('Pomodoro full cycle: start session -> focus done prompt -> break -> extend -> continue work -> stop', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install()
    await gotoApp(page)

    // Enable Pomodoro via Settings -> Arbeitszeiten tab and configure 1 min focus / 1 min break
    await setMockSetting(page, 'trigger_suspend_dialog', 'false')
    await navigateTo(page, 'Einstellungen')
    await page.getByRole('button', { name: 'Arbeitszeiten' }).click()
    await page.getByRole('switch', { name: 'Erinnerung gegen Durcharbeiten' }).click()
    await page.getByRole('switch', { name: 'Hinweis bei zu wenig Pausen anzeigen' }).click()
    await page.getByRole('switch', { name: 'Pomodoro-Modus aktivieren' }).click()

    await page.getByPlaceholder('25', { exact: true }).fill('1')
    await page.getByPlaceholder('5', { exact: true }).fill('1')
    await page.getByPlaceholder('4', { exact: true }).fill('2')
    await page.getByRole('button', { name: 'Einstellungen speichern' }).click()

    await navigateTo(page, 'Dashboard')

    // Click "Pomodoro starten" in ActiveTimerActions
    const pomodoroBtn = activeTimerBar(page).getByRole('button', { name: 'Pomodoro starten' })
    await expect(pomodoroBtn).toBeVisible()
    await pomodoroBtn.click()

    await expect(page.getByText('Fokus 1/2')).toBeVisible()

    // Run 60 seconds of focus time -> completion prompt appears!
    await page.clock.runFor(61_000)
    await expect(page.getByText('Fokusblock 1/2 geschafft — Pause starten?')).toBeVisible()

    // Click "Pause starten" -> starts pause on active entry & enters Kurze Pause
    await page.getByRole('button', { name: 'Pause starten' }).click()
    await expect(page.getByText('Kurze Pause')).toBeVisible()

    await expect
      .poll(async () => {
        const s = await getMockState(page)
        return s.entries.find((e) => e.end_time === null)?.pauses.some((p) => p.end_time === null) ?? false
      })
      .toBe(true)

    // Run 60 seconds of break -> break done prompt appears!
    await page.clock.runFor(61_000)
    await expect(page.getByText('Pause beendet — bereit zum Weiterarbeiten?')).toBeVisible()

    // Extend break by +5 Min -> returns to Kurze Pause pill
    await page.getByRole('button', { name: '+5 Min' }).click()
    await expect(page.getByText('Kurze Pause')).toBeVisible()

    // Run 5 minutes -> break done prompt appears again -> click "Weiterarbeiten"
    await page.clock.runFor(5 * 60 * 1000 + 2_000)
    await expect(page.getByText('Pause beendet — bereit zum Weiterarbeiten?')).toBeVisible()
    await page.getByRole('button', { name: 'Weiterarbeiten' }).click()

    // Advances to Fokus 2/2 and closes pause!
    await expect(page.getByText('Fokus 2/2')).toBeVisible()
    await expect
      .poll(async () => {
        const s = await getMockState(page)
        return s.entries.find((e) => e.end_time === null)?.pauses.some((p) => p.end_time === null) ?? true
      })
      .toBe(false)

    // Stop pomodoro session -> pill disappears, active timer keeps running!
    await page.getByRole('button', { name: 'Pomodoro beenden' }).first().click()
    await expect(page.getByText('Fokus 2/2')).toBeHidden()
    await expect(activeTimerBar(page)).toBeVisible()
    assertNoErrors()
  })

  test('BreakReminderBanner appears after continuous work and supports snooze and start break', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    // Set time to 12:30 today so seeded entry-3 (started at 10:50) has > 90m continuous work!
    const now = new Date()
    now.setHours(12, 30, 0, 0)
    await page.clock.install({ time: now })
    await gotoApp(page)
    await setMockSetting(page, 'trigger_suspend_dialog', 'false')

    // Break reminders are enabled by default (90 min) -> banner appears automatically!
    const banner = page
      .locator('div.fixed')
      .filter({ hasText: 'Pause starten' })
      .filter({ hasText: '15 Min später' })
    await expect(banner).toBeVisible()

    // 1. Snooze ("15 Min später") hides banner
    await banner.getByRole('button', { name: '15 Min später' }).click()
    await expect(banner).toBeHidden()

    // Advance 16 minutes + poll tick -> banner returns
    await page.clock.fastForward(16 * 60 * 1000)
    await page.clock.runFor(31_000)
    await expect(banner).toBeVisible()

    // 2. "Pause starten" starts pause on active entry and hides banner
    await banner.getByRole('button', { name: 'Pause starten' }).click()
    await expect(banner).toBeHidden()

    const state = await getMockState(page)
    const active = state.entries.find((e) => e.end_time === null)
    expect(active?.pauses.some((p) => p.end_time === null)).toBe(true)
    assertNoErrors()
  })

  test('Pomodoro: "Überspringen" advances without pause, triggers "Lange Pause", toggles paid/unpaid, and resets cycle', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install()
    await gotoApp(page)

    await setMockSetting(page, 'trigger_suspend_dialog', 'false')
    await navigateTo(page, 'Einstellungen')
    await page.getByRole('button', { name: 'Arbeitszeiten' }).click()
    await page.getByRole('switch', { name: 'Erinnerung gegen Durcharbeiten' }).click()
    await page.getByRole('switch', { name: 'Hinweis bei zu wenig Pausen anzeigen' }).click()
    await page.getByRole('switch', { name: 'Pomodoro-Modus aktivieren' }).click()
    await page.getByPlaceholder('25', { exact: true }).fill('1')
    await page.getByPlaceholder('5', { exact: true }).fill('1')
    await page.getByPlaceholder('15', { exact: true }).fill('2')
    await page.getByPlaceholder('4', { exact: true }).fill('2')
    await page.getByRole('button', { name: 'Einstellungen speichern' }).click()
    await navigateTo(page, 'Dashboard')

    await activeTimerBar(page).getByRole('button', { name: 'Pomodoro starten' }).click()
    await expect(page.getByText('Fokus 1/2')).toBeVisible()

    // Complete cycle 1 -> click "Überspringen" -> jumps directly to Fokus 2/2 without starting a pause
    await page.clock.runFor(61_000)
    await expect(page.getByText('Fokusblock 1/2 geschafft — Pause starten?')).toBeVisible()
    await page.getByRole('button', { name: 'Überspringen' }).click()
    await expect(page.getByText('Fokus 2/2')).toBeVisible()
    expect(
      (await getMockState(page)).entries.find((e) => e.end_time === null)?.pauses.length
    ).toBe(0)

    // Complete cycle 2 -> click "Pause starten" -> enters "Lange Pause"!
    await page.clock.runFor(61_000)
    await expect(page.getByText('Fokusblock 2/2 geschafft — Pause starten?')).toBeVisible()
    await page.getByRole('button', { name: 'Pause starten' }).click()
    await expect(page.getByText('Lange Pause')).toBeVisible()

    // Toggle paid/unpaid pause -> calls update_pause with countsAsWork: false
    await clearMockCalls(page)
    await page.getByRole('button', { name: /Zählt als Arbeitszeit · Klicken/ }).click()
    await expect.poll(async () => (await getMockCalls(page, 'update_pause')).length).toBe(1)
    expect((await getMockCalls(page, 'update_pause'))[0].args.countsAsWork).toBe(false)

    // Reset cycle -> returns to Fokus 1/2 and stops open pause
    await page.getByRole('button', { name: 'Zyklus zurücksetzen' }).click()
    await expect(page.getByText('Fokus 1/2')).toBeVisible()
    await expect
      .poll(async () => {
        const s = await getMockState(page)
        return s.entries.find((e) => e.end_time === null)?.pauses.some((p) => p.end_time === null) ?? true
      })
      .toBe(false)
    assertNoErrors()
  })

  test('BreakReminderBanner: "Heute ausblenden" persists in localStorage and stays dismissed after reload', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    const now = new Date()
    now.setHours(12, 30, 0, 0)
    await page.clock.install({ time: now })
    await gotoApp(page)
    await setMockSetting(page, 'trigger_suspend_dialog', 'false')

    const banner = page
      .locator('div.fixed')
      .filter({ hasText: 'Zeit für eine kurze Ruhephase' })
    await expect(banner).toBeVisible()

    await banner.getByRole('button', { name: 'Heute ausblenden' }).click()
    await expect(banner).toBeHidden()

    const stored = await page.evaluate(() =>
      window.localStorage.getItem('yatt_break_dismissed_continuous')
    )
    expect(stored).toMatch(/^\d{4}-\d{2}-\d{2}$/)

    // Reload page -> stays hidden!
    await page.reload()
    await expect(page.locator('aside').first()).toBeVisible()
    await expect(banner).toBeHidden()
    assertNoErrors()
  })

  test('BreakReminderBanner: shows low_ratio reminder ("Heute noch wenig Pause gemacht") when worked >= 4h with < 15m break', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    // Set time to 13:30 so total worked today across entry-1 (1h35m) + entry-2 (30m) + entry-3 (2h40m) = 4h45m (>= 4h),
    // total breaks = 10m (pause-1) + 5m (gap 10:45-10:50) -> wait, let's set gap to 0 / remove pause-1 so breaks < 15m!
    const now = new Date()
    now.setHours(13, 30, 0, 0)
    await page.clock.install({ time: now })
    await gotoApp(page)

    // Remove pause-1 so breaks < 15m, then toggle off continuous reminder in Settings so only low_ratio triggers
    await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      const e1 = s?.entries.find((e) => e.id === 'entry-1')
      if (e1) e1.pauses = []
      window.dispatchEvent(new Event('timer-updated'))
    })

    await navigateTo(page, 'Einstellungen')
    await page.getByRole('button', { name: 'Arbeitszeiten' }).click()
    await page.getByRole('switch', { name: 'Erinnerung gegen Durcharbeiten' }).click()

    const lowRatioBanner = page
      .locator('div.fixed')
      .filter({ hasText: 'Heute noch wenig Pause gemacht' })
    await expect(lowRatioBanner).toBeVisible()
    await expect(lowRatioBanner).toContainText('gönn dir bewusst eine Erholungspause')
    assertNoErrors()
  })
})
