use std::collections::HashMap;
use diesel::prelude::*;
use crate::domains::jira::models::{JiraApiStatus, JiraApiStatusCategory, JiraApiTransition};
use crate::domains::setting::repository as setting_repo;
use crate::domains::todo::models::Todo;
use super::mapping_options::{push_unique_ci, sorted_ci_values};
use super::status_sync::{compute_gitlab_status_label_diff, select_jira_transition};
use super::worklog::compute_effective_worklog_seconds;
use super::{
    current_utc_timestamp, is_bidi_enabled_for_todo_on_conn, todo_provider, BIDI_SYNC_STATUS,
};

fn setup_in_memory_db() -> SqliteConnection {
    let mut conn = SqliteConnection::establish(":memory:").expect("in-memory db");
    crate::db::configure_connection(&mut conn);
    crate::db::run_migrations(&mut conn);
    conn
}

fn make_base_todo() -> Todo {
    let now = current_utc_timestamp();
    Todo {
        id: "todo-1".to_string(),
        project_id: None,
        activity_id: None,
        status_id: "status-todo".to_string(),
        title: "Test Todo".to_string(),
        description: None,
        priority: None,
        due_date: None,
        sort_order: 0,
        gitlab_repo_id: None,
        gitlab_issue_id: None,
        gitlab_iid: None,
        gitlab_url: None,
        gitlab_state: None,
        gitlab_labels_json: None,
        gitlab_item_type: None,
        jira_project_id: None,
        jira_issue_id: None,
        jira_issue_key: None,
        jira_url: None,
        jira_state: None,
        jira_status_category: None,
        jira_labels_json: None,
        external_assigned_to_me: true,
        external_assignee_name: None,
        local_completed_while_gitlab_open: false,
        estimated_seconds: None,
        external_logged_seconds: 0,
        created_at: now,
        updated_at: now,
    }
}

fn make_transition(
    id: &str,
    name: &str,
    to_name: &str,
    cat_key: Option<&str>,
) -> JiraApiTransition {
    JiraApiTransition {
        id: id.to_string(),
        name: name.to_string(),
        to: JiraApiStatus {
            name: to_name.to_string(),
            status_category: cat_key.map(|k| JiraApiStatusCategory {
                key: Some(k.to_string()),
            }),
        },
    }
}

#[test]
fn todo_provider_and_bidi_settings_respect_provider_override_and_legacy_fallback() {
    let mut conn = setup_in_memory_db();

    let local_todo = make_base_todo();
    assert_eq!(todo_provider(&local_todo), None);
    assert!(!is_bidi_enabled_for_todo_on_conn(
        &mut conn,
        &local_todo,
        BIDI_SYNC_STATUS
    ));

    let mut gl_todo = make_base_todo();
    gl_todo.gitlab_repo_id = Some("repo-1".to_string());
    gl_todo.gitlab_iid = Some(42);
    assert_eq!(todo_provider(&gl_todo), Some("gitlab"));
    assert!(is_bidi_enabled_for_todo_on_conn(
        &mut conn,
        &gl_todo,
        BIDI_SYNC_STATUS
    ));

    setting_repo::set_setting(&mut conn, "integrations_bidi_sync_status", "false").unwrap();
    assert!(!is_bidi_enabled_for_todo_on_conn(
        &mut conn,
        &gl_todo,
        BIDI_SYNC_STATUS
    ));

    setting_repo::set_setting(&mut conn, "gitlab_bidi_sync_status", "1").unwrap();
    assert!(is_bidi_enabled_for_todo_on_conn(
        &mut conn,
        &gl_todo,
        BIDI_SYNC_STATUS
    ));

    let mut jira_todo = make_base_todo();
    jira_todo.jira_project_id = Some("jp-1".to_string());
    jira_todo.jira_issue_key = Some("PROJ-7".to_string());
    assert_eq!(todo_provider(&jira_todo), Some("jira"));
    assert!(!is_bidi_enabled_for_todo_on_conn(
        &mut conn,
        &jira_todo,
        BIDI_SYNC_STATUS
    ));
}

#[test]
fn push_unique_ci_and_sorted_ci_values_deduplicate_trim_and_sort() {
    let mut map = HashMap::new();
    push_unique_ci(
        &mut map,
        vec![
            "  Backend ".to_string(),
            "".to_string(),
            "   ".to_string(),
            "backend".to_string(),
            "Alpha".to_string(),
            "zeta".to_string(),
        ],
    );
    assert_eq!(sorted_ci_values(map), vec!["Alpha", "Backend", "zeta"]);
}

#[test]
fn compute_effective_worklog_seconds_caps_at_unlogged_and_guards_non_positive() {
    assert_eq!(compute_effective_worklog_seconds(0, 3600, 0), 0);
    assert_eq!(compute_effective_worklog_seconds(-60, 3600, 0), 0);
    assert_eq!(compute_effective_worklog_seconds(1800, 3600, 600), 1800);
    assert_eq!(compute_effective_worklog_seconds(5000, 3600, 600), 3000);
    assert_eq!(compute_effective_worklog_seconds(600, 3600, 4000), 0);
}

#[test]
fn compute_gitlab_status_label_diff_removes_old_and_avoids_duplicate_target() {
    let prev = vec!["In Progress".to_string(), "Doing".to_string()];
    let target = vec!["Review".to_string()];
    let existing = vec!["in progress".to_string(), "bug".to_string()];

    let (remove, should_add) =
        compute_gitlab_status_label_diff(&prev, &target, &target, &existing);
    assert_eq!(remove, vec!["in progress"]);
    assert!(should_add);

    let existing_with_target = vec!["REVIEW".to_string(), "Doing".to_string()];
    let (remove2, should_add2) =
        compute_gitlab_status_label_diff(&prev, &target, &target, &existing_with_target);
    assert_eq!(remove2, vec!["Doing"]);
    assert!(!should_add2);

    let shared_target = vec!["Doing".to_string()];
    let (remove3, should_add3) =
        compute_gitlab_status_label_diff(&prev, &shared_target, &shared_target, &existing_with_target);
    assert!(remove3.is_empty());
    assert!(!should_add3);
}

#[test]
fn select_jira_transition_matches_explicit_status_transition_name_and_done_fallback() {
    let transitions = vec![
        make_transition("11", "Start Work", "In Progress", Some("indeterminate")),
        make_transition("21", "Resolve Issue", "Closed", Some("done")),
    ];

    let by_to = select_jira_transition(&transitions, &["in progress".to_string()], false);
    assert_eq!(by_to.map(|t| t.id.as_str()), Some("11"));

    let by_name = select_jira_transition(&transitions, &["resolve issue".to_string()], false);
    assert_eq!(by_name.map(|t| t.id.as_str()), Some("21"));

    let by_done_cat = select_jira_transition(&transitions, &["NonExistent".to_string()], true);
    assert_eq!(by_done_cat.map(|t| t.id.as_str()), Some("21"));

    let unmatched = select_jira_transition(&transitions, &["NonExistent".to_string()], false);
    assert!(unmatched.is_none());
}
