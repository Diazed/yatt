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

#[test]
fn update_time_entry_on_conn_respects_update_links_and_validates_times() {
    let mut conn = setup_in_memory_db();
    super::seed_project_activities_and_tags(&mut conn);

    diesel::sql_query(
        "INSERT INTO meetings (id, name, days_of_week, start_time, auto_stop) VALUES ('meet-1', 'Standup', '[]', '09:00', 0)",
    )
    .execute(&mut conn)
    .unwrap();

    diesel::sql_query(
        "INSERT INTO todos (id, title, status_id, priority, sort_order, created_at, updated_at) VALUES ('todo-1', 'Task 1', 'status-in-progress', 0, 0, '2026-12-07 08:00:00', '2026-12-07 08:00:00')",
    )
    .execute(&mut conn)
    .unwrap();

    let created = crate::domains::time_tracking::service::create_manual_time_entry_on_conn(
        &mut conn,
        "a1".to_string(),
        "2026-12-07T08:00:00".to_string(),
        Some("2026-12-07T09:00:00".to_string()),
        None,
        Some("todo-1".to_string()),
        Some("meet-1".to_string()),
        Some(vec!["t1".to_string(), "t1".to_string()]),
    )
    .unwrap();

    let tags = repository::get_time_entry_tags(&mut conn, &created.id).unwrap();
    assert_eq!(tags.len(), 1);
    assert_eq!(tags[0].tag_id, "t1");

    // Validation error when end <= start
    let err = crate::domains::time_tracking::service::update_time_entry_on_conn(
        &mut conn,
        created.id.clone(),
        None,
        "2026-12-07T09:00:00".to_string(),
        Some("2026-12-07T08:00:00".to_string()),
        None,
        None,
        None,
        false,
    )
    .unwrap_err();
    assert_eq!(err.code, "ERR_VALIDATION_FAILED");

    // update_links = false preserves existing meeting_id and todo_id when omitted
    let preserved = crate::domains::time_tracking::service::update_time_entry_on_conn(
        &mut conn,
        created.id.clone(),
        None,
        "2026-12-07T08:00:00".to_string(),
        Some("2026-12-07T09:30:00".to_string()),
        Some("Updated".to_string()),
        None,
        None,
        false,
    )
    .unwrap();
    assert_eq!(preserved.todo_id.as_deref(), Some("todo-1"));
    assert_eq!(preserved.meeting_id.as_deref(), Some("meet-1"));

    // update_links = true clears todo_id and meeting_id when None
    let cleared = crate::domains::time_tracking::service::update_time_entry_on_conn(
        &mut conn,
        created.id.clone(),
        None,
        "2026-12-07T08:00:00".to_string(),
        Some("2026-12-07T09:30:00".to_string()),
        Some("Cleared".to_string()),
        None,
        None,
        true,
    )
    .unwrap();
    assert_eq!(cleared.todo_id, None);
    assert_eq!(cleared.meeting_id, None);
}

#[test]
fn create_pause_on_conn_inserts_and_validates() {
    let mut conn = setup_in_memory_db();
    super::seed_project_activities_and_tags(&mut conn);

    let entry = crate::domains::time_tracking::service::create_manual_time_entry_on_conn(
        &mut conn,
        "a1".to_string(),
        "2026-12-07T08:00:00".to_string(),
        Some("2026-12-07T10:00:00".to_string()),
        None,
        None,
        None,
        None,
    )
    .unwrap();

    let err = crate::domains::time_tracking::service::create_pause_on_conn(
        &mut conn,
        entry.id.clone(),
        "2026-12-07T09:00:00".to_string(),
        Some("2026-12-07T08:30:00".to_string()),
        Some(false),
    )
    .unwrap_err();
    assert_eq!(err.code, "ERR_VALIDATION_FAILED");

    let pause = crate::domains::time_tracking::service::create_pause_on_conn(
        &mut conn,
        entry.id.clone(),
        "2026-12-07T08:30:00".to_string(),
        Some("2026-12-07T08:45:00".to_string()),
        Some(true),
    )
    .unwrap();
    assert_eq!(pause.time_entry_id, entry.id);
    assert!(pause.counts_as_work);
}

#[test]
fn update_pause_on_conn_preserves_start_time_toggles_coffee_break_and_validates_end() {
    let mut conn = setup_in_memory_db();
    let now = current_time();

    diesel::insert_into(projects::table)
        .values(&Project {
            id: "proj-1".to_string(),
            name: "Platform".to_string(),
            icon: None,
        })
        .execute(&mut conn)
        .unwrap();

    diesel::insert_into(activities::table)
        .values(&Activity {
            id: "act-1".to_string(),
            project_id: "proj-1".to_string(),
            name: "Backend Dev".to_string(),
            color: None,
            icon: None,
        })
        .execute(&mut conn)
        .unwrap();

    diesel::insert_into(todos::table)
        .values((
            todos::id.eq("todo-1"),
            todos::project_id.eq(Some("proj-1")),
            todos::activity_id.eq(Some("act-1")),
            todos::status_id.eq("status-in-progress"),
            todos::title.eq("Coffee break test"),
            todos::created_at.eq(now),
            todos::updated_at.eq(now),
        ))
        .execute(&mut conn)
        .unwrap();

    let entry = repository::create_time_entry(
        &mut conn,
        TimeEntry {
            id: "te-1".to_string(),
            activity_id: "act-1".to_string(),
            start_time: now - Duration::seconds(3600),
            end_time: Some(now),
            note: None,
            todo_id: Some("todo-1".to_string()),
            meeting_id: None,
        },
    )
    .unwrap();

    let open_pause = start_pause_on_conn(&mut conn, entry.id.clone(), Some(false)).unwrap();
    let start_str = open_pause
        .start_time
        .format("%Y-%m-%dT%H:%M:%S")
        .to_string();
    let end_str = (open_pause.start_time + Duration::seconds(300))
        .format("%Y-%m-%dT%H:%M:%S")
        .to_string();

    let updated = crate::domains::time_tracking::service::update_pause_on_conn(
        &mut conn,
        &open_pause.id,
        start_str.clone(),
        Some(end_str.clone()),
        Some(true),
    )
    .unwrap();
    assert_eq!(updated.start_time, open_pause.start_time);
    assert!(updated.counts_as_work);

    let map = calculate_tracked_seconds_for_todos(&mut conn, &["todo-1".to_string()]).unwrap();
    assert_eq!(map.get("todo-1"), Some(&3600));

    let updated_unpaid = crate::domains::time_tracking::service::update_pause_on_conn(
        &mut conn,
        &open_pause.id,
        start_str.clone(),
        Some(end_str),
        Some(false),
    )
    .unwrap();
    assert!(!updated_unpaid.counts_as_work);

    let map_unpaid =
        calculate_tracked_seconds_for_todos(&mut conn, &["todo-1".to_string()]).unwrap();
    assert_eq!(map_unpaid.get("todo-1"), Some(&3300));

    let err = crate::domains::time_tracking::service::update_pause_on_conn(
        &mut conn,
        &open_pause.id,
        start_str.clone(),
        Some(start_str),
        Some(false),
    )
    .unwrap_err();
    assert_eq!(err.code, "ERR_VALIDATION_FAILED");
}

#[test]
fn paid_pause_over_15_minutes_is_allowed_and_counts_as_work() {
    let mut conn = setup_in_memory_db();
    let now = current_time();
    super::seed_project_activities_and_tags(&mut conn);

    diesel::insert_into(todos::table)
        .values((
            todos::id.eq("todo-paid-pause"),
            todos::project_id.eq(Some("p1")),
            todos::activity_id.eq(Some("a1")),
            todos::status_id.eq("status-in-progress"),
            todos::title.eq("Paid pause over 15 minutes"),
            todos::created_at.eq(now),
            todos::updated_at.eq(now),
        ))
        .execute(&mut conn)
        .unwrap();

    let entry = crate::domains::time_tracking::service::create_manual_time_entry_on_conn(
        &mut conn,
        "a1".to_string(),
        "2026-12-07T08:00:00".to_string(),
        Some("2026-12-07T10:00:00".to_string()),
        None,
        Some("todo-paid-pause".to_string()),
        None,
        None,
    )
    .unwrap();

    // 1. 25-minute (1500s) paid pause via create_pause_on_conn deducts 0 seconds
    let pause_25m = crate::domains::time_tracking::service::create_pause_on_conn(
        &mut conn,
        entry.id.clone(),
        "2026-12-07T08:15:00".to_string(),
        Some("2026-12-07T08:40:00".to_string()),
        Some(true),
    )
    .unwrap();
    assert!(pause_25m.counts_as_work);
    assert_eq!(
        (pause_25m.end_time.unwrap() - pause_25m.start_time).num_seconds(),
        1500
    );

    let map_with_25m_paid =
        calculate_tracked_seconds_for_todos(&mut conn, &["todo-paid-pause".to_string()]).unwrap();
    assert_eq!(map_with_25m_paid.get("todo-paid-pause"), Some(&7200));

    // 2. Existing 30-minute (1800s) unpaid pause upgraded to paid via update_pause_on_conn
    let unpaid_30m = crate::domains::time_tracking::service::create_pause_on_conn(
        &mut conn,
        entry.id.clone(),
        "2026-12-07T09:00:00".to_string(),
        Some("2026-12-07T09:30:00".to_string()),
        Some(false),
    )
    .unwrap();
    assert!(!unpaid_30m.counts_as_work);
    assert_eq!(
        (unpaid_30m.end_time.unwrap() - unpaid_30m.start_time).num_seconds(),
        1800
    );

    let map_with_unpaid =
        calculate_tracked_seconds_for_todos(&mut conn, &["todo-paid-pause".to_string()]).unwrap();
    assert_eq!(map_with_unpaid.get("todo-paid-pause"), Some(&5400));

    let upgraded = crate::domains::time_tracking::service::update_pause_on_conn(
        &mut conn,
        &unpaid_30m.id,
        "2026-12-07T09:00:00".to_string(),
        Some("2026-12-07T09:30:00".to_string()),
        Some(true),
    )
    .unwrap();
    assert_eq!(upgraded.start_time, unpaid_30m.start_time);
    assert_eq!(upgraded.end_time, unpaid_30m.end_time);
    assert!(upgraded.counts_as_work);

    let map_after_upgrade =
        calculate_tracked_seconds_for_todos(&mut conn, &["todo-paid-pause".to_string()]).unwrap();
    assert_eq!(map_after_upgrade.get("todo-paid-pause"), Some(&7200));
}
