use diesel::prelude::*;
use crate::db;
use crate::domains::jira::models::{JiraConnection, JiraProject, NormalizedJiraIssue};
use crate::domains::jira::sync_service::reconcile_jira_issues;
use crate::schema::{activities, jira_connections, jira_projects, projects, todo_statuses, todos};
use super::reconcile_db::current_utc_timestamp;

fn setup_jira_test_db() -> (SqliteConnection, JiraProject) {
    let mut conn = SqliteConnection::establish(":memory:").expect("in-memory sqlite");
    db::configure_connection(&mut conn);
    db::run_migrations(&mut conn);

    let now = current_utc_timestamp();

    diesel::insert_into(projects::table)
        .values((
            projects::id.eq("proj-1"),
            projects::name.eq("YATT"),
            projects::icon.eq(Some("folder")),
        ))
        .execute(&mut conn)
        .unwrap();

    diesel::insert_into(activities::table)
        .values((
            activities::id.eq("act-1"),
            activities::project_id.eq("proj-1"),
            activities::name.eq("Backend"),
            activities::color.eq(Some("#3b82f6")),
            activities::icon.eq(None::<String>),
        ))
        .execute(&mut conn)
        .unwrap();

    let jc = JiraConnection {
        id: "jc-1".to_string(),
        name: "Acme Jira".to_string(),
        base_url: "https://acme.atlassian.net".to_string(),
        auth_type: "cloud".to_string(),
        email: Some("maik@acme.de".to_string()),
        account_id: Some("acc-maik".to_string()),
        display_name: Some("Maik".to_string()),
        created_at: now,
        allow_insecure: false,
    };
    diesel::insert_into(jira_connections::table)
        .values(&jc)
        .execute(&mut conn)
        .unwrap();

    let jp = JiraProject {
        id: "jp-1".to_string(),
        connection_id: "jc-1".to_string(),
        project_id: "proj-1".to_string(),
        default_activity_id: Some("act-1".to_string()),
        jira_project_key: "YATT".to_string(),
        name: "YATT Board".to_string(),
        sync_scope: "assigned_to_me".to_string(),
        jql_filter: None,
        last_synced_at: None,
    };
    diesel::insert_into(jira_projects::table)
        .values(&jp)
        .execute(&mut conn)
        .unwrap();

    (conn, jp)
}

#[test]
fn reconciles_jira_import_status_mapping_reassignment_close_and_reopen() {
    let (mut conn, jp) = setup_jira_test_db();

    diesel::insert_into(todo_statuses::table)
        .values((
            todo_statuses::id.eq("status-review"),
            todo_statuses::name.eq("Review"),
            todo_statuses::color.eq(Some("#a855f7")),
            todo_statuses::sort_order.eq(10),
            todo_statuses::system_role.eq(None::<String>),
            todo_statuses::gitlab_labels_json.eq(None::<String>),
            todo_statuses::jira_statuses_json.eq(Some(r#"["In Review","Code Review"]"#)),
        ))
        .execute(&mut conn)
        .unwrap();

    let issue = NormalizedJiraIssue {
        id: "10042".to_string(),
        key: "YATT-42".to_string(),
        summary: "Jira Integration bauen".to_string(),
        description: Some("- [ ] Client bauen".to_string()),
        status_name: "In Review".to_string(),
        status_category: "indeterminate".to_string(),
        labels: vec!["backend".to_string()],
        due_date: Some("2026-12-31".to_string()),
        priority: Some("high".to_string()),
        assignee_id: Some("acc-maik".to_string()),
        assignee_name: Some("Maik".to_string()),
        web_url: "https://acme.atlassian.net/browse/YATT-42".to_string(),
        estimated_seconds: None,
        logged_seconds: 0,
        updated_at: None,
        comment_count: 0,
    };

    let res1 = reconcile_jira_issues(&mut conn, &jp, std::slice::from_ref(&issue), &[])
        .expect("initial jira sync");
    assert_eq!(res1.created_todos, 1);

    let (todo_id, status_id, assigned_to_me, key): (String, String, bool, Option<String>) =
        todos::table
            .filter(todos::jira_issue_id.eq("10042"))
            .select((
                todos::id,
                todos::status_id,
                todos::external_assigned_to_me,
                todos::jira_issue_key,
            ))
            .first(&mut conn)
            .unwrap();
    assert_eq!(status_id, "status-review");
    assert!(assigned_to_me);
    assert_eq!(key.as_deref(), Some("YATT-42"));

    let mut reassigned = issue.clone();
    reassigned.assignee_id = Some("acc-anna".to_string());
    reassigned.assignee_name = Some("Anna".to_string());
    let res2 = reconcile_jira_issues(&mut conn, &jp, &[], std::slice::from_ref(&reassigned))
        .expect("reassigned jira issue");
    assert_eq!(res2.updated_todos, 1);

    let (assigned_after, assignee_after): (bool, Option<String>) = todos::table
        .filter(todos::id.eq(&todo_id))
        .select((todos::external_assigned_to_me, todos::external_assignee_name))
        .first(&mut conn)
        .unwrap();
    assert!(!assigned_after);
    assert_eq!(assignee_after.as_deref(), Some("Anna"));

    let mut closed = reassigned.clone();
    closed.status_name = "Done".to_string();
    closed.status_category = "done".to_string();
    let res3 = reconcile_jira_issues(&mut conn, &jp, &[], std::slice::from_ref(&closed))
        .expect("closed jira issue");
    assert_eq!(res3.closed_todos, 1);

    let status_done: String = todos::table
        .filter(todos::id.eq(&todo_id))
        .select(todos::status_id)
        .first(&mut conn)
        .unwrap();
    assert_eq!(status_done, "status-done");

    let mut reopened = closed.clone();
    reopened.status_name = "To Do".to_string();
    reopened.status_category = "new".to_string();
    let res4 = reconcile_jira_issues(&mut conn, &jp, std::slice::from_ref(&reopened), &[])
        .expect("reopened jira issue");
    assert_eq!(res4.reopened_todos, 1);

    let status_reopened: String = todos::table
        .filter(todos::id.eq(&todo_id))
        .select(todos::status_id)
        .first(&mut conn)
        .unwrap();
    assert_eq!(status_reopened, "status-todo");
}
