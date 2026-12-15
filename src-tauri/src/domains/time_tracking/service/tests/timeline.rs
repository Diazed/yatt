use chrono::NaiveDate;
use crate::domains::time_tracking::models::TimeEntry;
use crate::domains::time_tracking::repository;
use crate::domains::time_tracking::service::{local_day_utc_bounds_in_tz, parse_datetime_str};

use super::{seed_project_activities_and_tags, setup_in_memory_db};

#[test]
fn get_time_entries_in_range_filters_by_start_boundaries() {
    let mut conn = setup_in_memory_db();
    seed_project_activities_and_tags(&mut conn);

    let entries = [
        ("e-day1", "2026-12-09T09:00:00", "2026-12-09T10:00:00"),
        ("e-day2", "2026-12-10T00:00:00", "2026-12-10T09:00:00"),
        ("e-day3", "2026-12-11T00:00:00", "2026-12-11T09:00:00"),
    ];
    for (id, start, end) in entries {
        repository::create_time_entry(
            &mut conn,
            TimeEntry {
                id: id.to_string(),
                activity_id: "a1".to_string(),
                start_time: parse_datetime_str(start).unwrap(),
                end_time: Some(parse_datetime_str(end).unwrap()),
                note: None,
                todo_id: None,
                meeting_id: None,
            },
        )
        .unwrap();
    }

    let range_day2 = repository::get_time_entries_in_range(
        &mut conn,
        parse_datetime_str("2026-12-10T00:00:00").unwrap(),
        parse_datetime_str("2026-12-11T00:00:00").unwrap(),
    )
    .unwrap();
    let ids_day2: Vec<&str> = range_day2.iter().map(|e| e.id.as_str()).collect();
    assert_eq!(ids_day2, vec!["e-day2"]);

    let range_days_1_2 = repository::get_time_entries_in_range(
        &mut conn,
        parse_datetime_str("2026-12-09T00:00:00").unwrap(),
        parse_datetime_str("2026-12-11T00:00:00").unwrap(),
    )
    .unwrap();
    let ids_days_1_2: Vec<&str> = range_days_1_2.iter().map(|e| e.id.as_str()).collect();
    assert_eq!(ids_days_1_2, vec!["e-day1", "e-day2"]);
}

#[test]
fn local_day_utc_bounds_in_tz_handles_positive_and_negative_offsets_for_today_query() {
    let mut conn = setup_in_memory_db();
    seed_project_activities_and_tags(&mut conn);

    let cest = chrono::FixedOffset::east_opt(2 * 3600).unwrap();
    let date = NaiveDate::from_ymd_opt(2026, 7, 1).unwrap();
    let (start_utc, end_utc) = local_day_utc_bounds_in_tz(&cest, date);
    assert_eq!(
        start_utc,
        parse_datetime_str("2026-06-30T22:00:00").unwrap()
    );
    assert_eq!(end_utc, parse_datetime_str("2026-07-01T22:00:00").unwrap());

    for (id, start, end) in [
        ("early-today-local", "2026-06-30T22:30:00", "2026-06-30T23:30:00"),
        ("midday-today-local", "2026-07-01T10:00:00", "2026-07-01T11:00:00"),
        ("early-tomorrow-local", "2026-07-01T22:30:00", "2026-07-01T23:00:00"),
    ] {
        repository::create_time_entry(
            &mut conn,
            TimeEntry {
                id: id.to_string(),
                activity_id: "a1".to_string(),
                start_time: parse_datetime_str(start).unwrap(),
                end_time: Some(parse_datetime_str(end).unwrap()),
                note: None,
                todo_id: None,
                meeting_id: None,
            },
        )
        .unwrap();
    }

    let today_entries = repository::get_today_time_entries(&mut conn, start_utc, end_utc).unwrap();
    let ids: Vec<&str> = today_entries.iter().map(|e| e.id.as_str()).collect();
    assert_eq!(ids, vec!["early-today-local", "midday-today-local"]);

    let est = chrono::FixedOffset::west_opt(5 * 3600).unwrap();
    let (est_start, est_end) = local_day_utc_bounds_in_tz(&est, date);
    assert_eq!(
        est_start,
        parse_datetime_str("2026-07-01T05:00:00").unwrap()
    );
    assert_eq!(est_end, parse_datetime_str("2026-07-02T05:00:00").unwrap());
}

#[test]
fn get_time_entries_in_range_includes_entries_spanning_entire_window() {
    let mut conn = setup_in_memory_db();
    seed_project_activities_and_tags(&mut conn);

    for (id, start, end) in [
        ("ends-at-start", "2026-12-09T22:00:00", "2026-12-10T00:00:00"),
        ("spans-whole-day", "2026-12-09T20:00:00", "2026-12-11T08:00:00"),
        ("starts-at-end", "2026-12-11T00:00:00", "2026-12-11T02:00:00"),
    ] {
        repository::create_time_entry(
            &mut conn,
            TimeEntry {
                id: id.to_string(),
                activity_id: "a1".to_string(),
                start_time: parse_datetime_str(start).unwrap(),
                end_time: Some(parse_datetime_str(end).unwrap()),
                note: None,
                todo_id: None,
                meeting_id: None,
            },
        )
        .unwrap();
    }

    let entries = repository::get_time_entries_in_range(
        &mut conn,
        parse_datetime_str("2026-12-10T00:00:00").unwrap(),
        parse_datetime_str("2026-12-11T00:00:00").unwrap(),
    )
    .unwrap();
    let ids: Vec<&str> = entries.iter().map(|e| e.id.as_str()).collect();
    assert_eq!(ids, vec!["spans-whole-day"]);
}

#[test]
fn get_adjacent_time_entries_on_conn_returns_previous_and_next() {
    let mut conn = setup_in_memory_db();
    seed_project_activities_and_tags(&mut conn);

    for (id, start, end) in [
        ("e1", "2026-12-09T08:00:00", "2026-12-09T09:00:00"),
        ("e2", "2026-12-09T09:00:00", "2026-12-09T10:00:00"),
        ("e3", "2026-12-09T09:00:00", "2026-12-09T11:00:00"),
    ] {
        repository::create_time_entry(
            &mut conn,
            TimeEntry {
                id: id.to_string(),
                activity_id: "a1".to_string(),
                start_time: parse_datetime_str(start).unwrap(),
                end_time: Some(parse_datetime_str(end).unwrap()),
                note: None,
                todo_id: None,
                meeting_id: None,
            },
        )
        .unwrap();
    }

    let adj_mid = crate::domains::time_tracking::service::get_adjacent_time_entries_on_conn(
        &mut conn,
        "e2".to_string(),
    )
    .unwrap();
    assert_eq!(adj_mid.previous.as_ref().map(|e| e.id.as_str()), Some("e1"));
    assert_eq!(adj_mid.next.as_ref().map(|e| e.id.as_str()), Some("e3"));

    let adj_first = crate::domains::time_tracking::service::get_adjacent_time_entries_on_conn(
        &mut conn,
        "e1".to_string(),
    )
    .unwrap();
    assert!(adj_first.previous.is_none());
    assert_eq!(adj_first.next.as_ref().map(|e| e.id.as_str()), Some("e2"));

    let adj_last = crate::domains::time_tracking::service::get_adjacent_time_entries_on_conn(
        &mut conn,
        "e3".to_string(),
    )
    .unwrap();
    assert_eq!(adj_last.previous.as_ref().map(|e| e.id.as_str()), Some("e2"));
    assert!(adj_last.next.is_none());
}
