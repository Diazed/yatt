use chrono::NaiveDate;
use diesel::prelude::*;
use crate::domains::activity::models::Activity;
use crate::domains::jira::models::{JiraConnection, JiraProject};
use crate::domains::jira::repository::{
    delete_connection, find_duplicate_project, get_all_projects, get_connection_by_id,
    get_connections, get_project_by_id, get_project_dto_by_id, get_project_dtos, insert_connection,
    insert_project, update_connection, UpdateJiraConnectionParams,
};
use crate::domains::project::models::Project;
use crate::domains::todo::models::Todo;
use crate::schema::{activities, projects, todos};

fn setup_db() -> SqliteConnection {
    let mut conn = SqliteConnection::establish(":memory:").expect("in-memory sqlite");
    crate::db::configure_connection(&mut conn);
    crate::db::run_migrations(&mut conn);
    conn
}

fn fixed_timestamp() -> chrono::NaiveDateTime {
    NaiveDate::from_ymd_opt(2026, 2, 10)
        .expect("valid date")
        .and_hms_opt(9, 15, 0)
        .expect("valid time")
}

#[test]
fn jira_connection_and_project_crud_duplicate_detection_dto_enrichment_and_cascade_delete() {
    let mut conn = setup_db();
    let now = fixed_timestamp();

    let connection = JiraConnection {
        id: "jira-conn-1".to_string(),
        name: "Company Jira".to_string(),
        base_url: "https://example.atlassian.net".to_string(),
        auth_type: "cloud".to_string(),
        email: Some("bob@example.com".to_string()),
        account_id: Some("acc-123".to_string()),
        display_name: Some("Bob".to_string()),
        created_at: now,
        allow_insecure: false,
    };
    let inserted = insert_connection(&mut conn, &connection).expect("insert jira connection");
    assert_eq!(inserted.id, "jira-conn-1");
    assert_eq!(inserted.name, "Company Jira");
    assert!(!inserted.allow_insecure);

    let updated = update_connection(
        &mut conn,
        &UpdateJiraConnectionParams {
            id: "jira-conn-1",
            name: "Company Jira Server",
            base_url: "https://jira.internal.example.com",
            auth_type: "pat",
            email: Some("bob.internal@example.com"),
            account_id: Some("acc-456"),
            display_name: Some("Bob Builder"),
            allow_insecure: true,
        },
    )
    .expect("update jira connection");
    assert_eq!(updated.name, "Company Jira Server");
    assert_eq!(updated.base_url, "https://jira.internal.example.com");
    assert_eq!(updated.auth_type, "pat");
    assert_eq!(updated.email.as_deref(), Some("bob.internal@example.com"));
    assert_eq!(updated.account_id.as_deref(), Some("acc-456"));
    assert_eq!(updated.display_name.as_deref(), Some("Bob Builder"));
    assert!(updated.allow_insecure);

    let fetched = get_connection_by_id(&mut conn, "jira-conn-1").expect("fetch jira connection");
    assert_eq!(fetched.name, "Company Jira Server");
    assert!(fetched.allow_insecure);
    assert_eq!(get_connections(&mut conn).expect("list jira connections").len(), 1);

    let missing_err = get_connection_by_id(&mut conn, "missing-jira-conn")
        .expect_err("missing jira connection error");
    assert_eq!(
        missing_err.code,
        "Die gewählte Jira-Verbindung wurde nicht gefunden."
    );

    diesel::insert_into(projects::table)
        .values(&Project {
            id: "proj-1".to_string(),
            name: "Platform Core".to_string(),
            icon: None,
        })
        .execute(&mut conn)
        .expect("insert project");

    diesel::insert_into(activities::table)
        .values(&Activity {
            id: "act-1".to_string(),
            project_id: "proj-1".to_string(),
            name: "Bugfixing".to_string(),
            color: None,
            icon: None,
        })
        .execute(&mut conn)
        .expect("insert activity");

    let jira_project = JiraProject {
        id: "jp-1".to_string(),
        connection_id: "jira-conn-1".to_string(),
        project_id: "proj-1".to_string(),
        default_activity_id: Some("act-1".to_string()),
        jira_project_key: "PLAT".to_string(),
        name: "Platform Board".to_string(),
        sync_scope: "assigned_to_me".to_string(),
        jql_filter: Some("status != Done".to_string()),
        last_synced_at: None,
    };
    let inserted_jp = insert_project(&mut conn, &jira_project).expect("insert jira project");
    assert_eq!(inserted_jp.id, "jp-1");

    let dup = find_duplicate_project(&mut conn, "proj-1", "jira-conn-1", "PLAT")
        .expect("find duplicate jira project");
    assert_eq!(dup.as_ref().map(|p| p.id.as_str()), Some("jp-1"));
    assert!(find_duplicate_project(&mut conn, "proj-1", "jira-conn-1", "OTHER")
        .expect("query non-duplicate jira project")
        .is_none());

    let dtos = get_project_dtos(&mut conn, Some("proj-1")).expect("get jira project dtos");
    assert_eq!(dtos.len(), 1);
    assert_eq!(dtos[0].connection_name, "Company Jira Server");
    assert_eq!(dtos[0].project_name.as_deref(), Some("Platform Core"));
    assert_eq!(dtos[0].default_activity_name.as_deref(), Some("Bugfixing"));

    let dto_by_id = get_project_dto_by_id(&mut conn, "jp-1").expect("get jira project dto by id");
    assert_eq!(dto_by_id.connection_name, "Company Jira Server");

    let todo = Todo {
        id: "todo-jira-1".to_string(),
        project_id: Some("proj-1".to_string()),
        activity_id: Some("act-1".to_string()),
        status_id: "status-todo".to_string(),
        title: "Resolve PLAT-101".to_string(),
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
        local_completed_while_gitlab_open: false,
        created_at: now,
        updated_at: now,
        gitlab_item_type: None,
        jira_project_id: Some("jp-1".to_string()),
        jira_issue_id: Some("10001".to_string()),
        jira_issue_key: Some("PLAT-101".to_string()),
        jira_url: Some("https://jira.internal.example.com/browse/PLAT-101".to_string()),
        jira_state: Some("In Progress".to_string()),
        jira_status_category: Some("indeterminate".to_string()),
        jira_labels_json: None,
        external_assigned_to_me: true,
        external_assignee_name: Some("Bob Builder".to_string()),
        estimated_seconds: None,
        external_logged_seconds: 0,
        external_updated_at: None,
        external_comment_count: 0,
        has_unread_updates: false,
        unread_reason: None,
        gitlab_confidential: false,
    };
    diesel::insert_into(todos::table)
        .values(&todo)
        .execute(&mut conn)
        .expect("insert todo referencing jira_project_id");

    delete_connection(&mut conn, "jira-conn-1").expect("cascade delete jira connection");

    assert!(get_connections(&mut conn).expect("list jira connections").is_empty());
    assert!(get_all_projects(&mut conn).expect("list jira projects").is_empty());
    assert!(get_project_by_id(&mut conn, "jp-1").is_err());

    let remaining_todo: Todo = todos::table
        .filter(todos::id.eq("todo-jira-1"))
        .select(Todo::as_select())
        .first(&mut conn)
        .expect("todo should remain after ON DELETE SET NULL");
    assert_eq!(remaining_todo.jira_project_id, None);
    assert_eq!(remaining_todo.title, "Resolve PLAT-101");
}
