use chrono::Duration;
use diesel::prelude::*;
use crate::domains::activity::models::Activity;
use crate::domains::project::models::Project;
use crate::domains::time_tracking::models::{Pause, TimeEntry};
use crate::domains::time_tracking::repository;
use crate::domains::time_tracking::service::{
    calculate_tracked_seconds_for_todos, current_time, parse_datetime_str, start_pause_on_conn,
};
use crate::schema::{activities, pauses, projects, todos};

use super::setup_in_memory_db;

#[test]
fn calculate_tracked_seconds_for_todos_sums_entries_minus_pauses_and_enriches_timeline() {
    let mut conn = setup_in_memory_db();
    let now = current_time();

    diesel::insert_into(projects::table)
        .values(&Project {
            id: "proj-1".to_string(),
            name: "Platform".to_string(),
            icon: Some("Folder".to_string()),
        })
        .execute(&mut conn)
        .unwrap();

    diesel::insert_into(activities::table)
        .values(&Activity {
            id: "act-1".to_string(),
            project_id: "proj-1".to_string(),
            name: "Backend Dev".to_string(),
            color: Some("#3b82f6".to_string()),
            icon: Some("Code".to_string()),
        })
        .execute(&mut conn)
        .unwrap();

    diesel::insert_into(todos::table)
        .values((
            todos::id.eq("todo-1"),
            todos::project_id.eq(Some("proj-1")),
            todos::activity_id.eq(Some("act-1")),
            todos::status_id.eq("status-in-progress"),
            todos::title.eq("Implement GitLab Sync"),
            todos::gitlab_iid.eq(Some(42)),
            todos::created_at.eq(now),
            todos::updated_at.eq(now),
        ))
        .execute(&mut conn)
        .unwrap();

    let e1_start = now - Duration::seconds(7200);
    let e1_end = now - Duration::seconds(3600);
    repository::create_time_entry(
        &mut conn,
        TimeEntry {
            id: "te-1".to_string(),
            activity_id: "act-1".to_string(),
            start_time: e1_start,
            end_time: Some(e1_end),
            note: Some("First session".to_string()),
            todo_id: Some("todo-1".to_string()),
            meeting_id: None,
        },
    )
    .unwrap();

    repository::create_pause(
        &mut conn,
        Pause {
            id: "p-1".to_string(),
            time_entry_id: "te-1".to_string(),
            start_time: e1_start + Duration::seconds(600),
            end_time: Some(e1_start + Duration::seconds(1200)),
            counts_as_work: false,
        },
    )
    .unwrap();

    repository::create_time_entry(
        &mut conn,
        TimeEntry {
            id: "te-2".to_string(),
            activity_id: "act-1".to_string(),
            start_time: now - Duration::seconds(1800),
            end_time: Some(now - Duration::seconds(900)),
            note: None,
            todo_id: Some("todo-1".to_string()),
            meeting_id: None,
        },
    )
    .unwrap();

    let map = calculate_tracked_seconds_for_todos(
        &mut conn,
        &["todo-1".to_string(), "todo-empty".to_string()],
    )
    .unwrap();

    assert_eq!(map.get("todo-1"), Some(&3900));
    assert_eq!(map.get("todo-empty"), Some(&0));

    let timeline = repository::get_timeline_entries(&mut conn, 10).unwrap();
    assert_eq!(timeline.len(), 2);
    assert_eq!(timeline[0].activity_name, "Backend Dev");
    assert_eq!(timeline[0].project_name.as_deref(), Some("Platform"));
    assert_eq!(timeline[0].todo_id.as_deref(), Some("todo-1"));
    assert_eq!(
        timeline[0].todo_title.as_deref(),
        Some("Implement GitLab Sync")
    );
    assert_eq!(timeline[0].todo_gitlab_iid, Some(42));
}

#[test]
fn start_pause_is_idempotent_and_stop_time_entry_closes_open_pauses() {
    let mut conn = setup_in_memory_db();
    let now = current_time();

    diesel::insert_into(projects::table)
        .values(&Project {
            id: "proj-p".to_string(),
            name: "Ops".to_string(),
            icon: None,
        })
        .execute(&mut conn)
        .unwrap();

    diesel::insert_into(activities::table)
        .values(&Activity {
            id: "act-p".to_string(),
            project_id: "proj-p".to_string(),
            name: "Support".to_string(),
            color: None,
            icon: None,
        })
        .execute(&mut conn)
        .unwrap();

    repository::create_time_entry(
        &mut conn,
        TimeEntry {
            id: "te-open".to_string(),
            activity_id: "act-p".to_string(),
            start_time: now - Duration::seconds(600),
            end_time: None,
            note: None,
            todo_id: None,
            meeting_id: None,
        },
    )
    .unwrap();

    let p1 = start_pause_on_conn(&mut conn, "te-open".to_string(), Some(false)).unwrap();
    let p2 = start_pause_on_conn(&mut conn, "te-open".to_string(), Some(false)).unwrap();
    assert_eq!(p1.id, p2.id);

    let all_pauses: Vec<Pause> = pauses::table
        .filter(pauses::time_entry_id.eq("te-open"))
        .select(Pause::as_select())
        .load(&mut conn)
        .unwrap();
    assert_eq!(all_pauses.len(), 1);
    assert!(all_pauses[0].end_time.is_none());

    let stop_at = now + Duration::seconds(10);
    let stopped = repository::stop_time_entry(&mut conn, "te-open", stop_at).unwrap();
    assert_eq!(stopped.end_time, Some(stop_at));

    let closed_pauses: Vec<Pause> = pauses::table
        .filter(pauses::time_entry_id.eq("te-open"))
        .select(Pause::as_select())
        .load(&mut conn)
        .unwrap();
    assert_eq!(closed_pauses.len(), 1);
    assert_eq!(closed_pauses[0].end_time, Some(stop_at));
}

#[test]
fn parse_datetime_str_handles_all_supported_formats_and_rejects_invalid() {
    let dt1 = parse_datetime_str("2026-12-10T09:30:15").unwrap();
    assert_eq!(dt1.to_string(), "2026-12-10 09:30:15");

    let dt2 = parse_datetime_str("2026-12-10 09:30:15.123").unwrap();
    assert_eq!(
        dt2.format("%Y-%m-%d %H:%M:%S").to_string(),
        "2026-12-10 09:30:15"
    );

    let dt3 = parse_datetime_str("2026-12-10T09:30").unwrap();
    assert_eq!(dt3.to_string(), "2026-12-10 09:30:00");

    let dt4 = parse_datetime_str("2026-12-10T11:30:00+02:00").unwrap();
    assert_eq!(dt4.to_string(), "2026-12-10 09:30:00");

    let err = parse_datetime_str("not-a-date").unwrap_err();
    assert_eq!(err.code, "ERR_VALIDATION_FAILED");
}
