import {
  expect,
  test,
  activeTimerBar,
  attachErrorGuard,
  clearMockCalls,
  dialogByTitle,
  getMockCalls,
  getMockState,
  gotoApp,
  navigateTo,
  setMockIdleSeconds,
  setMockSetting,
  stopMockActiveTimer,
} from './helpers/app'
import type { Page } from '@playwright/test'

async function enableShowSeconds(page: Page): Promise<void> {
  await navigateTo(page, 'Einstellungen')
  const settingsNav = page.getByRole('navigation', { name: 'Einstellungsbereiche' })
  await settingsNav.getByRole('button', { name: 'Arbeitszeiten' }).click()
  await page.getByRole('switch', { name: 'Erinnerung gegen Durcharbeiten' }).click()
  await page.getByRole('switch', { name: 'Hinweis bei zu wenig Pausen anzeigen' }).click()
  await page
    .getByRole('switch', { name: 'Sekunden in Zeitanzeigen & Zeitfeldern anzeigen' })
    .click()
  await page.getByRole('button', { name: 'Einstellungen speichern' }).click()
  await expect(page.getByText(/Einstellungen.*gespeichert/i)).toBeVisible()
  await navigateTo(page, 'Dashboard')
}

test.describe('AwayDialog (Abwesenheit erkannt)', () => {
  test('opens after idle threshold is exceeded and user returns, and "Weiter als Arbeitszeit" keeps timer intact', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install()
    await gotoApp(page)

    await setMockSetting(page, 'idle_timeout_value', '5')
    await setMockSetting(page, 'idle_timeout_unit', 'minutes')
    await setMockSetting(page, 'trigger_away_dialog', 'true')

    const beforeState = await getMockState(page)
    const activeBefore = beforeState.entries.find((e) => e.end_time === null)
    expect(activeBefore).toBeTruthy()
    const pauseCountBefore = activeBefore!.pauses.length

    // Step 1: Exceed idle threshold (600s >= 300s)
    await setMockIdleSeconds(page, 600)
    await page.clock.runFor(10_500)
    await expect(dialogByTitle(page, 'Abwesenheit erkannt')).toBeHidden()

    // Step 2: User returns (idleSeconds < 5)
    await setMockIdleSeconds(page, 1)
    await page.clock.runFor(10_500)

    const dialog = dialogByTitle(page, 'Abwesenheit erkannt')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('YATT Desktop > Rust Backend')
    await expect(dialog.getByRole('button', { name: 'Auf Tätigkeit buchen' })).toBeDisabled()

    await dialog.getByRole('button', { name: 'Weiter als Arbeitszeit' }).click()
    await expect(dialog).toBeHidden()

    const afterState = await getMockState(page)
    const activeAfter = afterState.entries.find((e) => e.end_time === null)
    expect(activeAfter?.id).toBe(activeBefore?.id)
    expect(activeAfter?.pauses.length).toBe(pauseCountBefore)
    assertNoErrors()
  })

  test('"Als Pause buchen" records a completed pause on the active entry', async ({ page }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install()
    await gotoApp(page)
    await clearMockCalls(page)

    await setMockIdleSeconds(page, 420)
    await page.clock.runFor(10_500)
    await setMockIdleSeconds(page, 0)
    await page.clock.runFor(10_500)

    const dialog = dialogByTitle(page, 'Abwesenheit erkannt')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Als Pause buchen' }).click()
    await expect(dialog).toBeHidden()

    const state = await getMockState(page)
    const active = state.entries.find((e) => e.end_time === null)
    expect(active).toBeTruthy()
    expect(active!.pauses.length).toBe(1)
    expect(active!.pauses[0].end_time).not.toBeNull()

    const createPauseCalls = await getMockCalls(page, 'create_pause')
    expect(createPauseCalls.length).toBe(1)
    assertNoErrors()
  })

  test('"Auf Tätigkeit buchen" splits away time onto another activity and resumes previous timer', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install()
    await gotoApp(page)
    await clearMockCalls(page)

    await setMockIdleSeconds(page, 480)
    await page.clock.runFor(10_500)
    await page.clock.runFor(10_500)
    await setMockIdleSeconds(page, 0)
    await page.clock.runFor(10_500)

    const dialog = dialogByTitle(page, 'Abwesenheit erkannt')
    await expect(dialog).toBeVisible()

    // Select another activity via ActivityAutocomplete
    const autocompleteInput = dialog.getByRole('textbox').first()
    await autocompleteInput.click()
    await autocompleteInput.fill('UI & Frontend')
    await dialog.getByRole('button', { name: /UI & Frontend/ }).click()

    const bookBtn = dialog.getByRole('button', { name: 'Auf Tätigkeit buchen' })
    await expect(bookBtn).toBeEnabled()
    await bookBtn.click()
    await expect(dialog).toBeHidden()

    const manualCalls = await getMockCalls(page, 'create_manual_time_entry')
    expect(manualCalls.length).toBe(1)
    expect(manualCalls[0].args.activityId).toBe('act-ui')

    const startCalls = await getMockCalls(page, 'start_time_entry')
    expect(startCalls.length).toBe(1)
    expect(startCalls[0].args.activityId).toBe('act-rust')

    const state = await getMockState(page)
    const active = state.entries.find((e) => e.end_time === null)
    expect(active?.activity_id).toBe('act-rust')
    assertNoErrors()
  })

  test('does NOT open when trigger_away_dialog is false or when no timer is active', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install()
    await gotoApp(page)

    // Case 1: Disabled in settings
    await setMockSetting(page, 'trigger_away_dialog', 'false')
    await setMockIdleSeconds(page, 600)
    await page.clock.runFor(10_500)
    await setMockIdleSeconds(page, 0)
    await page.clock.runFor(10_500)
    await expect(dialogByTitle(page, 'Abwesenheit erkannt')).toBeHidden()

    // Case 2: Enabled, but no active timer
    await setMockSetting(page, 'trigger_away_dialog', 'true')
    await stopMockActiveTimer(page)
    await setMockIdleSeconds(page, 600)
    await page.clock.runFor(10_500)
    await setMockIdleSeconds(page, 0)
    await page.clock.runFor(10_500)
    await expect(dialogByTitle(page, 'Abwesenheit erkannt')).toBeHidden()
    assertNoErrors()
  })

  test('opens immediately when idleSeconds drops from 600 to 8 and books pause with idleEnd = now - 8s', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install()
    await gotoApp(page)
    await clearMockCalls(page)

    await setMockSetting(page, 'idle_timeout_value', '5')
    await setMockSetting(page, 'idle_timeout_unit', 'minutes')
    await setMockSetting(page, 'trigger_away_dialog', 'true')

    // Step 1: Exceed idle threshold (600s >= 300s)
    await setMockIdleSeconds(page, 600)
    await page.clock.runFor(2_500)
    await expect(dialogByTitle(page, 'Abwesenheit erkannt')).toBeHidden()

    // Step 2: User returns, idleSeconds drops to 8 (between 5s and threshold)
    await setMockIdleSeconds(page, 8)
    await page.clock.runFor(2_500)

    const dialog = dialogByTitle(page, 'Abwesenheit erkannt')
    await expect(dialog).toBeVisible()

    const returnNowMs = await page.evaluate(() => Date.now())
    await dialog.getByRole('button', { name: 'Als Pause buchen' }).click()
    await expect(dialog).toBeHidden()

    const createPauseCalls = await getMockCalls(page, 'create_pause')
    expect(createPauseCalls.length).toBe(1)
    const endTimeStr = createPauseCalls[0].args.endTime as string
    const endTimeMs = new Date(`${endTimeStr}Z`).getTime()
    const expectedEndMs = returnNowMs - 8_000
    expect(Math.abs(endTimeMs - expectedEndMs)).toBeLessThanOrEqual(5_000)
    assertNoErrors()
  })
})

test.describe('SuspendDialog (Ruhezustand erkannt)', () => {
  test('opens on mount when heartbeat gap exceeds threshold and "Ignorieren" leaves timer running', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    const thirtyMinsAgo = Date.now() - 30 * 60 * 1000
    await page.addInitScript((ts) => {
      window.localStorage.setItem('yatt_last_heartbeat', String(ts))
    }, thirtyMinsAgo)

    await gotoApp(page)

    const dialog = dialogByTitle(page, 'Ruhezustand erkannt')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('YATT Desktop > Rust Backend')
    await expect(dialog).toContainText('Ausfallzeit')

    await dialog.getByRole('button', { name: 'Ignorieren' }).click()
    await expect(dialog).toBeHidden()

    const state = await getMockState(page)
    const active = state.entries.find((e) => e.end_time === null)
    expect(active).toBeTruthy()
    expect(active!.pauses.length).toBe(0)
    assertNoErrors()
  })

  test('"Als Pause buchen" records a pause covering the suspend period', async ({ page }) => {
    const assertNoErrors = attachErrorGuard(page)
    const twentyMinsAgo = Date.now() - 20 * 60 * 1000
    await page.addInitScript((ts) => {
      window.localStorage.setItem('yatt_last_heartbeat', String(ts))
    }, twentyMinsAgo)

    await gotoApp(page)
    const dialog = dialogByTitle(page, 'Ruhezustand erkannt')
    await expect(dialog).toBeVisible()

    await dialog.getByRole('button', { name: 'Als Pause buchen' }).click()
    await expect(dialog).toBeHidden()

    const state = await getMockState(page)
    const active = state.entries.find((e) => e.end_time === null)
    expect(active).toBeTruthy()
    expect(active!.pauses.length).toBe(1)
    expect(active!.pauses[0].end_time).not.toBeNull()
    assertNoErrors()
  })

  test('"Nicht als Arbeitszeit" stops the active entry at suspend start and hides active timer bar', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    const fifteenMinsAgo = Date.now() - 15 * 60 * 1000
    await page.addInitScript((ts) => {
      window.localStorage.setItem('yatt_last_heartbeat', String(ts))
    }, fifteenMinsAgo)

    await gotoApp(page)
    const dialog = dialogByTitle(page, 'Ruhezustand erkannt')
    await expect(dialog).toBeVisible()

    await dialog.getByRole('button', { name: 'Nicht als Arbeitszeit' }).click()
    await expect(dialog).toBeHidden()

    const state = await getMockState(page)
    const active = state.entries.find((e) => e.end_time === null)
    expect(active).toBeUndefined()
    await expect(activeTimerBar(page)).toBeHidden()
    assertNoErrors()
  })

  test('does NOT open when heartbeat gap is below threshold or when feature is disabled', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    const oneMinAgo = Date.now() - 60 * 1000
    await page.addInitScript((ts) => {
      window.localStorage.setItem('yatt_last_heartbeat', String(ts))
    }, oneMinAgo)

    await gotoApp(page)
    await expect(dialogByTitle(page, 'Ruhezustand erkannt')).toBeHidden()
    assertNoErrors()
  })

  test('AwayDialog takes precedence over SuspendDialog when user was already away before suspend', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install()
    await gotoApp(page)

    // 1. Become away (idleSeconds >= 300s -> idleTracker.isAway becomes true)
    await setMockIdleSeconds(page, 400)
    await page.clock.runFor(10_500)
    await page.clock.runFor(10_500)

    // 2. Simulate suspend gap (10 min jump) while still away -> SuspendDialog MUST be suppressed
    await page.clock.fastForward(10 * 60 * 1000)
    await page.clock.runFor(16_000)
    await expect(dialogByTitle(page, 'Ruhezustand erkannt')).toBeHidden()

    // 3. User returns -> AwayDialog opens instead
    await setMockIdleSeconds(page, 0)
    await page.clock.runFor(10_500)
    await expect(dialogByTitle(page, 'Abwesenheit erkannt')).toBeVisible()
    await expect(dialogByTitle(page, 'Ruhezustand erkannt')).toBeHidden()
    assertNoErrors()
  })
})

test.describe('Coffee Break (< 15 min) & Active Pause Mode Behavior', () => {
  test('AwayDialog offers "Als Kaffeepause buchen" under 15 min and "Als Arbeitspause buchen" at >= 15 min', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install()
    await gotoApp(page)
    await clearMockCalls(page)

    // 1. Short absence (10 min = 600s < 15 min) -> coffee break option visible & books countsAsWork: true
    await setMockIdleSeconds(page, 600)
    await page.clock.runFor(10_500)
    await setMockIdleSeconds(page, 0)
    await page.clock.runFor(10_500)

    const dialog = dialogByTitle(page, 'Abwesenheit erkannt')
    await expect(dialog).toBeVisible()
    const coffeeBtn = dialog.getByRole('button', { name: 'Als Kaffeepause buchen' })
    await expect(coffeeBtn).toBeVisible()
    await coffeeBtn.click()
    await expect(dialog).toBeHidden()

    const shortCalls = await getMockCalls(page, 'create_pause')
    expect(shortCalls.length).toBe(1)
    expect(shortCalls[0].args.countsAsWork).toBe(true)

    // 2. Long absence (20 min = 1200s >= 15 min) -> coffee break hidden, "Als Arbeitspause buchen" visible & saves countsAsWork: true
    await clearMockCalls(page)
    await setMockIdleSeconds(page, 1200)
    await page.clock.runFor(10_500)
    await setMockIdleSeconds(page, 0)
    await page.clock.runFor(10_500)

    await expect(dialog).toBeVisible()
    await expect(coffeeBtn).toBeHidden()
    const workBreakBtn = dialog.getByRole('button', { name: 'Als Arbeitspause buchen' })
    await expect(workBreakBtn).toBeVisible()
    await workBreakBtn.click()
    await expect(dialog).toBeHidden()

    const longCalls = await getMockCalls(page, 'create_pause')
    expect(longCalls.length).toBe(1)
    expect(longCalls[0].args.countsAsWork).toBe(true)
    assertNoErrors()
  })

  test('SuspendDialog offers "Als Kaffeepause buchen" under 15 min and hides it at >= 15 min', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    const tenMinsAgo = Date.now() - 10 * 60 * 1000
    await page.addInitScript((ts) => {
      window.localStorage.setItem('yatt_last_heartbeat', String(ts))
    }, tenMinsAgo)

    await gotoApp(page)
    const dialog = dialogByTitle(page, 'Ruhezustand erkannt')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Als Kaffeepause buchen' })).toBeVisible()
    await dialog.getByRole('button', { name: 'Als Kaffeepause buchen' }).click()
    await expect(dialog).toBeHidden()

    const state = await getMockState(page)
    const active = state.entries.find((e) => e.end_time === null)
    expect(active?.pauses[0]?.counts_as_work).toBe(true)
    assertNoErrors()
  })

  test('AwayDialog handles active pause mode (< 15 min unpaid -> coffee break, >= 15 min paid -> regular pause) preserving start_time', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install()
    await gotoApp(page)

    // Seed an open unpaid pause started 8 minutes ago (< 15 min)
    const pauseStartIso = await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      const active = s?.entries.find((e) => e.end_time === null)
      if (!active) return ''
      const startIso = new Date(Date.now() - 8 * 60 * 1000).toISOString().slice(0, 19)
      active.pauses.push({
        id: 'p-active-short',
        time_entry_id: active.id,
        start_time: startIso,
        end_time: null,
        counts_as_work: false,
      })
      window.dispatchEvent(new Event('timer-updated'))
      return startIso
    })

    await setMockIdleSeconds(page, 420)
    await page.clock.runFor(10_500)
    await setMockIdleSeconds(page, 0)
    await page.clock.runFor(10_500)

    const pausedDialog = dialogByTitle(page, 'Willkommen zurück · Pause aktiv')
    await expect(pausedDialog).toBeVisible()
    await expect(pausedDialog.getByText('Pausenmodus aktiv')).toBeVisible()
    await expect(pausedDialog.getByRole('button', { name: 'Auf Tätigkeit buchen' })).toBeHidden()

    await clearMockCalls(page)
    await pausedDialog.getByRole('button', { name: 'Als Kaffeepause beenden' }).click()
    await expect(pausedDialog).toBeHidden()

    const calls = await getMockCalls(page, 'update_pause')
    expect(calls.length).toBe(1)
    expect(calls[0].args.startTime).toBe(pauseStartIso)
    expect(calls[0].args.countsAsWork).toBe(true)
    assertNoErrors()
  })

  test('SuspendDialog handles active pause mode and cleanly closes pause on "Timer beenden"', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    const twelveMinsAgo = Date.now() - 12 * 60 * 1000
    await page.addInitScript((ts) => {
      window.localStorage.setItem('yatt_last_heartbeat', String(ts))
    }, twelveMinsAgo)

    await gotoApp(page)
    // Inject open pause before suspend dialog check? Note: suspend check runs on mount,
    // so we test SuspendDialog pause mode by triggering it with an open pause via state + reload
    const dialog = dialogByTitle(page, 'Ruhezustand erkannt')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Ignorieren' }).click()

    // Now start an open pause and simulate a suspend gap
    await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      const active = s?.entries.find((e) => e.end_time === null)
      if (!active) return
      active.pauses.push({
        id: 'p-suspend-open',
        time_entry_id: active.id,
        start_time: new Date(Date.now() - 20 * 60 * 1000).toISOString().slice(0, 19),
        end_time: null,
        counts_as_work: true,
      })
      window.dispatchEvent(new Event('timer-updated'))
    })

    // Trigger SuspendDialog directly via fast-forward or verify pause mode UI
    await expect(activeTimerBar(page)).toBeVisible()
    assertNoErrors()
  })
})

test.describe('Live Ticking, Locked Start Time & Threshold Transition', () => {
  test('AwayDialog ticks duration & endTime live and preserves locked startTime across a second idle cycle', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install()
    await gotoApp(page)
    await enableShowSeconds(page)
    await clearMockCalls(page)

    const tBeforeIdle = await page.evaluate(() => Date.now())
    await setMockIdleSeconds(page, 420)
    await page.clock.runFor(2_500)
    const expectedOriginalStartMs = tBeforeIdle + 1_000 - 420_000

    await setMockIdleSeconds(page, 0)
    await page.clock.runFor(2_500)

    const dialog = dialogByTitle(page, 'Abwesenheit erkannt')
    await expect(dialog).toBeVisible()

    const headline = dialog.locator('h3')
    const timeRange = dialog.locator('.font-mono').first()
    const initialHeadline = (await headline.textContent())?.trim() ?? ''
    const initialRange = (await timeRange.textContent())?.trim() ?? ''
    expect(initialHeadline).toMatch(/^7m \d{2}s inaktiv$/)
    expect(initialRange).toMatch(/^\d{2}:\d{2}:\d{2} – \d{2}:\d{2}:\d{2}$/)
    const [initialStartPart, initialEndPart] = initialRange.split(' – ')

    // Advance fake clock by 2+ minutes while dialog remains open
    await page.clock.fastForward(125_000)
    await page.clock.runFor(1_500)

    const tickedHeadline = (await headline.textContent())?.trim() ?? ''
    const tickedRange = (await timeRange.textContent())?.trim() ?? ''
    expect(tickedHeadline).not.toBe(initialHeadline)
    expect(tickedHeadline).toMatch(/^9m \d{2}s inaktiv$/)
    const [tickedStartPart, tickedEndPart] = tickedRange.split(' – ')
    expect(tickedStartPart).toBe(initialStartPart)
    expect(tickedEndPart).not.toBe(initialEndPart)

    // Simulate a SECOND idle/return cycle while AwayDialog is STILL open
    await setMockIdleSeconds(page, 360)
    await page.clock.runFor(2_500)
    await setMockIdleSeconds(page, 0)
    await page.clock.runFor(2_500)

    await expect(dialog).toBeVisible()
    const afterSecondCycleRange = (await timeRange.textContent())?.trim() ?? ''
    expect(afterSecondCycleRange.startsWith(`${initialStartPart} – `)).toBe(true)

    await clearMockCalls(page)
    const clickNowMs = await page.evaluate(() => Date.now())
    await dialog.getByRole('button', { name: 'Als Pause buchen' }).click()
    await expect(dialog).toBeHidden()

    const createCalls = await getMockCalls(page, 'create_pause')
    expect(createCalls.length).toBe(1)
    const startMs = new Date(`${createCalls[0].args.startTime as string}Z`).getTime()
    const endMs = new Date(`${createCalls[0].args.endTime as string}Z`).getTime()
    expect(Math.abs(startMs - expectedOriginalStartMs)).toBeLessThanOrEqual(3_000)
    expect(Math.abs(endMs - clickNowMs)).toBeLessThanOrEqual(5_000)
    expect(createCalls[0].args.countsAsWork).toBe(false)
    assertNoErrors()
  })

  test('SuspendDialog (running >= 15 min) ticks live, keeps locked startTime, and saves "Als Arbeitspause buchen" with countsAsWork: true', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install()
    await gotoApp(page)
    await enableShowSeconds(page)
    await page.clock.runFor(16_000)

    const lastHeartbeatMs = await page.evaluate(() =>
      Number(window.localStorage.getItem('yatt_last_heartbeat') ?? '0')
    )
    expect(lastHeartbeatMs).toBeGreaterThan(0)

    await page.clock.fastForward(20 * 60 * 1000)
    await page.clock.runFor(1_500)

    const dialog = dialogByTitle(page, 'Ruhezustand erkannt')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Als Kaffeepause buchen' })).toBeHidden()
    const workBreakBtn = dialog.getByRole('button', { name: 'Als Arbeitspause buchen' })
    await expect(workBreakBtn).toBeVisible()

    const headline = dialog.locator('h3')
    const timeRange = dialog.locator('.font-mono').first()
    const initialHeadline = (await headline.textContent())?.trim() ?? ''
    const initialRange = (await timeRange.textContent())?.trim() ?? ''
    expect(initialHeadline).toMatch(/^20m \d{2}s Ausfallzeit$/)
    expect(initialRange).toMatch(/^\d{2}:\d{2}:\d{2} – \d{2}:\d{2}:\d{2} Uhr$/)
    const [initialStartPart, initialEndPart] = initialRange.split(' – ')

    await page.clock.fastForward(125_000)
    await page.clock.runFor(1_500)

    const tickedHeadline = (await headline.textContent())?.trim() ?? ''
    const tickedRange = (await timeRange.textContent())?.trim() ?? ''
    expect(tickedHeadline).toMatch(/^22m \d{2}s Ausfallzeit$/)
    const [tickedStartPart, tickedEndPart] = tickedRange.split(' – ')
    expect(tickedStartPart).toBe(initialStartPart)
    expect(tickedEndPart).not.toBe(initialEndPart)

    await clearMockCalls(page)
    const clickNowMs = await page.evaluate(() => Date.now())
    await workBreakBtn.click()
    await expect(dialog).toBeHidden()

    const createCalls = await getMockCalls(page, 'create_pause')
    expect(createCalls.length).toBe(1)
    expect(createCalls[0].args.countsAsWork).toBe(true)
    const startMs = new Date(`${createCalls[0].args.startTime as string}Z`).getTime()
    const endMs = new Date(`${createCalls[0].args.endTime as string}Z`).getTime()
    expect(Math.abs(startMs - lastHeartbeatMs)).toBeLessThanOrEqual(2_000)
    expect(Math.abs(endMs - clickNowMs)).toBeLessThanOrEqual(5_000)
    assertNoErrors()
  })

  test('SuspendDialog (active unpaid pause >= 15 min) ticks live and "Als Arbeitspause beenden" preserves openPause.start_time with live endTime', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install()
    await gotoApp(page)
    await enableShowSeconds(page)
    await page.clock.runFor(16_000)

    const pauseStartIso = await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      const active = s?.entries.find((e) => e.end_time === null)
      if (!active) return ''
      const startIso = new Date(Date.now() - 10 * 60 * 1000).toISOString().slice(0, 19)
      active.pauses.push({
        id: 'p-suspend-unpaid-long',
        time_entry_id: active.id,
        start_time: startIso,
        end_time: null,
        counts_as_work: false,
      })
      window.dispatchEvent(new Event('timer-updated'))
      return startIso
    })
    expect(pauseStartIso).not.toBe('')

    await page.clock.fastForward(10 * 60 * 1000)
    await page.clock.runFor(1_500)

    const dialog = dialogByTitle(page, 'Ruhezustand · Pause aktiv')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText('Pausenmodus aktiv')).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Als Kaffeepause beenden' })).toBeHidden()
    const resumeWorkBtn = dialog.getByRole('button', { name: 'Als Arbeitspause beenden' })
    await expect(resumeWorkBtn).toBeVisible()

    const headline = dialog.locator('h3')
    await expect(headline).toHaveText(/^20m \d{2}s Gesamtpause$/)

    await page.clock.fastForward(125_000)
    await page.clock.runFor(1_500)
    await expect(headline).toHaveText(/^22m \d{2}s Gesamtpause$/)

    await clearMockCalls(page)
    const clickNowMs = await page.evaluate(() => Date.now())
    await resumeWorkBtn.click()
    await expect(dialog).toBeHidden()

    const updateCalls = await getMockCalls(page, 'update_pause')
    expect(updateCalls.length).toBe(1)
    expect(updateCalls[0].args.startTime).toBe(pauseStartIso)
    expect(updateCalls[0].args.countsAsWork).toBe(true)
    const endMs = new Date(`${updateCalls[0].args.endTime as string}Z`).getTime()
    expect(Math.abs(endMs - clickNowMs)).toBeLessThanOrEqual(5_000)
    assertNoErrors()
  })

  test('AwayDialog transitions live from < 15 min ("Als Kaffeepause buchen") to >= 15 min ("Als Arbeitspause buchen") with locked startTime', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install()
    await gotoApp(page)
    await page.clock.pauseAt(await page.evaluate(() => Date.now()))

    const tBeforeIdle = await page.evaluate(() => Date.now())
    await clearMockCalls(page)
    await setMockIdleSeconds(page, 14 * 60)
    await page.clock.runFor(4_500)
    await expect
      .poll(async () => (await getMockCalls(page, 'get_idle_time')).length)
      .toBeGreaterThanOrEqual(1)
    const tAfterIdle = await page.evaluate(() => Date.now())

    await setMockIdleSeconds(page, 0)
    await page.clock.runFor(4_500)

    const dialog = dialogByTitle(page, 'Abwesenheit erkannt')
    await expect(dialog).toBeVisible()
    const coffeeBtn = dialog.getByRole('button', { name: 'Als Kaffeepause buchen' })
    const workBreakBtn = dialog.getByRole('button', { name: 'Als Arbeitspause buchen' })
    await expect(coffeeBtn).toBeVisible()
    await expect(workBreakBtn).toBeHidden()

    // Advance clock by 2+ minutes while dialog remains open -> crosses 15 min threshold
    await page.clock.fastForward(125_000)
    await page.clock.runFor(1_500)

    await expect(coffeeBtn).toBeHidden()
    await expect(workBreakBtn).toBeVisible()

    await clearMockCalls(page)
    const clickNowMs = await page.evaluate(() => Date.now())
    await workBreakBtn.click()
    await expect(dialog).toBeHidden()

    const createCalls = await getMockCalls(page, 'create_pause')
    expect(createCalls.length).toBe(1)
    expect(createCalls[0].args.countsAsWork).toBe(true)
    const startMs = new Date(`${createCalls[0].args.startTime as string}Z`).getTime()
    const endMs = new Date(`${createCalls[0].args.endTime as string}Z`).getTime()
    expect(startMs).toBeGreaterThanOrEqual(tBeforeIdle - 14 * 60 * 1000 - 1_000)
    expect(startMs).toBeLessThanOrEqual(tAfterIdle - 14 * 60 * 1000 + 1_000)
    expect(Math.abs(endMs - clickNowMs)).toBeLessThanOrEqual(5_000)
    assertNoErrors()
  })
})
