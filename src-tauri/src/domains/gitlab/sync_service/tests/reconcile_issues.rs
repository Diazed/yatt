use chrono::NaiveDateTime;
use diesel::prelude::*;
use crate::domains::gitlab::repository;
use crate::domains::gitlab::sync_service::reconcile_repo_issues;
use crate::schema::{gitlab_repos, time_entries, todo_checklist_items, todo_statuses, todos};
use super::super::reconcile_db::current_utc_timestamp;
use super::{sample_issue, setup_test_db};

#[test]
fn reconciles_initial_import_metadata_local_states_close_and_reopen() {
    let (mut conn, repo) = setup_test_db();

    let issue_open = sample_issue(
        5001,
        12,
        "Login-Flow implementieren",
        Some("Details:\n- [ ] Backend bauen\n- [x] DB-Schema anlegen"),
        "opened",
    );
    let unknown_closed = sample_issue(5002, 13, "Altlast", None, "closed");

    let res1 = reconcile_repo_issues(
        &mut conn,
        &repo,
        std::slice::from_ref(&issue_open),
        std::slice::from_ref(&unknown_closed),
    )
    .expect("initial sync");
    assert_eq!(res1.synced_repos, 1);
    assert_eq!(res1.created_todos, 1);
    assert_eq!(res1.updated_todos, 0);

    let (todo_id, status_id, activity_id, local_done): (String, String, Option<String>, bool) =
        todos::table
            .filter(todos::gitlab_issue_id.eq(5001))
            .select((
                todos::id,
                todos::status_id,
                todos::activity_id,
                todos::local_completed_while_gitlab_open,
            ))
            .first(&mut conn)
            .expect("load imported todo");
    assert_eq!(status_id, "status-todo");
    assert_eq!(activity_id.as_deref(), Some("act-default"));
    assert!(!local_done);

    let checklist: Vec<(String, bool, i32)> = todo_checklist_items::table
        .filter(todo_checklist_items::todo_id.eq(&todo_id))
        .order(todo_checklist_items::sort_order.asc())
        .select((
            todo_checklist_items::title,
            todo_checklist_items::is_checked,
            todo_checklist_items::sort_order,
        ))
        .load(&mut conn)
        .expect("load checklist");
    assert_eq!(
        checklist,
        vec![
            ("Backend bauen".to_string(), false, 0),
            ("DB-Schema anlegen".to_string(), true, 1),
        ]
    );
    assert!(repository::get_repo_by_id(&mut conn, &repo.id).unwrap().last_synced_at.is_some());

    diesel::update(todos::table.filter(todos::id.eq(&todo_id)))
        .set((
            todos::activity_id.eq(Some("act-custom")),
            todos::status_id.eq("status-in-progress"),
        ))
        .execute(&mut conn)
        .unwrap();

    let mut updated_issue = issue_open.clone();
    updated_issue.title = "Login-Flow inkl. 2FA implementieren".to_string();
    updated_issue.labels = vec!["security".to_string()];

    let res2 = reconcile_repo_issues(&mut conn, &repo, std::slice::from_ref(&updated_issue), &[])
        .expect("metadata sync");
    assert_eq!(res2.updated_todos, 1);

    let (title_after, status_after, activity_after, labels_after): (
        String, String, Option<String>, Option<String>,
    ) = todos::table
        .filter(todos::id.eq(&todo_id))
        .select((todos::title, todos::status_id, todos::activity_id, todos::gitlab_labels_json))
        .first(&mut conn)
        .unwrap();
    assert_eq!(title_after, "Login-Flow inkl. 2FA implementieren");
    assert_eq!(status_after, "status-in-progress");
    assert_eq!(activity_after.as_deref(), Some("act-custom"));
    assert_eq!(labels_after.as_deref(), Some("[\"security\"]"));

    diesel::update(todos::table.filter(todos::id.eq(&todo_id)))
        .set((
            todos::status_id.eq("status-done"),
            todos::local_completed_while_gitlab_open.eq(true),
        ))
        .execute(&mut conn)
        .unwrap();

    let mut open_issue_v3 = updated_issue.clone();
    open_issue_v3.due_date = Some("2027-01-15".to_string());
    let res3 = reconcile_repo_issues(&mut conn, &repo, std::slice::from_ref(&open_issue_v3), &[])
        .expect("preserve local done while gitlab open");
    assert_eq!(res3.updated_todos, 1);

    let (status_v3, local_done_v3, gitlab_state_v3): (String, bool, Option<String>) = todos::table
        .filter(todos::id.eq(&todo_id))
        .select((todos::status_id, todos::local_completed_while_gitlab_open, todos::gitlab_state))
        .first(&mut conn)
        .unwrap();
    assert_eq!(status_v3, "status-done");
    assert!(local_done_v3);
    assert_eq!(gitlab_state_v3.as_deref(), Some("opened"));

    diesel::update(todos::table.filter(todos::id.eq(&todo_id)))
        .set((
            todos::status_id.eq("status-in-progress"),
            todos::local_completed_while_gitlab_open.eq(false),
        ))
        .execute(&mut conn)
        .unwrap();

    diesel::insert_into(time_entries::table)
        .values((
            time_entries::id.eq("te-running"),
            time_entries::activity_id.eq("act-custom"),
            time_entries::start_time.eq(current_utc_timestamp()),
            time_entries::end_time.eq(None::<NaiveDateTime>),
            time_entries::note.eq(Some("Arbeite am Ticket")),
            time_entries::todo_id.eq(Some(todo_id.as_str())),
        ))
        .execute(&mut conn)
        .unwrap();

    let mut closed_issue = open_issue_v3.clone();
    closed_issue.state = "closed".to_string();
    let res4 = reconcile_repo_issues(&mut conn, &repo, &[], std::slice::from_ref(&closed_issue))
        .expect("close todo when gitlab issue closed");
    assert_eq!(res4.closed_todos, 1);

    let running_end: Option<NaiveDateTime> = time_entries::table
        .filter(time_entries::id.eq("te-running"))
        .select(time_entries::end_time)
        .first(&mut conn)
        .unwrap();
    assert!(running_end.is_none());

    let mut reopened_issue = closed_issue.clone();
    reopened_issue.state = "opened".to_string();
    let res5 = reconcile_repo_issues(&mut conn, &repo, std::slice::from_ref(&reopened_issue), &[])
        .expect("reopen todo when gitlab issue reopened");
    assert_eq!(res5.reopened_todos, 1);

    let (status_v5, local_done_v5, gitlab_state_v5): (String, bool, Option<String>) = todos::table
        .filter(todos::id.eq(&todo_id))
        .select((todos::status_id, todos::local_completed_while_gitlab_open, todos::gitlab_state))
        .first(&mut conn)
        .unwrap();
    assert_eq!(status_v5, "status-todo");
    assert!(!local_done_v5);
    assert_eq!(gitlab_state_v5.as_deref(), Some("opened"));
}

#[test]
fn backfills_default_activity_only_when_todo_activity_is_none_and_handles_local_done_closing() {
    let (mut conn, mut repo) = setup_test_db();
    repo.default_activity_id = None;
    diesel::update(gitlab_repos::table.filter(gitlab_repos::id.eq(&repo.id)))
        .set(gitlab_repos::default_activity_id.eq(None::<String>))
        .execute(&mut conn)
        .unwrap();

    let issue = sample_issue(6001, 21, "Ohne initiale Activity", None, "opened");
    let res1 = reconcile_repo_issues(&mut conn, &repo, std::slice::from_ref(&issue), &[])
        .expect("import without default activity");
    assert_eq!(res1.created_todos, 1);

    let (todo_id, initial_activity): (String, Option<String>) = todos::table
        .filter(todos::gitlab_issue_id.eq(6001))
        .select((todos::id, todos::activity_id))
        .first(&mut conn)
        .unwrap();
    assert!(initial_activity.is_none());

    repo.default_activity_id = Some("act-default".to_string());
    let res2 = reconcile_repo_issues(&mut conn, &repo, std::slice::from_ref(&issue), &[])
        .expect("backfill default activity");
    assert_eq!(res2.updated_todos, 1);

    let backfilled_activity: Option<String> = todos::table
        .filter(todos::id.eq(&todo_id))
        .select(todos::activity_id)
        .first(&mut conn)
        .unwrap();
    assert_eq!(backfilled_activity.as_deref(), Some("act-default"));

    diesel::update(todos::table.filter(todos::id.eq(&todo_id)))
        .set((
            todos::status_id.eq("status-done"),
            todos::local_completed_while_gitlab_open.eq(true),
        ))
        .execute(&mut conn)
        .unwrap();

    let mut closed_issue = issue.clone();
    closed_issue.state = "closed".to_string();
    let res3 = reconcile_repo_issues(&mut conn, &repo, &[], std::slice::from_ref(&closed_issue))
        .expect("close locally pre-completed todo");
    assert_eq!(res3.closed_todos, 0);
    assert_eq!(res3.updated_todos, 1);
}

#[test]
fn reconciles_gitlab_confidential_flag_on_create_and_update() {
    let (mut conn, repo) = setup_test_db();

    let mut conf_issue = sample_issue(8001, 88, "Security Fix", None, "opened");
    conf_issue.confidential = true;

    let res1 = reconcile_repo_issues(&mut conn, &repo, std::slice::from_ref(&conf_issue), &[])
        .expect("initial sync confidential issue");
    assert_eq!(res1.created_todos, 1);

    let (todo_id, is_conf): (String, bool) = todos::table
        .filter(todos::gitlab_issue_id.eq(8001))
        .select((todos::id, todos::gitlab_confidential))
        .first(&mut conn)
        .expect("load confidential todo");
    assert!(is_conf);

    let mut non_conf_issue = conf_issue.clone();
    non_conf_issue.confidential = false;
    let res2 = reconcile_repo_issues(&mut conn, &repo, std::slice::from_ref(&non_conf_issue), &[])
        .expect("sync un-confidential issue");
    assert_eq!(res2.updated_todos, 1);

    let is_conf_after: bool = todos::table
        .filter(todos::id.eq(&todo_id))
        .select(todos::gitlab_confidential)
        .first(&mut conn)
        .unwrap();
    assert!(!is_conf_after);
}

#[test]
fn reconcile_does_not_mark_unread_after_own_label_change_with_synced_updated_at() {
    let (mut conn, repo) = setup_test_db();

    diesel::update(todo_statuses::table.filter(todo_statuses::id.eq("status-in-progress")))
        .set(todo_statuses::gitlab_labels_json.eq(Some(r#"[{"value":"in-progress","auto_apply":true}]"#)))
        .execute(&mut conn)
        .unwrap();

    let mut issue = sample_issue(9001, 91, "Eigenes Label-Update", None, "opened");
    issue.updated_at = Some("2026-12-16T10:00:00Z".to_string());

    let res1 = reconcile_repo_issues(&mut conn, &repo, std::slice::from_ref(&issue), &[])
        .expect("initial sync");
    assert_eq!(res1.created_todos, 1);

    let todo_id: String = todos::table
        .filter(todos::gitlab_issue_id.eq(9001))
        .select(todos::id)
        .first(&mut conn)
        .unwrap();

    // Simulate local persistence after outbound label update (reordered labels + synced timestamp)
    diesel::update(todos::table.filter(todos::id.eq(&todo_id)))
        .set((
            todos::gitlab_labels_json.eq(Some(r#"["prio:high","in-progress","backend"]"#)),
            todos::status_id.eq("status-in-progress"),
            todos::external_updated_at.eq(Some("2026-12-16T10:05:00Z")),
            todos::has_unread_updates.eq(false),
            todos::unread_reason.eq(None::<String>),
        ))
        .execute(&mut conn)
        .unwrap();

    let mut synced_back = issue.clone();
    synced_back.labels = vec![
        "backend".to_string(),
        "in-progress".to_string(),
        "prio:high".to_string(),
    ];
    synced_back.updated_at = Some("2026-12-16T10:05:02Z".to_string());

    let res2 = reconcile_repo_issues(&mut conn, &repo, std::slice::from_ref(&synced_back), &[])
        .expect("reconcile after own label change");
    assert_eq!(res2.updated_todos, 0);

    let (has_unread, unread_reason): (bool, Option<String>) = todos::table
        .filter(todos::id.eq(&todo_id))
        .select((todos::has_unread_updates, todos::unread_reason))
        .first(&mut conn)
        .unwrap();
    assert!(!has_unread);
    assert_eq!(unread_reason, None);

    // A genuine later external update (>5s) still marks unread
    let mut remote_update = synced_back.clone();
    remote_update.updated_at = Some("2026-12-16T10:05:15Z".to_string());
    let res3 = reconcile_repo_issues(&mut conn, &repo, std::slice::from_ref(&remote_update), &[])
        .expect("reconcile genuine external update");
    assert_eq!(res3.updated_todos, 1);

    let (has_unread_after, unread_reason_after): (bool, Option<String>) = todos::table
        .filter(todos::id.eq(&todo_id))
        .select((todos::has_unread_updates, todos::unread_reason))
        .first(&mut conn)
        .unwrap();
    assert!(has_unread_after);
    assert_eq!(unread_reason_after.as_deref(), Some("Ticket aktualisiert"));
}
