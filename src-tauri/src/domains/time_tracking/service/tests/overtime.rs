use chrono::{Duration, Local};
use crate::domains::setting::repository as setting_repo;
use crate::domains::time_tracking::models::{DayAdjustment, Pause, TimeEntry};
use crate::domains::time_tracking::repository;
use crate::domains::time_tracking::service::{get_overtime_balance_on_conn, parse_datetime_str};

use super::{seed_project_activities_and_tags, setup_in_memory_db};

#[test]
fn get_overtime_balance_respects_targets_paid_pauses_and_day_adjustments() {
    let mut conn = setup_in_memory_db();
    seed_project_activities_and_tags(&mut conn);

    setting_repo::set_setting(&mut conn, "target_hours_1", "8").unwrap();

    let start = parse_datetime_str("2026-12-07T08:00:00").unwrap();
    let end = parse_datetime_str("2026-12-07T17:00:00").unwrap();
    repository::create_time_entry(
        &mut conn,
        TimeEntry {
            id: "ot-1".to_string(),
            activity_id: "a1".to_string(),
            start_time: start,
            end_time: Some(end),
            note: None,
            todo_id: None,
            meeting_id: None,
        },
    )
    .unwrap();

    repository::create_pause(
        &mut conn,
        Pause {
            id: "ot-p1".to_string(),
            time_entry_id: "ot-1".to_string(),
            start_time: start + Duration::hours(4),
            end_time: Some(start + Duration::hours(4) + Duration::minutes(30)),
            counts_as_work: false,
        },
    )
    .unwrap();
    repository::create_pause(
        &mut conn,
        Pause {
            id: "ot-p2".to_string(),
            time_entry_id: "ot-1".to_string(),
            start_time: start + Duration::hours(6),
            end_time: Some(start + Duration::hours(6) + Duration::minutes(15)),
            counts_as_work: true,
        },
    )
    .unwrap();

    let balance_base = get_overtime_balance_on_conn(&mut conn).unwrap();
    assert_eq!(balance_base, 1800);

    repository::upsert_day_adjustment(
        &mut conn,
        DayAdjustment {
            id: "adj-1".to_string(),
            date: "2026-12-07".to_string(),
            target_minutes: 240,
            note: Some("Halbtag".to_string()),
        },
    )
    .unwrap();
    assert_eq!(get_overtime_balance_on_conn(&mut conn).unwrap(), 16200);

    repository::upsert_day_adjustment(
        &mut conn,
        DayAdjustment {
            id: "adj-2".to_string(),
            date: "2026-12-07".to_string(),
            target_minutes: 0,
            note: Some("Urlaub".to_string()),
        },
    )
    .unwrap();
    let adjs = repository::get_day_adjustments_in_range(&mut conn, "2026-12-01", "2026-12-31")
        .unwrap();
    assert_eq!(adjs.len(), 1);
    assert_eq!(adjs[0].target_minutes, 0);
    assert_eq!(get_overtime_balance_on_conn(&mut conn).unwrap(), 30600);

    repository::delete_day_adjustment(&mut conn, "2026-12-07").unwrap();
    assert_eq!(get_overtime_balance_on_conn(&mut conn).unwrap(), 1800);
}

#[test]
fn get_overtime_balance_clamps_pause_extending_past_entry_end() {
    let mut conn = setup_in_memory_db();
    seed_project_activities_and_tags(&mut conn);

    let entry_start = parse_datetime_str("2026-12-10T09:00:00").unwrap();
    let entry_end = parse_datetime_str("2026-12-10T10:00:00").unwrap();
    let local_date = entry_start
        .and_utc()
        .with_timezone(&Local)
        .date_naive()
        .format("%Y-%m-%d")
        .to_string();

    repository::upsert_day_adjustment(
        &mut conn,
        DayAdjustment {
            id: "adj-clamp".to_string(),
            date: local_date,
            target_minutes: 60,
            note: None,
        },
    )
    .unwrap();

    repository::create_time_entry(
        &mut conn,
        TimeEntry {
            id: "te-clamp".to_string(),
            activity_id: "a1".to_string(),
            start_time: entry_start,
            end_time: Some(entry_end),
            note: None,
            todo_id: None,
            meeting_id: None,
        },
    )
    .unwrap();

    repository::create_pause(
        &mut conn,
        Pause {
            id: "p-overflow".to_string(),
            time_entry_id: "te-clamp".to_string(),
            start_time: parse_datetime_str("2026-12-10T09:30:00").unwrap(),
            end_time: Some(parse_datetime_str("2026-12-10T12:00:00").unwrap()),
            counts_as_work: false,
        },
    )
    .unwrap();

    let overtime = get_overtime_balance_on_conn(&mut conn).unwrap();
    assert_eq!(overtime, -1800);
}
