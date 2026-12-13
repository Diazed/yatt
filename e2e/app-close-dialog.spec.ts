import {
  expect,
  test,
  attachErrorGuard,
  clearMockCalls,
  dialogByTitle,
  getMockCalls,
  getMockState,
  gotoApp,
  setMockSetting,
  stopMockActiveTimer,
} from './helpers/app'

test.describe('AppCloseDialog (Anwendung schließen)', () => {
  test('opens when close is requested with active timer and validates all 3 actions', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await clearMockCalls(page)

    // 1. Trigger close -> dialog opens -> Abbrechen
    await page.evaluate(() => window.dispatchEvent(new Event('yatt-dev-close-requested')))
    const dialog = dialogByTitle(page, 'Anwendung schließen')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('Timer läuft noch')
    await expect(dialog).toContainText('YATT Desktop > Rust Backend')

    await dialog.getByRole('button', { name: 'Abbrechen' }).click()
    await expect(dialog).toBeHidden()
    expect((await getMockCalls(page, 'force_exit')).length).toBe(0)

    // 2. Trigger close -> Weiterlaufen lassen (keeps timer active, calls force_exit)
    await page.evaluate(() => window.dispatchEvent(new Event('yatt-dev-close-requested')))
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Weiterlaufen lassen' }).click()
    await expect(dialog).toBeHidden()

    await expect.poll(async () => (await getMockCalls(page, 'force_exit')).length).toBe(1)
    expect((await getMockCalls(page, 'stop_active_time_entry')).length).toBe(0)
    expect((await getMockState(page)).entries.some((e) => e.end_time === null)).toBe(true)

    // 3. Trigger close -> Stoppen & Schließen (stops timer AND calls force_exit)
    await clearMockCalls(page)
    await page.evaluate(() => window.dispatchEvent(new Event('yatt-dev-close-requested')))
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Stoppen & Schließen' }).click()
    await expect(dialog).toBeHidden()

    await expect.poll(async () => (await getMockCalls(page, 'force_exit')).length).toBe(1)
    expect((await getMockCalls(page, 'stop_active_time_entry')).length).toBe(1)
    expect((await getMockState(page)).entries.some((e) => e.end_time === null)).toBe(false)
    assertNoErrors()
  })

  test('exits immediately without dialog when NO timer is active', async ({ page }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await stopMockActiveTimer(page)
    await clearMockCalls(page)

    await page.evaluate(() => window.dispatchEvent(new Event('yatt-dev-close-requested')))

    await expect.poll(async () => (await getMockCalls(page, 'force_exit')).length).toBe(1)
    await expect(dialogByTitle(page, 'Anwendung schließen')).toBeHidden()
    assertNoErrors()
  })

  test('hides to tray without dialog when close_to_tray is enabled', async ({ page }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await setMockSetting(page, 'close_to_tray', 'true')
    await clearMockCalls(page)

    await page.evaluate(() => window.dispatchEvent(new Event('yatt-dev-close-requested')))

    await expect.poll(async () => (await getMockCalls(page, 'hide_to_tray')).length).toBe(1)
    expect((await getMockCalls(page, 'force_exit')).length).toBe(0)
    await expect(dialogByTitle(page, 'Anwendung schließen')).toBeHidden()
    assertNoErrors()
  })

  test('tray quit brings app from tray and opens AppCloseDialog when timer is active', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await setMockSetting(page, 'close_to_tray', 'true')
    await clearMockCalls(page)

    await page.evaluate(() => window.dispatchEvent(new Event('yatt-dev-tray-quit-requested')))

    await expect.poll(async () => (await getMockCalls(page, 'show_from_tray')).length).toBe(1)
    const dialog = dialogByTitle(page, 'Anwendung schließen')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Abbrechen' }).click()
    await expect(dialog).toBeHidden()
    assertNoErrors()
  })
})
