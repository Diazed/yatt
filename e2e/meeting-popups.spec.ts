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
} from './helpers/app'

// Monday, 2026-12-07 09:29:55 local time -> Daily Standup is Mo-Fr 09:30 (15 min, act-standup)
const MONDAY_BEFORE_STANDUP = new Date(2026, 11, 7, 9, 29, 55)

test.describe('MeetingTriggerPopup & MeetingOvertimePopup', () => {
  test('triggers MeetingTriggerPopup at scheduled time and "Abgesagt" dismisses without switching timer', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install({ time: MONDAY_BEFORE_STANDUP })
    await gotoApp(page)

    await page.clock.runFor(10_500)

    const popup = dialogByTitle(page, 'Meeting steht an')
    await expect(popup).toBeVisible()
    await expect(popup).toContainText('Daily Standup')
    await expect(popup).toContainText('09:30 Uhr')
    await expect(popup).toContainText('15 Min.')

    await popup.getByRole('button', { name: 'Abgesagt' }).click()
    await expect(popup).toBeHidden()

    const state = await getMockState(page)
    const active = state.entries.find((e) => e.end_time === null)
    expect(active?.activity_id).toBe('act-rust')

    // Does not re-open during the same minute
    await page.clock.runFor(10_500)
    await expect(popup).toBeHidden()
    assertNoErrors()
  })

  test('"Jetzt starten" switches to meeting activity, shows "Zurück" button, and "Zurück" resumes previous activity', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install({ time: MONDAY_BEFORE_STANDUP })
    await gotoApp(page)

    await page.clock.runFor(10_500)
    const popup = dialogByTitle(page, 'Meeting steht an')
    await expect(popup).toBeVisible()

    await popup.getByRole('button', { name: /Jetzt starten/ }).click()
    await expect(popup).toBeHidden()

    const duringState = await getMockState(page)
    const meetingEntry = duringState.entries.find((e) => e.end_time === null)
    expect(meetingEntry?.activity_id).toBe('act-standup')

    // ActiveTimerActions shows "Zurück zur vorherigen Tätigkeit"
    const returnBtn = page.getByRole('button', { name: 'Zurück zur vorherigen Tätigkeit' })
    await expect(returnBtn).toBeVisible()
    await returnBtn.click()

    await expect(returnBtn).toBeHidden()
    const afterState = await getMockState(page)
    const resumed = afterState.entries.find((e) => e.end_time === null)
    expect(resumed?.activity_id).toBe('act-rust')
    assertNoErrors()
  })

  test('shows "Schon dabei" after start_time and "Nachtragen" after end_time, and logs retroactively', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install({ time: MONDAY_BEFORE_STANDUP })
    await gotoApp(page)
    await setMockSetting(page, 'trigger_suspend_dialog', 'false')

    await page.clock.runFor(10_500) // 09:30:05
    const popup = dialogByTitle(page, 'Meeting steht an')
    await expect(popup).toBeVisible()
    await expect(popup.getByRole('button', { name: /Schon dabei/ })).toBeHidden()
    await expect(popup.getByText('Meeting nachträglich erfassen')).toBeHidden()

    // Advance 5 minutes -> 09:35:05 -> "Schon dabei" visible, "Nachtragen" still hidden
    await page.clock.fastForward(5 * 60 * 1000)
    await page.clock.runFor(10_500)
    await expect(popup.getByRole('button', { name: /Schon dabei/ })).toBeVisible()
    await expect(popup.getByText('Meeting nachträglich erfassen')).toBeHidden()

    // Advance 15 more minutes -> 09:50:05 -> past 09:45 end -> "Nachtragen" visible
    await page.clock.fastForward(15 * 60 * 1000)
    await page.clock.runFor(10_500)
    await expect(popup.getByText('Meeting nachträglich erfassen')).toBeVisible()

    await clearMockCalls(page)
    await popup.getByRole('button', { name: 'Nachtragen' }).click()
    await expect(popup).toBeHidden()

    const manualCalls = await getMockCalls(page, 'create_manual_time_entry')
    expect(manualCalls.length).toBe(1)
    expect(manualCalls[0].args.activityId).toBe('act-standup')
    assertNoErrors()
  })

  test('"Schon dabei" closes an open pause at the retroactive meeting cutoff instead of now', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install({ time: MONDAY_BEFORE_STANDUP })
    await gotoApp(page)
    await setMockSetting(page, 'trigger_suspend_dialog', 'false')

    // Active entry started 09:00 local (08:00 UTC) with an open pause started 09:15 local (08:15 UTC)
    await page.evaluate(() => {
      const s = window.__YATT_DEV_MOCK__?.getState()
      if (!s) return
      const active = s.entries.find((e) => e.end_time === null)
      if (!active) return
      active.start_time = '2026-12-07T08:00:00'
      active.pauses = [
        {
          id: 'pause-open-before-meeting',
          time_entry_id: active.id,
          start_time: '2026-12-07T08:15:00',
          end_time: null,
          counts_as_work: false,
        },
      ]
      window.dispatchEvent(new Event('timer-updated'))
    })

    // Trigger at 09:30:05, then advance 5 min to 09:35:05 so "Schon dabei" is offered
    await page.clock.runFor(10_500)
    const popup = dialogByTitle(page, 'Meeting steht an')
    await expect(popup).toBeVisible()

    await page.clock.fastForward(5 * 60 * 1000)
    await page.clock.runFor(10_500)
    const alreadyInBtn = popup.getByRole('button', { name: /Schon dabei/ })
    await expect(alreadyInBtn).toBeVisible()

    await clearMockCalls(page)
    await alreadyInBtn.click()
    await expect(popup).toBeHidden()

    // Pause must be closed via update_pause at meeting start (09:30 local = 08:30 UTC), never past entry end
    const stopPauseCalls = await getMockCalls(page, 'stop_pause')
    expect(stopPauseCalls.length).toBe(0)

    const updatePauseCalls = await getMockCalls(page, 'update_pause')
    expect(updatePauseCalls.length).toBe(1)
    expect(updatePauseCalls[0].args.id).toBe('pause-open-before-meeting')
    expect(updatePauseCalls[0].args.endTime).toBe('2026-12-07T08:30:00')

    const updateEntryCalls = await getMockCalls(page, 'update_time_entry')
    expect(updateEntryCalls.some((c) => c.args.endTime === '2026-12-07T08:30:00')).toBe(true)
    assertNoErrors()
  })

  test('opens MeetingOvertimePopup after estimated duration and supports "Läuft noch", "Jetzt vorbei", and custom end time', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install({ time: MONDAY_BEFORE_STANDUP })
    await gotoApp(page)
    await setMockSetting(page, 'trigger_suspend_dialog', 'false')

    // Trigger & start Daily Standup (15 min)
    await page.clock.runFor(10_500) // 09:30:05
    const triggerPopup = dialogByTitle(page, 'Meeting steht an')
    await expect(triggerPopup).toBeVisible()
    await triggerPopup.getByRole('button', { name: /Jetzt starten/ }).click()
    await expect(triggerPopup).toBeHidden()

    // Advance 16 minutes -> 09:46:05 -> Overtime popup triggers
    await page.clock.fastForward(16 * 60 * 1000)
    await page.clock.runFor(10_500)
    const overtimePopup = dialogByTitle(page, 'Meeting beendet?')
    await expect(overtimePopup).toBeVisible()
    await expect(overtimePopup).toContainText('Daily Standup')

    // 1. "Läuft noch" keeps meeting running
    await overtimePopup.getByRole('button', { name: 'Läuft noch' }).click()
    await expect(overtimePopup).toBeHidden()
    expect((await getMockState(page)).entries.find((e) => e.end_time === null)?.activity_id).toBe(
      'act-standup'
    )

    // Advance 1 more minute -> overtime popup triggers again for new minute
    await page.clock.fastForward(65 * 1000)
    await page.clock.runFor(10_500)
    await expect(overtimePopup).toBeVisible()

    // 2. Open custom end time form & submit
    await overtimePopup.getByRole('button', { name: 'War schon zu Ende...' }).click()
    await expect(overtimePopup.getByText('Wann war das Meeting zu Ende?')).toBeVisible()
    await overtimePopup.getByRole('button', { name: 'Meeting abschließen' }).click()
    await expect(overtimePopup).toBeHidden()

    // Previous activity (act-rust) is resumed!
    const afterState = await getMockState(page)
    expect(afterState.entries.find((e) => e.end_time === null)?.activity_id).toBe('act-rust')
    assertNoErrors()
  })

  test('suppresses MeetingOvertimePopup when disable_meeting_overtime_popup is true', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install({ time: MONDAY_BEFORE_STANDUP })
    await gotoApp(page)
    await setMockSetting(page, 'disable_meeting_overtime_popup', 'true')

    await page.clock.runFor(10_500)
    const triggerPopup = dialogByTitle(page, 'Meeting steht an')
    await expect(triggerPopup).toBeVisible()
    await triggerPopup.getByRole('button', { name: /Jetzt starten/ }).click()
    await expect(triggerPopup).toBeHidden()

    await page.clock.fastForward(20 * 60 * 1000)
    await expect(dialogByTitle(page, 'Meeting beendet?')).toBeHidden()
    assertNoErrors()
  })

  test('UpcomingMeetingIndicator shows countdown before meeting, and "Schon dabei" starts retroactively at start_time', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    // Monday 09:15:00 -> 15 min before Daily Standup (09:30)
    const beforeIndicator = new Date(2026, 11, 7, 9, 15, 0)
    await page.clock.install({ time: beforeIndicator })
    await gotoApp(page)
    await setMockSetting(page, 'trigger_suspend_dialog', 'false')

    // UpcomingMeetingIndicator is visible in header
    await expect(page.locator('header')).toContainText('Daily Standup')

    // Fast-forward to 09:30:05 -> trigger popup
    await page.clock.fastForward(15 * 60 * 1000)
    await page.clock.runFor(10_500)
    const popup = dialogByTitle(page, 'Meeting steht an')
    await expect(popup).toBeVisible()

    // Fast-forward 5 min to 09:35:05 -> click "Schon dabei"
    await page.clock.fastForward(5 * 60 * 1000)
    await page.clock.runFor(10_500)
    const alreadyInBtn = popup.getByRole('button', { name: /Schon dabei/ })
    await expect(alreadyInBtn).toBeVisible()

    await clearMockCalls(page)
    await alreadyInBtn.click()
    await expect(popup).toBeHidden()

    const state = await getMockState(page)
    const active = state.entries.find((e) => e.end_time === null)
    expect(active?.activity_id).toBe('act-standup')
    // 09:30 Europe/Berlin (CET = UTC+1) -> 08:30:00 UTC
    expect(active?.start_time).toContain('T08:30:00')
    assertNoErrors()
  })

  test('MeetingOvertimePopup "Jetzt vorbei" stops meeting immediately and resumes previous activity', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    await page.clock.install({ time: MONDAY_BEFORE_STANDUP })
    await gotoApp(page)
    await setMockSetting(page, 'trigger_suspend_dialog', 'false')

    await page.clock.runFor(10_500)
    const triggerPopup = dialogByTitle(page, 'Meeting steht an')
    await expect(triggerPopup).toBeVisible()
    await triggerPopup.getByRole('button', { name: /Jetzt starten/ }).click()
    await expect(triggerPopup).toBeHidden()

    await page.clock.fastForward(16 * 60 * 1000)
    await page.clock.runFor(10_500)
    const overtimePopup = dialogByTitle(page, 'Meeting beendet?')
    await expect(overtimePopup).toBeVisible()

    await overtimePopup.getByRole('button', { name: 'Jetzt vorbei' }).click()
    await expect(overtimePopup).toBeHidden()

    const afterState = await getMockState(page)
    expect(afterState.entries.find((e) => e.end_time === null)?.activity_id).toBe('act-rust')
    assertNoErrors()
  })

  test('does NOT trigger a Mon-Fri meeting on Saturday at the exact same start_time', async ({
    page,
  }) => {
    const assertNoErrors = attachErrorGuard(page)
    // Saturday, 2026-12-12 09:29:55 -> Daily Standup is only Mo-Fr (0,1,2,3,4)
    const saturdayBeforeStandup = new Date(2026, 11, 12, 9, 29, 55)
    await page.clock.install({ time: saturdayBeforeStandup })
    await gotoApp(page)

    await page.clock.runFor(10_500)
    await expect(dialogByTitle(page, 'Meeting steht an')).toBeHidden()
    assertNoErrors()
  })
})
