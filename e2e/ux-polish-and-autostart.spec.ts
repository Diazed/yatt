import type { Page } from '@playwright/test'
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
} from './helpers/app'

interface PreMountSeedOptions {
  settings?: Record<string, string>
  stopActiveTimer?: boolean
  firstActivityId?: string
}

async function seedBeforeMount(page: Page, opts: PreMountSeedOptions): Promise<void> {
  await page.addInitScript((options: PreMountSeedOptions) => {
    let bridgeRef: Window['__YATT_DEV_MOCK__'] | undefined
    Object.defineProperty(window, '__YATT_DEV_MOCK__', {
      configurable: true,
      get() {
        return bridgeRef
      },
      set(bridge) {
        bridgeRef = bridge
        if (!bridge) return
        if (options.stopActiveTimer) {
          bridge.stopActiveTimer()
        }
        if (options.settings) {
          for (const [key, value] of Object.entries(options.settings)) {
            bridge.setSetting(key, value)
          }
        }
        if (options.firstActivityId) {
          const state = bridge.getState()
          const idx = state.activities.findIndex((a) => a.id === options.firstActivityId)
          if (idx > 0) {
            const [picked] = state.activities.splice(idx, 1)
            state.activities.unshift(picked)
          }
        }
      },
    })
  }, opts)
}

test.describe('UX Polish & Auto-Start Tracking', () => {
  test('DailyProgressBar renders .progress-filled-active for active entry without .progress-active-spill', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    const activeBar = page.locator('.progress-filled-active')
    await expect(activeBar.first()).toBeVisible()
    await expect(page.locator('.progress-active-spill')).toHaveCount(0)

    assertNoErrors()
  })

  test('Timeline day header for non-today entries stays single-line with white-space: nowrap', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    const olderDateSpan = page
      .locator('main .card span')
      .filter({ hasText: /\d{2}\.\d{2}\.\d{4}/ })
      .first()
    await expect(olderDateSpan).toBeVisible()

    const metrics = await olderDateSpan.evaluate((el) => {
      const spanStyle = window.getComputedStyle(el)
      const parent = el.parentElement
      const parentStyle = parent ? window.getComputedStyle(parent) : null
      return {
        spanHeight: el.getBoundingClientRect().height,
        spanWhiteSpace: spanStyle.whiteSpace,
        parentHeight: parent ? parent.getBoundingClientRect().height : 0,
        parentWhiteSpace: parentStyle?.whiteSpace ?? '',
      }
    })

    expect(metrics.spanHeight).toBeLessThanOrEqual(28)
    expect(metrics.spanWhiteSpace).toBe('nowrap')
    expect(metrics.parentHeight).toBeLessThanOrEqual(28)
    expect(metrics.parentWhiteSpace).toBe('nowrap')

    assertNoErrors()
  })

  test('Timeline vertical rail renders gap indicators only on gapped boundaries in desc and asc order', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await seedBeforeMount(page, {
      settings: {
        break_reminders_enabled: 'false',
        break_low_ratio_warnings_enabled: 'false',
      },
    })
    await gotoApp(page)

    // Seed today with 3 entries:
    // 08:00-09:00 (UI & Frontend) + 09:00-10:00 (Team-Abstimmung) -> contiguous (0 min gap)
    // 09:00-10:00 (Team-Abstimmung) + 10:20-11:00 (Code Review) -> 20 min gap (>= 15 min)
    await page.evaluate(() => {
      const state = window.__YATT_DEV_MOCK__?.getState()
      if (!state) return
      const localIso = (hour: number, minute: number) => {
        const d = new Date()
        d.setHours(hour, minute, 0, 0)
        return d.toISOString().slice(0, 19)
      }
      const todayKey = new Date().toISOString().slice(0, 10)
      state.entries = state.entries.filter((e) => {
        const localDate = new Date(`${e.start_time}Z`)
        const key = `${localDate.getFullYear()}-${String(localDate.getMonth() + 1).padStart(2, '0')}-${String(localDate.getDate()).padStart(2, '0')}`
        const now = new Date()
        const nowKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
        return key !== nowKey && e.start_time.slice(0, 10) !== todayKey
      })
      state.entries.unshift(
        {
          id: 'e-gap-3',
          activity_id: 'act-review',
          start_time: localIso(10, 20),
          end_time: localIso(11, 0),
          note: null,
          todo_id: null,
          tag_ids: [],
          pauses: [],
        },
        {
          id: 'e-gap-2',
          activity_id: 'act-standup',
          start_time: localIso(9, 0),
          end_time: localIso(10, 0),
          note: null,
          todo_id: null,
          tag_ids: [],
          pauses: [],
        },
        {
          id: 'e-gap-1',
          activity_id: 'act-ui',
          start_time: localIso(8, 0),
          end_time: localIso(9, 0),
          note: null,
          todo_id: null,
          tag_ids: [],
          pauses: [],
        }
      )
      window.dispatchEvent(new Event('timeline-updated'))
    })

    const todayCard = page.locator('main .card').filter({ hasText: 'Heute' }).first()
    const rows = todayCard.locator('.group').filter({
      has: page.getByRole('button', { name: 'Aktionen', exact: true }),
    })

    // 1. Default 'desc' order: [Code Review (10:20-11:00), Team-Abstimmung (09:00-10:00), UI & Frontend (08:00-09:00)]
    await expect(rows).toHaveCount(3)
    await expect(rows.nth(0)).toContainText('Code Review')
    await expect(rows.nth(1)).toContainText('Team-Abstimmung')
    await expect(rows.nth(2)).toContainText('UI & Frontend')

    // Gap only between row 0 (below) and row 1 (above); row 1<->2 is contiguous
    await expect(rows.nth(0).locator('[data-timeline-gap="below"]')).toHaveCount(1)
    await expect(rows.nth(0).locator('[data-timeline-gap="above"]')).toHaveCount(0)
    await expect(rows.nth(1).locator('[data-timeline-gap="above"]')).toHaveCount(1)
    await expect(rows.nth(1).locator('[data-timeline-gap="below"]')).toHaveCount(0)
    await expect(rows.nth(2).locator('[data-timeline-gap]')).toHaveCount(0)

    // 2. Switch to 'asc' sort order via Settings -> Verhalten -> Save -> Dashboard
    await navigateTo(page, 'Einstellungen')
    await page.getByRole('combobox').nth(1).click()
    await page.getByRole('option', { name: 'Älteste zuerst' }).click()
    await expect(page.getByRole('status')).toContainText('Gespeichert')
    await navigateTo(page, 'Dashboard')

    // 'asc' order: [UI & Frontend (08:00-09:00), Team-Abstimmung (09:00-10:00), Code Review (10:20-11:00)]
    await expect(rows).toHaveCount(3)
    await expect(rows.nth(0)).toContainText('UI & Frontend')
    await expect(rows.nth(1)).toContainText('Team-Abstimmung')
    await expect(rows.nth(2)).toContainText('Code Review')

    // Row 0<->1 is contiguous; gap only between row 1 (below) and row 2 (above)
    await expect(rows.nth(0).locator('[data-timeline-gap]')).toHaveCount(0)
    await expect(rows.nth(1).locator('[data-timeline-gap="above"]')).toHaveCount(0)
    await expect(rows.nth(1).locator('[data-timeline-gap="below"]')).toHaveCount(1)
    await expect(rows.nth(2).locator('[data-timeline-gap="above"]')).toHaveCount(1)
    await expect(rows.nth(2).locator('[data-timeline-gap="below"]')).toHaveCount(0)

    assertNoErrors()
  })

  test('Auto-start tracking starts most recent activity on mount when enabled and no timer is active', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await seedBeforeMount(page, {
      settings: { auto_start_tracking_on_launch: 'true' },
      stopActiveTimer: true,
      firstActivityId: 'act-review',
    })

    await gotoApp(page)

    await expect
      .poll(async () => (await getMockCalls(page, 'start_time_entry')).length)
      .toBe(1)

    const startCalls = await getMockCalls(page, 'start_time_entry')
    expect(startCalls[0].args.activityId).toBe('act-review')
    await expect(activeTimerBar(page)).toContainText('Code Review')

    assertNoErrors()
  })

  test('Auto-start tracking uses configured auto_start_tracking_activity_id when no timer is active', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await seedBeforeMount(page, {
      settings: {
        auto_start_tracking_on_launch: 'true',
        auto_start_tracking_activity_id: 'act-ui',
      },
      stopActiveTimer: true,
      firstActivityId: 'act-review',
    })

    await gotoApp(page)

    await expect
      .poll(async () => (await getMockCalls(page, 'start_time_entry')).length)
      .toBe(1)

    const startCalls = await getMockCalls(page, 'start_time_entry')
    expect(startCalls[0].args.activityId).toBe('act-ui')
    await expect(activeTimerBar(page)).toContainText('UI & Frontend')

    assertNoErrors()
  })

  test('Auto-start tracking does NOT call start_time_entry when a timer is already active', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await seedBeforeMount(page, {
      settings: {
        auto_start_tracking_on_launch: 'true',
        auto_start_tracking_activity_id: 'act-ui',
      },
      stopActiveTimer: false,
    })

    await gotoApp(page)
    await page.waitForFunction(() => Boolean(document.documentElement.dataset.theme))

    expect(await getMockCalls(page, 'start_time_entry')).toHaveLength(0)
    await expect(activeTimerBar(page)).toContainText('Rust Backend')

    assertNoErrors()
  })

  test('Selecting auto_start_tracking_on_launch in Settings -> Verhalten persists setting', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await seedBeforeMount(page, {
      settings: {
        break_reminders_enabled: 'false',
        break_low_ratio_warnings_enabled: 'false',
      },
    })
    await gotoApp(page)

    await navigateTo(page, 'Einstellungen')
    const autoStartRow = page
      .locator('div')
      .filter({ hasText: 'Beim App-Start automatisch Zeiterfassung starten' })
      .filter({ has: page.getByRole('combobox') })
      .last()
    const autoStartSelect = autoStartRow.getByRole('combobox')
    await expect(autoStartSelect).toBeVisible()
    await expect(autoStartSelect).toContainText('—')

    await clearMockCalls(page)
    await autoStartSelect.click()
    await page.getByRole('option', { name: 'Letzte Tätigkeit' }).click()
    await expect(autoStartSelect).toContainText('Letzte Tätigkeit')

    await expect(page.getByRole('status')).toContainText('Gespeichert')

    const setSettingCalls = await getMockCalls(page, 'set_setting')
    expect(
      setSettingCalls.some(
        (c) => c.args.key === 'auto_start_tracking_on_launch' && c.args.value === 'true'
      )
    ).toBe(true)

    const state = await getMockState(page)
    expect(
      state.settings.find((s) => s.key === 'auto_start_tracking_on_launch')?.value
    ).toBe('true')

    await navigateTo(page, 'Dashboard')
    await navigateTo(page, 'Einstellungen')
    await expect(
      page
        .locator('div')
        .filter({ hasText: 'Beim App-Start automatisch Zeiterfassung starten' })
        .filter({ has: page.getByRole('combobox') })
        .last()
        .getByRole('combobox')
    ).toContainText('Letzte Tätigkeit')

    assertNoErrors()
  })

  test('TimeRangeDragBar keeps comfortable block width (>= 20%) for 5h gap and shows compressed gap badge only during pointer drag', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // Seed today with prevEntry ending at 08:00 and edited entry starting 5h later (13:00-14:00)
    await page.evaluate(() => {
      const state = window.__YATT_DEV_MOCK__?.getState()
      if (!state) return
      const localIso = (hour: number, minute: number) => {
        const d = new Date()
        d.setHours(hour, minute, 0, 0)
        return d.toISOString().slice(0, 19)
      }
      const now = new Date()
      const nowKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
      state.entries = state.entries.filter((e) => {
        const d = new Date(`${e.start_time}Z`)
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
        return key !== nowKey
      })
      state.entries.unshift(
        {
          id: 'e-target-5h',
          activity_id: 'act-review',
          start_time: localIso(13, 0),
          end_time: localIso(14, 0),
          note: 'Target block after 5h gap',
          todo_id: null,
          tag_ids: [],
          pauses: [],
        },
        {
          id: 'e-prev-5h',
          activity_id: 'act-ui',
          start_time: localIso(7, 0),
          end_time: localIso(8, 0),
          note: 'Previous block',
          todo_id: null,
          tag_ids: [],
          pauses: [],
        }
      )
      window.dispatchEvent(new Event('timeline-updated'))
    })

    const targetRow = page
      .locator('main')
      .locator('div')
      .filter({ hasText: 'Code Review' })
      .filter({ has: page.getByRole('button', { name: 'Aktionen', exact: true }) })
      .last()
    await expect(targetRow).toBeVisible()

    await targetRow.getByRole('button', { name: 'Aktionen', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Bearbeiten' }).click()

    const dialog = dialogByTitle(page, 'Zeiteintrag bearbeiten')
    await expect(dialog).toBeVisible()

    const startHandle = dialog.locator('[data-drag-handle="start"]')
    await expect(startHandle).toBeVisible()

    const blockEl = startHandle.locator('..')
    const trackEl = blockEl.locator('..')
    const blockBox = await blockEl.boundingBox()
    const trackBox = await trackEl.boundingBox()
    expect(blockBox).not.toBeNull()
    expect(trackBox).not.toBeNull()
    expect(blockBox!.width / trackBox!.width).toBeGreaterThanOrEqual(0.2)

    // Idle: compressed prev gap badge must NOT be rendered
    const compressedPrev = dialog.locator('[data-testid="drag-compressed-prev"]')
    await expect(compressedPrev).toHaveCount(0)

    // Pointer-drag (pointerdown) on start handle -> compressed prev gap badge appears
    const handleBox = await startHandle.boundingBox()
    expect(handleBox).not.toBeNull()
    await page.mouse.move(handleBox!.x + handleBox!.width / 2, handleBox!.y + handleBox!.height / 2)
    await page.mouse.down()

    await expect(compressedPrev).toBeVisible()
    await expect(compressedPrev).toContainText('5h')

    await page.mouse.up()
    await expect(compressedPrev).toHaveCount(0)

    assertNoErrors()
  })
})
