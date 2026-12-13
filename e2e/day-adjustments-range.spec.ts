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

test.describe('Multi-Day DayAdjustments & ReportingSummaryFooter', () => {
  test('creates multi-day adjustment skipping weekends when checked, and includes weekends when unchecked', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    await navigateTo(page, 'Reporting')

    // Open DayAdjustmentDialog from Reporting toolbar
    await page.getByRole('button', { name: 'Soll-Zeit anpassen' }).click()
    const dialog = dialogByTitle(page, 'Soll-Zeit / Abwesenheit anpassen')
    await expect(dialog).toBeVisible()

    // Enter Fri 2026-12-11 -> Tue 2026-12-15 via AppDatePicker spinbuttons (day/month/year)
    // AppDatePicker uses Reka UI DateField: 1st group = Von, 2nd group = Bis
    const dateGroups = dialog.locator('[role="group"]')
    const vonDay = dateGroups.nth(0).getByRole('spinbutton').nth(0)
    const bisDay = dateGroups.nth(1).getByRole('spinbutton').nth(0)

    await vonDay.click()
    await page.keyboard.type('11')
    await bisDay.click()
    await page.keyboard.type('15')

    // Multi-day checkbox MUST appear!
    const skipCheckbox = dialog.getByRole('checkbox')
    await expect(skipCheckbox).toBeVisible()
    await expect(skipCheckbox).toBeChecked()

    await dialog.getByPlaceholder(/Urlaub, Gleittag/i).fill('Urlaub Skip-WE')
    await clearMockCalls(page)
    await dialog.getByRole('button', { name: 'Speichern' }).click()
    await expect(dialog).toBeHidden()

    const calls1 = await getMockCalls(page, 'upsert_day_adjustments_range')
    expect(calls1.length).toBe(1)
    expect(calls1[0].args.skipZeroTargetDays).toBe(true)

    // 5 days (Fri, Sat, Sun, Mon, Tue) minus Sat & Sun = 3 adjustments!
    const state1 = await getMockState(page)
    expect(state1.dayAdjustments.length).toBe(3)
    expect(state1.dayAdjustments.map((a) => a.date)).toEqual([
      '2026-12-11',
      '2026-12-14',
      '2026-12-15',
    ])

    // Now test with skipZeroTargetDays UNCHECKED -> all 5 days created!
    await page.getByRole('button', { name: 'Soll-Zeit anpassen' }).click()
    await expect(dialog).toBeVisible()
    await dateGroups.nth(0).getByRole('spinbutton').nth(0).click()
    await page.keyboard.type('11')
    await dateGroups.nth(1).getByRole('spinbutton').nth(0).click()
    await page.keyboard.type('15')
    await dialog.getByRole('checkbox').uncheck()
    await dialog.getByPlaceholder(/Urlaub, Gleittag/i).fill('Urlaub Inkl-WE')
    await clearMockCalls(page)
    await dialog.getByRole('button', { name: 'Speichern' }).click()
    await expect(dialog).toBeHidden()

    const calls2 = await getMockCalls(page, 'upsert_day_adjustments_range')
    expect(calls2[0].args.skipZeroTargetDays).toBe(false)
    expect((await getMockState(page)).dayAdjustments.length).toBe(5)
    assertNoErrors()
  })

  test('edits and removes a day adjustment directly from ReportingSummaryFooter', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // Seed an adjustment for today so it appears in Reporting's "Diese Woche" footer strip
    const todayStr = new Date().toISOString().slice(0, 10)
    await page.evaluate((d) => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      s?.dayAdjustments.push({ id: 'adj-seed-1', date: d, target_minutes: 0, note: 'Seed-Urlaub' })
    }, todayStr)

    await navigateTo(page, 'Reporting')
    await expect(page.getByText('Tages-Ausnahmen:')).toBeVisible()

    // Click badge to edit adjustment
    const strip = page.locator('div').filter({ hasText: 'Tages-Ausnahmen:' }).last()
    await strip.getByRole('button').first().click()

    const editDialog = dialogByTitle(page, 'Tages-Soll bearbeiten')
    await expect(editDialog).toBeVisible()
    await editDialog.getByRole('button', { name: /4h/ }).click()
    await editDialog.getByRole('button', { name: 'Speichern' }).click()
    await expect(editDialog).toBeHidden()

    expect((await getMockState(page)).dayAdjustments[0]?.target_minutes).toBe(240)

    // Remove adjustment via X button in footer strip
    await clearMockCalls(page)
    await strip.getByRole('button').nth(1).click()
    await expect.poll(async () => (await getMockCalls(page, 'delete_day_adjustment')).length).toBe(1)
    expect((await getMockState(page)).dayAdjustments.length).toBe(0)
    assertNoErrors()
  })
})
