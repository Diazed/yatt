use chrono::Duration;
use crate::domains::time_tracking::models::{SplitSegment, SplitSegmentPause, TimeEntry};
use crate::domains::time_tracking::repository;
use crate::domains::time_tracking::service::{parse_datetime_str, split_time_entry_on_conn};

use super::{seed_project_activities_and_tags, setup_in_memory_db};

#[test]
fn split_time_entry_replaces_original_with_segments_tags_and_pauses() {
    let mut conn = setup_in_memory_db();
    seed_project_activities_and_tags(&mut conn);

    let start = parse_datetime_str("2026-12-07T08:00:00").unwrap();
    let mid = parse_datetime_str("2026-12-07T09:00:00").unwrap();
    let end = parse_datetime_str("2026-12-07T10:00:00").unwrap();

    repository::create_time_entry(
        &mut conn,
        TimeEntry {
            id: "orig".to_string(),
            activity_id: "a1".to_string(),
            start_time: start,
            end_time: Some(end),
            note: Some("Original note".to_string()),
            todo_id: None,
            meeting_id: None,
        },
    )
    .unwrap();

    split_time_entry_on_conn(
        &mut conn,
        "orig",
        vec![
            SplitSegment {
                activity_id: "a1".to_string(),
                todo_id: None,
                meeting_id: None,
                start_time: start,
                end_time: mid,
                tag_ids: vec!["t1".to_string()],
                pauses: vec![SplitSegmentPause {
                    start_time: start + Duration::minutes(20),
                    end_time: Some(start + Duration::minutes(25)),
                    counts_as_work: true,
                }],
            },
            SplitSegment {
                activity_id: "a2".to_string(),
                todo_id: None,
                meeting_id: None,
                start_time: mid,
                end_time: end,
                tag_ids: vec!["t2".to_string()],
                pauses: vec![SplitSegmentPause {
                    start_time: mid + Duration::minutes(10),
                    end_time: Some(mid + Duration::minutes(20)),
                    counts_as_work: false,
                }],
            },
        ],
    )
    .unwrap();

    let entries = repository::get_timeline_entries(&mut conn, 10).unwrap();
    assert_eq!(entries.len(), 2);
    assert!(entries.iter().all(|e| e.id != "orig"));

    let seg1 = entries.iter().find(|e| e.activity_id == "a1").unwrap();
    assert_eq!(seg1.tags.len(), 1);
    assert_eq!(seg1.tags[0].id, "t1");
    assert_eq!(seg1.pauses.len(), 1);
    assert!(seg1.pauses[0].counts_as_work);

    let seg2 = entries.iter().find(|e| e.activity_id == "a2").unwrap();
    assert_eq!(seg2.tags.len(), 1);
    assert_eq!(seg2.tags[0].id, "t2");
    assert_eq!(seg2.pauses.len(), 1);
    assert!(!seg2.pauses[0].counts_as_work);
}

#[test]
fn split_time_entry_rejects_empty_or_invalid_segments_without_deleting_original() {
    let mut conn = setup_in_memory_db();
    seed_project_activities_and_tags(&mut conn);

    let start = parse_datetime_str("2026-12-10T09:00:00").unwrap();
    let end = parse_datetime_str("2026-12-10T11:00:00").unwrap();
    repository::create_time_entry(
        &mut conn,
        TimeEntry {
            id: "orig-entry".to_string(),
            activity_id: "a1".to_string(),
            start_time: start,
            end_time: Some(end),
            note: Some("Keep me".to_string()),
            todo_id: None,
            meeting_id: None,
        },
    )
    .unwrap();

    let empty_err = split_time_entry_on_conn(&mut conn, "orig-entry", vec![]).unwrap_err();
    assert_eq!(empty_err.code, "ERR_VALIDATION_FAILED");

    let inverted_err = split_time_entry_on_conn(
        &mut conn,
        "orig-entry",
        vec![SplitSegment {
            activity_id: "a1".to_string(),
            todo_id: None,
            meeting_id: None,
            start_time: end,
            end_time: start,
            tag_ids: vec![],
            pauses: vec![],
        }],
    )
    .unwrap_err();
    assert_eq!(inverted_err.code, "ERR_VALIDATION_FAILED");

    let remaining = repository::get_time_entries(&mut conn, "a1").unwrap();
    assert_eq!(remaining.len(), 1);
    assert_eq!(remaining[0].id, "orig-entry");
}

#[test]
fn split_time_entry_uses_segment_meeting_id_without_inheriting_original() {
    let mut conn = setup_in_memory_db();
    seed_project_activities_and_tags(&mut conn);

    diesel::RunQueryDsl::execute(
        diesel::sql_query(
            "INSERT INTO meetings (id, name, days_of_week, start_time, auto_stop) VALUES ('meet-orig', 'Orig', '[]', '09:00', 0)",
        ),
        &mut conn,
    )
    .unwrap();

    let start = parse_datetime_str("2026-12-07T08:00:00").unwrap();
    let mid = parse_datetime_str("2026-12-07T09:00:00").unwrap();
    let end = parse_datetime_str("2026-12-07T10:00:00").unwrap();

    repository::create_time_entry(
        &mut conn,
        TimeEntry {
            id: "orig-m".to_string(),
            activity_id: "a1".to_string(),
            start_time: start,
            end_time: Some(end),
            note: None,
            todo_id: None,
            meeting_id: Some("meet-orig".to_string()),
        },
    )
    .unwrap();

    split_time_entry_on_conn(
        &mut conn,
        "orig-m",
        vec![
            SplitSegment {
                activity_id: "a1".to_string(),
                start_time: start,
                end_time: mid,
                todo_id: None,
                meeting_id: Some("meet-orig".to_string()),
                tag_ids: vec![],
                pauses: vec![],
            },
            SplitSegment {
                activity_id: "a1".to_string(),
                start_time: mid,
                end_time: end,
                todo_id: None,
                meeting_id: None,
                tag_ids: vec![],
                pauses: vec![],
            },
        ],
    )
    .unwrap();

    let entries = repository::get_time_entries(&mut conn, "a1").unwrap();
    assert_eq!(entries.len(), 2);
    assert_eq!(entries[0].meeting_id.as_deref(), Some("meet-orig"));
    assert_eq!(entries[1].meeting_id, None);
}
