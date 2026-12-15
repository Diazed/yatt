import {
  expect,
  test,
  attachErrorGuard,
  clearMockCalls,
  dialogByTitle,
  getMockCalls,
  gotoApp,
} from './helpers/app'

test.describe('SplitEntryDialog Validation & Pauses', () => {
  test('shows internal overlap error and disables Save when segments overlap, and external overlap error when exceeding adjacent entry', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // entry-1: UI & Frontend (08:30 – 10:15), followed immediately by entry-2 (10:15 – 10:45)
    const uiEntryRow = page
      .locator('main')
      .locator('div')
      .filter({ hasText: 'UI & Frontend' })
      .filter({ has: page.getByRole('button', { name: 'Aktionen', exact: true }) })
      .last()
    await uiEntryRow.getByRole('button', { name: 'Aktionen', exact: true }).first().click()
    await page.getByRole('menuitem', { name: 'Spalten' }).click()

    const splitDialog = dialogByTitle(page, 'Eintrag spalten')
    await expect(splitDialog).toBeVisible()

    const saveBtn = splitDialog.getByRole('button', { name: 'Speichern' })
    await expect(saveBtn).toBeEnabled()

    // Segment cards have number inputs for duration in minutes (first input in each card's duration row)
    const minuteInputs = splitDialog.locator('input[type="number"]')

    // Under default 'desc' sort order, Segment 2 is rendered first (nth(0)) and Segment 1 second (nth(2)).
    // 1. Increase Segment 1 duration to 90m -> overlaps Segment 2!
    await minuteInputs.nth(2).fill('90')
    await expect(
      splitDialog.getByText('Die konfigurierten Abschnitte überschneiden sich!')
    ).toBeVisible()
    await expect(saveBtn).toBeDisabled()

    // Restore Segment 1 duration to 40m -> overlap gone
    await minuteInputs.nth(2).fill('40')
    await expect(
      splitDialog.getByText('Die konfigurierten Abschnitte überschneiden sich!')
    ).toBeHidden()
    await expect(saveBtn).toBeEnabled()

    // 2. Increase Segment 2 duration (nth(0) = minutes of segment 2 under 'desc') to 90m -> extends past 10:15 into entry-2 (external overlap)!
    await minuteInputs.nth(0).fill('90')
    await expect(
      splitDialog.getByText(
        'Die neuen Zeiten überschneiden sich mit einem angrenzenden Zeiteintrag in der Historie.'
      )
    ).toBeVisible()
    await expect(saveBtn).toBeDisabled()

    // Restore Segment 2 duration to 40m -> valid again
    await minuteInputs.nth(0).fill('40')
    await expect(saveBtn).toBeEnabled()
    assertNoErrors()
  })

  test('shows out-of-range warning (still saveable) and supports adding pauses inside a segment', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // Remove entry-2 so extending entry-1 past 10:15 triggers out-of-range warning without external overlap
    await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      if (!s) return
      s.entries = s.entries.filter((e) => e.id !== 'entry-2')
      window.dispatchEvent(new Event('timer-updated'))
    })

    const uiEntryRow = page
      .locator('main')
      .locator('div')
      .filter({ hasText: 'UI & Frontend' })
      .filter({ has: page.getByRole('button', { name: 'Aktionen', exact: true }) })
      .last()
    await uiEntryRow.getByRole('button', { name: 'Aktionen', exact: true }).first().click()
    await page.getByRole('menuitem', { name: 'Spalten' }).click()

    const splitDialog = dialogByTitle(page, 'Eintrag spalten')
    await expect(splitDialog).toBeVisible()

    // Extend Segment 2 duration (nth(0) = minutes of segment 2 under 'desc') past 10:15 (no adjacent entry until 10:50) -> warning only, still enabled!
    const minuteInputs = splitDialog.locator('input[type="number"]')
    await minuteInputs.nth(0).fill('60')
    await expect(
      splitDialog.getByText('Die neuen Zeiten liegen außerhalb des ursprünglichen Zeitrahmens.')
    ).toBeVisible()
    await expect(splitDialog.getByRole('button', { name: 'Speichern' })).toBeEnabled()

    // Expand pauses on Segment 1 (second card under 'desc') & add a pause
    const pausesToggle = splitDialog.getByRole('button', { name: /Pausen/i }).last()
    await pausesToggle.click()
    await splitDialog.getByRole('button', { name: 'Hinzufügen' }).last().click()

    await clearMockCalls(page)
    await splitDialog.getByRole('button', { name: 'Speichern' }).click()
    await expect(splitDialog).toBeHidden()

    const splitCalls = await getMockCalls(page, 'split_time_entry')
    expect(splitCalls.length).toBe(1)
    const segments = splitCalls[0].args.segments as Array<{ pauses: unknown[] }>
    expect(segments.length).toBe(2)
    expect(segments[0].pauses.length).toBeGreaterThanOrEqual(1)
    assertNoErrors()
  })

  test('splits an overnight entry crossing midnight without shifting post-midnight segments or pauses to the previous day', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install({ time: new Date(2026, 11, 10, 10, 0, 0) })
    await gotoApp(page)

    // Seed an overnight entry starting today: 2026-12-10 23:00 -> 2026-12-11 02:00 (Europe/Berlin, UTC+1)
    // = 2026-12-10T22:00:00Z -> 2026-12-11T01:00:00Z, with a post-midnight pause at 00:45 -> 01:00 local
    await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      if (!s) return
      s.entries = [
        {
          id: 'entry-overnight',
          activity_id: 'act-ui',
          start_time: '2026-12-10T22:00:00',
          end_time: '2026-12-11T01:00:00',
          note: 'Nachtschicht',
          todo_id: null,
          meeting_id: null,
          tag_ids: [],
          pauses: [
            {
              id: 'pause-overnight',
              time_entry_id: 'entry-overnight',
              start_time: '2026-12-10T23:45:00',
              end_time: '2026-12-11T00:00:00',
              counts_as_work: false,
            },
          ],
        },
      ]
      window.dispatchEvent(new Event('timer-updated'))
    })

    const overnightRow = page
      .locator('main')
      .locator('div')
      .filter({ hasText: 'UI & Frontend' })
      .filter({ has: page.getByRole('button', { name: 'Aktionen', exact: true }) })
      .last()
    await overnightRow.getByRole('button', { name: 'Aktionen', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Spalten' }).click()

    const splitDialog = dialogByTitle(page, 'Eintrag spalten')
    await expect(splitDialog).toBeVisible()

    await clearMockCalls(page)
    await splitDialog.getByRole('button', { name: 'Speichern' }).click()
    await expect(splitDialog).toBeHidden()

    const splitCalls = await getMockCalls(page, 'split_time_entry')
    expect(splitCalls.length).toBe(1)
    const segments = splitCalls[0].args.segments as Array<{
      start_time: string
      end_time: string
      pauses: Array<{ start_time: string; end_time: string | null }>
    }>
    expect(segments.length).toBe(2)
    expect(segments[0].start_time).toBe('2026-12-10T22:00:00')
    expect(segments[0].end_time).toBe('2026-12-10T23:30:00')
    expect(segments[1].start_time).toBe('2026-12-10T23:30:00')
    expect(segments[1].end_time).toBe('2026-12-11T01:00:00')
    expect(segments[1].pauses).toEqual([
      {
        start_time: '2026-12-10T23:45:00',
        end_time: '2026-12-11T00:00:00',
        counts_as_work: false,
      },
    ])
    assertNoErrors()
  })

  test('supports inserting, snapping, resizing, and removing segments in SplitEntryDialog', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    const uiEntryRow = page
      .locator('main')
      .locator('div')
      .filter({ hasText: 'UI & Frontend' })
      .filter({ has: page.getByRole('button', { name: 'Aktionen', exact: true }) })
      .last()
    await uiEntryRow.getByRole('button', { name: 'Aktionen', exact: true }).first().click()
    await page.getByRole('menuitem', { name: 'Spalten' }).click()

    const splitDialog = dialogByTitle(page, 'Eintrag spalten')
    await expect(splitDialog).toBeVisible()

    // Starts with 2 segments -> insert a 3rd segment after segment 1
    const insertBtns = splitDialog.getByRole('button', { name: 'Abschnitt danach einfügen' })
    const removeBtns = splitDialog.getByRole('button', { name: 'Abschnitt löschen' })
    await expect(insertBtns).toHaveCount(2)

    await insertBtns.nth(1).click()
    await expect(insertBtns).toHaveCount(3)

    // Remove the middle segment again -> back to 2 segments
    await removeBtns.nth(1).click()
    await expect(insertBtns).toHaveCount(2)

    // Shrink segment 1 (second card under 'desc') duration so there is a gap, then snap segment 2 start to segment 1 end & segment 2 end to original end
    const minuteInputs = splitDialog.locator('input[type="number"]')
    await minuteInputs.nth(2).fill('10')

    // Click snap buttons (ChevronLeft / ChevronRight) inside segment cards
    const snapButtons = splitDialog.locator('button.btn-icon.p-2')
    await expect(snapButtons).toHaveCount(4)
    await snapButtons.nth(2).click() // snapStart(0) -> original start
    await snapButtons.nth(0).click() // snapStart(1) -> seg[0].end
    await snapButtons.nth(1).click() // snapEnd(1) -> original end

    await expect(splitDialog.getByRole('button', { name: 'Speichern' })).toBeEnabled()
    await clearMockCalls(page)
    await splitDialog.getByRole('button', { name: 'Speichern' }).click()
    await expect(splitDialog).toBeHidden()

    const splitCalls = await getMockCalls(page, 'split_time_entry')
    expect(splitCalls.length).toBe(1)
    const segments = splitCalls[0].args.segments as Array<{ start_time: string; end_time: string }>
    expect(segments.length).toBe(2)
    expect(segments[0].end_time).toBe(segments[1].start_time)
    assertNoErrors()
  })

  test('allows moving a split segment into a free gap across another entry without false overlap error', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install({ time: new Date(2026, 11, 10, 14, 0, 0) })
    await gotoApp(page)

    // Seed: A (08:00-09:00 local = 07:00-08:00Z), free gap 09:00-10:00, B (10:00-11:00 local = 09:00-10:00Z), C (11:00-12:00 local = 10:00-11:00Z)
    await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      if (!s) return
      s.entries = [
        {
          id: 'gap-a',
          activity_id: 'act-ui',
          start_time: '2026-12-10T07:00:00',
          end_time: '2026-12-10T08:00:00',
          note: null,
          todo_id: null,
          meeting_id: null,
          tag_ids: [],
          pauses: [],
        },
        {
          id: 'gap-b',
          activity_id: 'act-ui',
          start_time: '2026-12-10T09:00:00',
          end_time: '2026-12-10T10:00:00',
          note: null,
          todo_id: null,
          meeting_id: null,
          tag_ids: [],
          pauses: [],
        },
        {
          id: 'gap-c',
          activity_id: 'act-api',
          start_time: '2026-12-10T10:00:00',
          end_time: '2026-12-10T11:00:00',
          note: null,
          todo_id: null,
          meeting_id: null,
          tag_ids: [],
          pauses: [],
        },
      ]
      window.dispatchEvent(new Event('timer-updated'))
    })

    await page.locator('main').getByRole('button', { name: 'Aktionen', exact: true }).first().click()
    await page.getByRole('menuitem', { name: 'Spalten' }).click()

    const splitDialog = dialogByTitle(page, 'Eintrag spalten')
    await expect(splitDialog).toBeVisible()

    const spinbuttons = splitDialog.locator('[role="spinbutton"]')
    const overlapMsg = splitDialog.getByText(
      'Die neuen Zeiten überschneiden sich mit einem angrenzenden Zeiteintrag in der Historie.'
    )
    const saveBtn = splitDialog.getByRole('button', { name: 'Speichern' })

    // Move earlier segment (second card under 'desc': spinbuttons 6..11) into the free gap 09:00 - 10:00 (between A and B)
    await spinbuttons.nth(6).click()
    await page.keyboard.type('09')
    await spinbuttons.nth(7).click()
    await page.keyboard.type('00')
    await spinbuttons.nth(9).click()
    await page.keyboard.type('10')
    await spinbuttons.nth(10).click()
    await page.keyboard.type('00')
    await expect(overlapMsg).toBeHidden()
    await expect(saveBtn).toBeEnabled()

    // Shifting into A (08:55 - 10:00) triggers external overlap error
    await spinbuttons.nth(6).click()
    await page.keyboard.type('08')
    await spinbuttons.nth(7).click()
    await page.keyboard.type('55')
    await expect(overlapMsg).toBeVisible()
    await expect(saveBtn).toBeDisabled()

    // Shifting into B (09:00 - 10:05) also triggers external overlap error
    await spinbuttons.nth(6).click()
    await page.keyboard.type('09')
    await spinbuttons.nth(7).click()
    await page.keyboard.type('00')
    await spinbuttons.nth(10).click()
    await page.keyboard.type('05')
    await expect(overlapMsg).toBeVisible()
    await expect(saveBtn).toBeDisabled()

    assertNoErrors()
  })
})

test.describe('MergeEntriesDialog Gap Modes', () => {
  test('Global mode: books gap onto another activity via ActivityAutocomplete and passes exact gapActions', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // Inject a 2nd contiguous act-standup entry
    await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      const e2 = s?.entries.find((e) => e.id === 'entry-2')
      if (!s || !e2) return
      const idx = s.entries.indexOf(e2)
      const start = new Date(`${e2.end_time}Z`)
      start.setMinutes(start.getMinutes() + 10)
      const end = new Date(start.getTime() + 15 * 60 * 1000)
      s.entries.splice(idx, 0, {
        id: 'entry-2b',
        activity_id: 'act-standup',
        start_time: start.toISOString().slice(0, 19),
        end_time: end.toISOString().slice(0, 19),
        note: null,
        todo_id: null,
        tag_ids: [],
        pauses: [],
      })
      window.dispatchEvent(new Event('timer-updated'))
    })

    const standupRow = page
      .locator('main')
      .locator('div')
      .filter({ hasText: 'Team-Abstimmung' })
      .filter({ has: page.getByRole('button', { name: 'Aktionen', exact: true }) })
      .last()
    await standupRow.getByRole('button', { name: 'Aktionen', exact: true }).first().click()
    await page.getByRole('menuitem', { name: /2 Einträge zusammenführen/ }).click()

    const mergeDialog = dialogByTitle(page, 'Einträge zusammenführen')
    await expect(mergeDialog).toBeVisible()

    // Select "Auf andere Tätigkeit buchen"
    await mergeDialog.getByText('Auf andere Tätigkeit buchen').click()
    const activityInput = mergeDialog.getByRole('textbox').first()
    await activityInput.click()
    await activityInput.fill('Code Review')
    await mergeDialog.getByRole('button', { name: /Code Review/ }).click()

    await clearMockCalls(page)
    await mergeDialog.getByRole('button', { name: 'Zusammenführen' }).click()
    await expect(mergeDialog).toBeHidden()

    const calls = await getMockCalls(page, 'process_contiguous_entries')
    expect(calls.length).toBe(1)
    expect(calls[0].args.gapActions).toEqual([
      { gap_index: 0, action: 'activity', activity_id: 'act-review' },
    ])
    assertNoErrors()
  })

  test('Per-gap mode ("Pro Lücke"): configures distinct actions per gap across 3 contiguous entries', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // Inject 2 more contiguous act-standup entries -> 3 entries, 2 gaps
    await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      const e2 = s?.entries.find((e) => e.id === 'entry-2')
      if (!s || !e2) return
      const idx = s.entries.indexOf(e2)
      const s1 = new Date(`${e2.end_time}Z`)
      s1.setMinutes(s1.getMinutes() + 5)
      const e1 = new Date(s1.getTime() + 10 * 60 * 1000)
      const s2 = new Date(e1.getTime() + 5 * 60 * 1000)
      const e2End = new Date(s2.getTime() + 10 * 60 * 1000)
      s.entries.splice(
        idx,
        0,
        {
          id: 'entry-2c',
          activity_id: 'act-standup',
          start_time: s2.toISOString().slice(0, 19),
          end_time: e2End.toISOString().slice(0, 19),
          note: null,
          todo_id: null,
          tag_ids: [],
          pauses: [],
        },
        {
          id: 'entry-2b',
          activity_id: 'act-standup',
          start_time: s1.toISOString().slice(0, 19),
          end_time: e1.toISOString().slice(0, 19),
          note: null,
          todo_id: null,
          tag_ids: [],
          pauses: [],
        }
      )
      window.dispatchEvent(new Event('timer-updated'))
    })

    const standupRow = page
      .locator('main')
      .locator('div')
      .filter({ hasText: 'Team-Abstimmung' })
      .filter({ has: page.getByRole('button', { name: 'Aktionen', exact: true }) })
      .last()
    await standupRow.getByRole('button', { name: 'Aktionen', exact: true }).first().click()
    await page.getByRole('menuitem', { name: /3 Einträge zusammenführen/ }).click()

    const mergeDialog = dialogByTitle(page, 'Einträge zusammenführen')
    await expect(mergeDialog).toBeVisible()
    await mergeDialog.getByRole('button', { name: 'Pro Lücke' }).click()

    // In UI, gaps are rendered in reverse chronological order: index 0 in DOM is gap_index 1, index 1 in DOM is gap_index 0
    await mergeDialog.getByText('Als Pause werten').nth(0).click()
    await mergeDialog.getByText('Lücke bestehen lassen').nth(1).click()

    await clearMockCalls(page)
    await mergeDialog.getByRole('button', { name: 'Zusammenführen' }).click()
    await expect(mergeDialog).toBeHidden()

    const calls = await getMockCalls(page, 'process_contiguous_entries')
    expect(calls.length).toBe(1)
    expect(calls[0].args.gapActions).toEqual([
      { gap_index: 0, action: 'keep', activity_id: null },
      { gap_index: 1, action: 'pause', activity_id: null },
    ])
    assertNoErrors()
  })

  test('respects timeline_sort_order "asc" in SplitEntryDialog and MergeEntriesDialog', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await gotoApp(page)

    // Switch timeline_sort_order to 'asc' via Settings UI so useSettings() updates reactively
    await page.getByRole('link', { name: 'Einstellungen' }).click()
    await page.getByRole('button', { name: 'Verhalten' }).click()
    await page.locator('button[role="combobox"]', { hasText: 'Neueste zuerst' }).click()
    await page.getByRole('option', { name: /Älteste zuerst/i }).click()
    await page.getByRole('link', { name: 'Dashboard' }).click()

    // 1. SplitEntryDialog renders Segment 1 first under 'asc'
    const uiEntryRow = page
      .locator('main')
      .locator('div')
      .filter({ hasText: 'UI & Frontend' })
      .filter({ has: page.getByRole('button', { name: 'Aktionen', exact: true }) })
      .first()
    await uiEntryRow.getByRole('button', { name: 'Aktionen', exact: true }).first().click()
    await page.getByRole('menuitem', { name: 'Spalten' }).click()

    const splitDialog = dialogByTitle(page, 'Eintrag spalten')
    await expect(splitDialog).toBeVisible()
    const spinbuttons = splitDialog.locator('[role="spinbutton"]')
    const firstHour = Number(await spinbuttons.nth(0).innerText())
    const secondHour = Number(await spinbuttons.nth(6).innerText())
    expect(firstHour <= secondHour).toBe(true)
    await splitDialog.getByRole('button', { name: 'Abbrechen' }).click()
    await expect(splitDialog).toBeHidden()

    // 2. MergeEntriesDialog renders gaps in ascending order under 'asc'
    await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      if (!s) return
      const today = new Date().toISOString().slice(0, 10)
      s.entries = [
        {
          id: 'm-1',
          activity_id: 'act-standup',
          start_time: `${today}T08:00:00`,
          end_time: `${today}T08:30:00`,
          note: null,
          todo_id: null,
          meeting_id: null,
          tag_ids: [],
          pauses: [],
        },
        {
          id: 'm-2',
          activity_id: 'act-standup',
          start_time: `${today}T08:40:00`,
          end_time: `${today}T09:10:00`,
          note: null,
          todo_id: null,
          meeting_id: null,
          tag_ids: [],
          pauses: [],
        },
        {
          id: 'm-3',
          activity_id: 'act-standup',
          start_time: `${today}T09:25:00`,
          end_time: `${today}T10:00:00`,
          note: null,
          todo_id: null,
          meeting_id: null,
          tag_ids: [],
          pauses: [],
        },
      ]
      window.dispatchEvent(new Event('timer-updated'))
    })

    await page.locator('main').getByRole('button', { name: 'Aktionen', exact: true }).first().click()
    await page.getByRole('menuitem', { name: /3 Einträge zusammenführen/ }).click()

    const mergeDialog = dialogByTitle(page, 'Einträge zusammenführen')
    await expect(mergeDialog).toBeVisible()
    await mergeDialog.getByRole('button', { name: 'Pro Lücke' }).click()

    // Under 'asc', DOM index 0 is gap_index 0, DOM index 1 is gap_index 1
    await mergeDialog.getByText('Als Pause werten').nth(0).click()
    await mergeDialog.getByText('Lücke bestehen lassen').nth(1).click()

    await clearMockCalls(page)
    await mergeDialog.getByRole('button', { name: 'Zusammenführen' }).click()
    await expect(mergeDialog).toBeHidden()

    const calls = await getMockCalls(page, 'process_contiguous_entries')
    expect(calls.length).toBe(1)
    expect(calls[0].args.gapActions).toEqual([
      { gap_index: 0, action: 'pause', activity_id: null },
      { gap_index: 1, action: 'keep', activity_id: null },
    ])
    assertNoErrors()
  })
})
