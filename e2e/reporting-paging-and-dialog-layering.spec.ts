import {
  expect,
  test,
  attachErrorGuard,
  clearMockCalls,
  dialogByTitle,
  getMockCalls,
  gotoApp,
  navigateTo,
  setMockIdleSeconds,
} from './helpers/app'
import type { Page } from '@playwright/test'

interface ExpectedPeriodBounds {
  today: string
  yesterday: string
  thisWeekStart: string
  thisWeekEnd: string
  prevWeekStart: string
  prevWeekEnd: string
  thisMonthStart: string
  thisMonthEnd: string
  thisMonthLabel: string
  prevMonthStart: string
  prevMonthEnd: string
  prevMonthLabel: string
}

async function getExpectedPeriodBounds(page: Page): Promise<ExpectedPeriodBounds> {
  return page.evaluate(() => {
    const fmt = (d: Date): string => {
      const y = d.getFullYear()
      const m = String(d.getMonth() + 1).padStart(2, '0')
      const day = String(d.getDate()).padStart(2, '0')
      return `${y}-${m}-${day}`
    }
    const addDays = (d: Date, delta: number): Date => {
      const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate())
      copy.setDate(copy.getDate() + delta)
      return copy
    }
    const weekBounds = (anchor: Date): [string, string] => {
      const dayOfWeek = anchor.getDay()
      const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
      const monday = addDays(anchor, mondayOffset)
      const sunday = addDays(monday, 6)
      return [fmt(monday), fmt(sunday)]
    }
    const monthBounds = (year: number, monthIndex: number): [string, string, string] => {
      const first = new Date(year, monthIndex, 1)
      const last = new Date(year, monthIndex + 1, 0)
      const label = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric' }).format(first)
      return [fmt(first), fmt(last), label]
    }

    const now = new Date()
    const today = fmt(now)
    const yesterday = fmt(addDays(now, -1))
    const [thisWeekStart, thisWeekEnd] = weekBounds(now)
    const [prevWeekStart, prevWeekEnd] = weekBounds(addDays(now, -7))
    const [thisMonthStart, thisMonthEnd, thisMonthLabel] = monthBounds(
      now.getFullYear(),
      now.getMonth()
    )
    const prevMonthAnchor = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const [prevMonthStart, prevMonthEnd, prevMonthLabel] = monthBounds(
      prevMonthAnchor.getFullYear(),
      prevMonthAnchor.getMonth()
    )

    return {
      today,
      yesterday,
      thisWeekStart,
      thisWeekEnd,
      prevWeekStart,
      prevWeekEnd,
      thisMonthStart,
      thisMonthEnd,
      thisMonthLabel,
      prevMonthStart,
      prevMonthEnd,
      prevMonthLabel,
    }
  })
}

async function waitForLatestRangeCall(
  page: Page,
  expectedStartDay: string,
  expectedEndDay: string
): Promise<void> {
  await expect
    .poll(async () => {
      const calls = await getMockCalls(page, 'get_time_entries_in_range')
      const last = calls[calls.length - 1]
      return last ? `${String(last.args.start)}|${String(last.args.end)}` : ''
    })
    .toBe(`${expectedStartDay}T00:00:00|${expectedEndDay}T23:59:59`)
}

async function openTodo2DetailDialog(page: Page) {
  await navigateTo(page, 'Todos')
  const boardCard2 = page.locator('[data-todo-card-id="todo-2"]')
  await expect(boardCard2).toBeVisible()
  await boardCard2.getByText('Reporting-Export als CSV beschleunigen').click()

  const detailDialog = page.getByRole('dialog').filter({ hasText: 'GitLab-Kommentare' })
  await expect(detailDialog).toBeVisible()
  return detailDialog
}

test.describe('Reporting Period Paging', () => {
  test('switches Tag / Woche / Monat, steps backward & forward, and returns via Aktuell', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)
    const bounds = await getExpectedPeriodBounds(page)

    await navigateTo(page, 'Reporting')

    const unitGroup = page.getByRole('group', { name: 'Zeitabschnitt' })
    const dayBtn = unitGroup.getByRole('button', { name: 'Tag', exact: true })
    const weekBtn = unitGroup.getByRole('button', { name: 'Woche', exact: true })
    const monthBtn = unitGroup.getByRole('button', { name: 'Monat', exact: true })
    const prevBtn = page.getByRole('button', { name: 'Vorheriger Zeitabschnitt' })
    const nextBtn = page.getByRole('button', { name: 'Nächster Zeitabschnitt' })
    const aktuellBtn = page.getByRole('button', { name: 'Zum aktuellen Zeitabschnitt' })

    // Default: Woche mode active with KW label
    await expect(weekBtn).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('button', { name: /^KW \d+/ })).toBeVisible()
    await expect(aktuellBtn).toBeHidden()

    // 1. Switch to Tag -> 1-day range -> step backward (-1 day) -> Aktuell appears -> click Aktuell -> today
    await clearMockCalls(page)
    await dayBtn.click()
    await expect(dayBtn).toHaveAttribute('aria-pressed', 'true')
    await waitForLatestRangeCall(page, bounds.today, bounds.today)
    await expect(aktuellBtn).toBeHidden()

    await clearMockCalls(page)
    await prevBtn.click()
    await waitForLatestRangeCall(page, bounds.yesterday, bounds.yesterday)
    await expect(aktuellBtn).toBeVisible()

    await clearMockCalls(page)
    await aktuellBtn.click()
    await waitForLatestRangeCall(page, bounds.today, bounds.today)
    await expect(aktuellBtn).toBeHidden()

    // 2. Switch to Woche -> step backward & forward -> verify 7-day Monday-Sunday bounds
    await clearMockCalls(page)
    await weekBtn.click()
    await expect(weekBtn).toHaveAttribute('aria-pressed', 'true')
    await waitForLatestRangeCall(page, bounds.thisWeekStart, bounds.thisWeekEnd)

    await clearMockCalls(page)
    await prevBtn.click()
    await waitForLatestRangeCall(page, bounds.prevWeekStart, bounds.prevWeekEnd)
    await expect(aktuellBtn).toBeVisible()

    // Verify 7-day Monday (1) to Sunday (0) span
    const prevStartDayOfWeek = new Date(`${bounds.prevWeekStart}T12:00:00`).getDay()
    const prevEndDayOfWeek = new Date(`${bounds.prevWeekEnd}T12:00:00`).getDay()
    expect(prevStartDayOfWeek).toBe(1)
    expect(prevEndDayOfWeek).toBe(0)

    await clearMockCalls(page)
    await nextBtn.click()
    await waitForLatestRangeCall(page, bounds.thisWeekStart, bounds.thisWeekEnd)
    await expect(aktuellBtn).toBeHidden()

    // 3. Switch to Monat -> month label & full-month bounds -> step backward -> Aktuell restores current month
    await clearMockCalls(page)
    await monthBtn.click()
    await expect(monthBtn).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('button', { name: bounds.thisMonthLabel })).toBeVisible()
    await waitForLatestRangeCall(page, bounds.thisMonthStart, bounds.thisMonthEnd)
    await expect(aktuellBtn).toBeHidden()

    await clearMockCalls(page)
    await prevBtn.click()
    await expect(page.getByRole('button', { name: bounds.prevMonthLabel })).toBeVisible()
    await waitForLatestRangeCall(page, bounds.prevMonthStart, bounds.prevMonthEnd)
    await expect(aktuellBtn).toBeVisible()

    await clearMockCalls(page)
    await aktuellBtn.click()
    await expect(page.getByRole('button', { name: bounds.thisMonthLabel })).toBeVisible()
    await waitForLatestRangeCall(page, bounds.thisMonthStart, bounds.thisMonthEnd)
    await expect(aktuellBtn).toBeHidden()

    assertNoErrors()
  })
})

test.describe('Urgent Dialog Always On Top', () => {
  test('AwayDialog renders above open TodoDetailDialog (z-index 90 > 50) and leaves TodoDetailDialog usable', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install()
    await gotoApp(page)

    const detailDialog = await openTodo2DetailDialog(page)
    const detailZ = await detailDialog.evaluate((el) => Number(getComputedStyle(el).zIndex))
    expect(detailZ).toBe(50)

    // Trigger AwayDialog while TodoDetailDialog remains open
    await setMockIdleSeconds(page, 600)
    await page.clock.runFor(10_500)
    await setMockIdleSeconds(page, 0)
    await page.clock.runFor(10_500)

    const awayDialog = dialogByTitle(page, 'Abwesenheit erkannt')
    await expect(awayDialog).toBeVisible()
    await expect(awayDialog).toHaveAttribute('data-dialog-priority', 'urgent')

    const awayZ = await awayDialog.evaluate((el) => Number(getComputedStyle(el).zIndex))
    expect(awayZ).toBe(90)
    expect(awayZ).toBeGreaterThan(detailZ)

    await awayDialog.getByRole('button', { name: 'Weiter als Arbeitszeit' }).click()
    await expect(awayDialog).toBeHidden()

    // TodoDetailDialog stays open and interactive underneath
    await expect(detailDialog).toBeVisible()
    await detailDialog.getByRole('button', { name: 'Bearbeiten', exact: true }).click()
    await expect(detailDialog.getByRole('button', { name: 'Speichern', exact: true })).toBeVisible()
    await detailDialog.getByRole('button', { name: 'Abbrechen', exact: true }).click()
    await detailDialog.getByRole('button', { name: 'Schließen', exact: true }).last().click()
    await expect(detailDialog).toBeHidden()

    assertNoErrors()
  })

  test('AwayDialog renders above open ImageLightbox (z-index 90 > 70) and remains clickable', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install()
    await gotoApp(page)

    await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      const t2 = s?.todos.find((t) => t.id === 'todo-2')
      if (t2) {
        t2.description = 'Übersicht:\n\n![Architektur](/uploads/abc123/arch.png)'
      }
    })

    const detailDialog = await openTodo2DetailDialog(page)

    const previewImg = detailDialog.locator('img[data-image-src^="data:image/png;base64,"]').first()
    await expect(previewImg).toBeVisible()
    await previewImg.click()

    const lightbox = page
      .getByRole('dialog')
      .filter({ has: page.getByRole('button', { name: 'Vorschau schließen' }) })
    await expect(lightbox).toBeVisible()

    const lightboxZ = await lightbox.evaluate((el) => Number(getComputedStyle(el).zIndex))
    expect(lightboxZ).toBe(70)

    // Trigger AwayDialog while ImageLightbox is open
    await setMockIdleSeconds(page, 600)
    await page.clock.runFor(10_500)
    await setMockIdleSeconds(page, 0)
    await page.clock.runFor(10_500)

    const awayDialog = dialogByTitle(page, 'Abwesenheit erkannt')
    await expect(awayDialog).toBeVisible()
    await expect(awayDialog).toHaveAttribute('data-dialog-priority', 'urgent')

    const awayZ = await awayDialog.evaluate((el) => Number(getComputedStyle(el).zIndex))
    expect(awayZ).toBe(90)
    expect(awayZ).toBeGreaterThan(lightboxZ)

    const continueBtn = awayDialog.getByRole('button', { name: 'Weiter als Arbeitszeit' })
    await expect(continueBtn).toBeEnabled()
    await continueBtn.click()
    await expect(awayDialog).toBeHidden()

    assertNoErrors()
  })

  test('SuspendDialog renders above open TodoDetailDialog (z-index 90 > 50)', async ({ page }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install()
    await gotoApp(page)
    await page.clock.runFor(16_000)

    const detailDialog = await openTodo2DetailDialog(page)
    const detailZ = await detailDialog.evaluate((el) => Number(getComputedStyle(el).zIndex))
    expect(detailZ).toBe(50)

    // Simulate suspend gap while TodoDetailDialog is open
    await page.clock.fastForward(20 * 60 * 1000)
    await page.clock.runFor(1_500)

    const suspendDialog = dialogByTitle(page, 'Ruhezustand erkannt')
    await expect(suspendDialog).toBeVisible()
    await expect(suspendDialog).toHaveAttribute('data-dialog-priority', 'urgent')

    const suspendZ = await suspendDialog.evaluate((el) => Number(getComputedStyle(el).zIndex))
    expect(suspendZ).toBe(90)
    expect(suspendZ).toBeGreaterThan(detailZ)

    await suspendDialog.getByRole('button', { name: 'Ignorieren' }).click()
    await expect(suspendDialog).toBeHidden()
    await expect(detailDialog).toBeVisible()

    assertNoErrors()
  })
})
