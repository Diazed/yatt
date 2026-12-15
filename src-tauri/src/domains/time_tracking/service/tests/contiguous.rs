use crate::domains::time_tracking::models::{GapAction, TimeEntry};
use crate::domains::time_tracking::repository;
use crate::domains::time_tracking::service::{
    parse_datetime_str, process_contiguous_entries_on_conn,
};

use super::{seed_project_activities_and_tags, setup_in_memory_db};

#[test]
fn process_contiguous_entries_supports_pause_work_activity_and_keep_gap_actions() {
    let mut conn = setup_in_memory_db();
    seed_project_activities_and_tags(&mut conn);

    let t0 = parse_datetime_str("2026-12-07T08:00:00").unwrap();
    let t1 = parse_datetime_str("2026-12-07T09:00:00").unwrap();
    let t2 = parse_datetime_str("2026-12-07T09:15:00").unwrap();
    let t3 = parse_datetime_str("2026-12-07T10:00:00").unwrap();

    for (id, s, e) in [("m1", t0, t1), ("m2", t2, t3)] {
        repository::create_time_entry(
            &mut conn,
            TimeEntry {
                id: id.to_string(),
                activity_id: "a1".to_string(),
                start_time: s,
                end_time: Some(e),
                note: None,
                todo_id: None,
                meeting_id: None,
            },
        )
        .unwrap();
    }

    process_contiguous_entries_on_conn(
        &mut conn,
        vec!["m1".to_string(), "m2".to_string()],
        vec![GapAction {
            gap_index: 0,
            action: "pause".to_string(),
            activity_id: None,
        }],
    )
    .unwrap();

    let after_pause = repository::get_timeline_entries(&mut conn, 10).unwrap();
    assert_eq!(after_pause.len(), 1);
    assert_eq!(after_pause[0].start_time, t0);
    assert_eq!(after_pause[0].end_time, Some(t3));
    assert_eq!(after_pause[0].pauses.len(), 1);
    assert_eq!(after_pause[0].pauses[0].start_time, t1);
    assert_eq!(after_pause[0].pauses[0].end_time, Some(t2));

    let mut conn2 = setup_in_memory_db();
    seed_project_activities_and_tags(&mut conn2);
    for (id, s, e) in [("g1", t0, t1), ("g2", t2, t3)] {
        repository::create_time_entry(
            &mut conn2,
            TimeEntry {
                id: id.to_string(),
                activity_id: "a1".to_string(),
                start_time: s,
                end_time: Some(e),
                note: None,
                todo_id: None,
                meeting_id: None,
            },
        )
        .unwrap();
    }

    process_contiguous_entries_on_conn(
        &mut conn2,
        vec!["g1".to_string(), "g2".to_string()],
        vec![GapAction {
            gap_index: 0,
            action: "activity".to_string(),
            activity_id: Some("a2".to_string()),
        }],
    )
    .unwrap();

    let after_act = repository::get_timeline_entries(&mut conn2, 10).unwrap();
    assert_eq!(after_act.len(), 3);
    let gap_entry = after_act.iter().find(|e| e.activity_id == "a2").unwrap();
    assert_eq!(gap_entry.start_time, t1);
    assert_eq!(gap_entry.end_time, Some(t2));
}

#[test]
fn process_contiguous_entries_handles_work_keep_and_mixed_multi_gap_actions() {
    let t0 = parse_datetime_str("2026-12-08T08:00:00").unwrap();
    let t1 = parse_datetime_str("2026-12-08T09:00:00").unwrap();
    let t2 = parse_datetime_str("2026-12-08T09:15:00").unwrap();
    let t3 = parse_datetime_str("2026-12-08T10:00:00").unwrap();
    let t4 = parse_datetime_str("2026-12-08T10:30:00").unwrap();
    let t5 = parse_datetime_str("2026-12-08T11:30:00").unwrap();

    let mut conn_work = setup_in_memory_db();
    seed_project_activities_and_tags(&mut conn_work);
    for (id, s, e) in [("w1", t0, t1), ("w2", t2, t3)] {
        repository::create_time_entry(
            &mut conn_work,
            TimeEntry {
                id: id.to_string(),
                activity_id: "a1".to_string(),
                start_time: s,
                end_time: Some(e),
                note: None,
                todo_id: None,
                meeting_id: None,
            },
        )
        .unwrap();
    }
    process_contiguous_entries_on_conn(
        &mut conn_work,
        vec!["w1".to_string(), "w2".to_string()],
        vec![GapAction {
            gap_index: 0,
            action: "work".to_string(),
            activity_id: None,
        }],
    )
    .unwrap();
    let after_work = repository::get_timeline_entries(&mut conn_work, 10).unwrap();
    assert_eq!(after_work.len(), 1);
    assert_eq!(after_work[0].start_time, t0);
    assert_eq!(after_work[0].end_time, Some(t3));
    assert!(after_work[0].pauses.is_empty());

    let mut conn_keep = setup_in_memory_db();
    seed_project_activities_and_tags(&mut conn_keep);
    for (id, s, e) in [("k1", t0, t1), ("k2", t2, t3)] {
        repository::create_time_entry(
            &mut conn_keep,
            TimeEntry {
                id: id.to_string(),
                activity_id: "a1".to_string(),
                start_time: s,
                end_time: Some(e),
                note: None,
                todo_id: None,
                meeting_id: None,
            },
        )
        .unwrap();
    }
    process_contiguous_entries_on_conn(
        &mut conn_keep,
        vec!["k1".to_string(), "k2".to_string()],
        vec![GapAction {
            gap_index: 0,
            action: "keep".to_string(),
            activity_id: None,
        }],
    )
    .unwrap();
    assert_eq!(repository::get_timeline_entries(&mut conn_keep, 10).unwrap().len(), 2);

    let mut conn_mixed = setup_in_memory_db();
    seed_project_activities_and_tags(&mut conn_mixed);
    for (id, s, e) in [("x1", t0, t1), ("x2", t2, t3), ("x3", t4, t5)] {
        repository::create_time_entry(
            &mut conn_mixed,
            TimeEntry {
                id: id.to_string(),
                activity_id: "a1".to_string(),
                start_time: s,
                end_time: Some(e),
                note: None,
                todo_id: None,
                meeting_id: None,
            },
        )
        .unwrap();
    }
    process_contiguous_entries_on_conn(
        &mut conn_mixed,
        vec!["x1".to_string(), "x2".to_string(), "x3".to_string()],
        vec![
            GapAction { gap_index: 0, action: "pause".to_string(), activity_id: None },
            GapAction { gap_index: 1, action: "work".to_string(), activity_id: None },
        ],
    )
    .unwrap();
    let after_mixed = repository::get_timeline_entries(&mut conn_mixed, 10).unwrap();
    assert_eq!(after_mixed.len(), 1);
    assert_eq!(after_mixed[0].start_time, t0);
    assert_eq!(after_mixed[0].end_time, Some(t5));
    assert_eq!(after_mixed[0].pauses.len(), 1);
    assert_eq!(after_mixed[0].pauses[0].start_time, t1);
    assert_eq!(after_mixed[0].pauses[0].end_time, Some(t2));
    assert!(!after_mixed[0].pauses[0].counts_as_work);
}

#[test]
fn process_contiguous_entries_preserves_meeting_id_when_merging() {
    let mut conn = setup_in_memory_db();
    seed_project_activities_and_tags(&mut conn);

    diesel::RunQueryDsl::execute(
        diesel::sql_query(
            "INSERT INTO meetings (id, name, days_of_week, start_time, auto_stop) VALUES ('meet-merge', 'Merge Meeting', '[]', '09:00', 0)",
        ),
        &mut conn,
    )
    .unwrap();

    let t0 = parse_datetime_str("2026-12-07T08:00:00").unwrap();
    let t1 = parse_datetime_str("2026-12-07T09:00:00").unwrap();
    let t2 = parse_datetime_str("2026-12-07T10:00:00").unwrap();

    repository::create_time_entry(
        &mut conn,
        TimeEntry {
            id: "cm1".to_string(),
            activity_id: "a1".to_string(),
            start_time: t0,
            end_time: Some(t1),
            note: None,
            todo_id: None,
            meeting_id: None,
        },
    )
    .unwrap();

    repository::create_time_entry(
        &mut conn,
        TimeEntry {
            id: "cm2".to_string(),
            activity_id: "a1".to_string(),
            start_time: t1,
            end_time: Some(t2),
            note: None,
            todo_id: None,
            meeting_id: Some("meet-merge".to_string()),
        },
    )
    .unwrap();

    process_contiguous_entries_on_conn(
        &mut conn,
        vec!["cm1".to_string(), "cm2".to_string()],
        vec![GapAction {
            gap_index: 0,
            action: "work".to_string(),
            activity_id: None,
        }],
    )
    .unwrap();

    let merged = repository::get_time_entry_by_id(&mut conn, "cm1").unwrap();
    assert_eq!(merged.meeting_id.as_deref(), Some("meet-merge"));
}
