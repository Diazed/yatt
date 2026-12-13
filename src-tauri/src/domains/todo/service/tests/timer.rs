use chrono::Duration;
use diesel::prelude::*;
use crate::domains::time_tracking::models::TimeEntry;
use crate::domains::time_tracking::repository as time_tracking_repo;
use crate::domains::todo::repository;
use crate::domains::todo::service::{
    create_todo_on_conn, get_todo_on_conn, move_todo_on_conn, start_todo_timer_on_conn,
    update_todo_on_conn,
};
use crate::schema::{time_entries, todos};

use super::{seed_project_and_activity, setup_in_memory_db};

#[test]
fn start_todo_timer_requires_activity_persists_assignment_and_transitions_todo_to_in_progress() {
    let mut conn = setup_in_memory_db();
    seed_project_and_activity(&mut conn);

    let todo = create_todo_on_conn(
        &mut conn,
        "API Endpoint bauen".to_string(),
        Some("Mit Tests".to_string()),
        None, None, None,
        Some("urgent".to_string()),
        Some("2026-12-31".to_string()),
        None, None, None,
    )
    .unwrap();
    assert_eq!(todo.status_system_role.as_deref(), Some("todo"));
    assert!(!todo.is_timer_running);

    let err = start_todo_timer_on_conn(&mut conn, todo.id.clone(), None, None).unwrap_err();
    assert_eq!(err.code, "NO_ACTIVITY_ASSIGNED");

    let timeline_entry = start_todo_timer_on_conn(
        &mut conn,
        todo.id.clone(),
        Some("proj-1".to_string()),
        Some("act-1".to_string()),
    )
    .unwrap();

    assert_eq!(timeline_entry.activity_id, "act-1");
    assert_eq!(timeline_entry.todo_id.as_deref(), Some(todo.id.as_str()));
    assert_eq!(timeline_entry.todo_title.as_deref(), Some("API Endpoint bauen"));
    assert!(timeline_entry.end_time.is_none());
    assert_eq!(timeline_entry.tags.len(), 1);
    assert_eq!(timeline_entry.tags[0].id, "tag-rust");

    let refreshed = get_todo_on_conn(&mut conn, todo.id).unwrap();
    assert_eq!(refreshed.project_id.as_deref(), Some("proj-1"));
    assert_eq!(refreshed.project_name.as_deref(), Some("Core Platform"));
    assert_eq!(refreshed.activity_id.as_deref(), Some("act-1"));
    assert_eq!(refreshed.activity_name.as_deref(), Some("Backend Engineering"));
    assert_eq!(refreshed.status_system_role.as_deref(), Some("in_progress"));
    assert!(refreshed.is_timer_running);
}

#[test]
fn completing_running_todo_seamlessly_continues_activity_timer_with_zero_gap_and_handles_gitlab_flag() {
    let mut conn = setup_in_memory_db();
    seed_project_and_activity(&mut conn);

    let todo = create_todo_on_conn(
        &mut conn,
        "Fix GitLab Issue #99".to_string(),
        None, Some("proj-1".to_string()), Some("act-1".to_string()),
        None, None, None, None, None, None,
    )
    .unwrap();

    diesel::update(todos::table.filter(todos::id.eq(&todo.id)))
        .set((
            todos::gitlab_state.eq(Some("opened")),
            todos::gitlab_iid.eq(Some(99)),
            todos::gitlab_labels_json.eq(Some(r#"["bug","backend"]"#)),
        ))
        .execute(&mut conn)
        .unwrap();

    let started = start_todo_timer_on_conn(&mut conn, todo.id.clone(), None, None).unwrap();

    let earlier = started.start_time - Duration::seconds(180);
    diesel::update(time_entries::table.filter(time_entries::id.eq(&started.id)))
        .set(time_entries::start_time.eq(earlier))
        .execute(&mut conn)
        .unwrap();

    let done_status = repository::get_todo_status_by_role(&mut conn, "done").unwrap();
    let completed_dto =
        move_todo_on_conn(&mut conn, todo.id.clone(), done_status.id.clone(), 0).unwrap();

    assert_eq!(completed_dto.status_system_role.as_deref(), Some("done"));
    assert!(!completed_dto.is_timer_running);
    assert!(completed_dto.local_completed_while_gitlab_open);
    assert_eq!(
        completed_dto.gitlab_labels,
        vec!["bug".to_string(), "backend".to_string()]
    );
    assert!(completed_dto.tracked_seconds >= 180);

    let all_entries: Vec<TimeEntry> = time_entries::table
        .order(time_entries::start_time.asc())
        .select(TimeEntry::as_select())
        .load(&mut conn)
        .unwrap();
    assert_eq!(all_entries.len(), 2);

    let finished_todo_entry = &all_entries[0];
    let seamless_activity_entry = &all_entries[1];

    assert_eq!(finished_todo_entry.id, started.id);
    assert_eq!(finished_todo_entry.todo_id.as_deref(), Some(todo.id.as_str()));
    assert!(finished_todo_entry.end_time.is_some());

    assert_eq!(seamless_activity_entry.activity_id, "act-1");
    assert!(seamless_activity_entry.todo_id.is_none());
    assert!(seamless_activity_entry.end_time.is_none());
    assert_eq!(
        Some(seamless_activity_entry.start_time),
        finished_todo_entry.end_time,
        "Seamless continuation must have 0s gap between stopped Todo entry and new Activity entry"
    );

    let active_timeline = time_tracking_repo::get_active_timeline_entry(&mut conn)
        .unwrap()
        .expect("active continuation timer");
    assert_eq!(active_timeline.id, seamless_activity_entry.id);
    assert!(active_timeline.todo_id.is_none());
    assert_eq!(active_timeline.tags.len(), 1);
    assert_eq!(active_timeline.tags[0].id, "tag-rust");

    let in_progress = repository::get_todo_status_by_role(&mut conn, "in_progress").unwrap();
    let reopened_dto = update_todo_on_conn(
        &mut conn,
        todo.id.clone(),
        completed_dto.title,
        completed_dto.description,
        completed_dto.project_id,
        completed_dto.activity_id,
        in_progress.id,
        completed_dto.priority,
        completed_dto.due_date,
        None,
        vec!["tag-rust".to_string()],
    )
    .unwrap();
    assert!(!reopened_dto.local_completed_while_gitlab_open);
    assert_eq!(reopened_dto.tags.len(), 1);
}
