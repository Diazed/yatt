use chrono::NaiveDate;
use diesel::prelude::*;
use crate::domains::activity::models::Activity;
use crate::domains::gitlab::models::{GitLabConnection, GitLabRepo};
use crate::domains::gitlab::repository::{
    delete_connection, find_duplicate_repo, get_all_repos, get_connection_by_id, get_connections,
    get_repo_by_id, get_repo_dto_by_id, get_repo_dtos, insert_connection, insert_repo,
    update_connection,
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
    NaiveDate::from_ymd_opt(2026, 1, 15)
        .expect("valid date")
        .and_hms_opt(10, 30, 0)
        .expect("valid time")
}

#[test]
fn gitlab_connection_and_repo_crud_duplicate_detection_dto_enrichment_and_cascade_delete() {
    let mut conn = setup_db();
    let now = fixed_timestamp();

    let connection = GitLabConnection {
        id: "gl-conn-1".to_string(),
        name: "Work GitLab".to_string(),
        base_url: "https://gitlab.example.com".to_string(),
        username: Some("alice".to_string()),
        gitlab_user_id: Some(42),
        created_at: now,
        allow_insecure: false,
    };
    let inserted = insert_connection(&mut conn, &connection).expect("insert connection");
    assert_eq!(inserted.id, "gl-conn-1");
    assert_eq!(inserted.name, "Work GitLab");
    assert!(!inserted.allow_insecure);

    let updated = update_connection(
        &mut conn,
        "gl-conn-1",
        "Work GitLab Updated",
        "https://gitlab.corp.example.com",
        Some("alice.updated"),
        Some(99),
        true,
    )
    .expect("update connection");
    assert_eq!(updated.name, "Work GitLab Updated");
    assert_eq!(updated.base_url, "https://gitlab.corp.example.com");
    assert_eq!(updated.username.as_deref(), Some("alice.updated"));
    assert_eq!(updated.gitlab_user_id, Some(99));
    assert!(updated.allow_insecure);

    let fetched = get_connection_by_id(&mut conn, "gl-conn-1").expect("fetch connection");
    assert_eq!(fetched.name, "Work GitLab Updated");
    assert!(fetched.allow_insecure);
    assert_eq!(get_connections(&mut conn).expect("list connections").len(), 1);

    let missing_err =
        get_connection_by_id(&mut conn, "missing-conn").expect_err("missing connection error");
    assert_eq!(
        missing_err.code,
        "Die gewählte GitLab-Verbindung wurde nicht gefunden."
    );

    diesel::insert_into(projects::table)
        .values(&Project {
            id: "proj-1".to_string(),
            name: "Client Portal".to_string(),
            icon: None,
        })
        .execute(&mut conn)
        .expect("insert project");

    diesel::insert_into(activities::table)
        .values(&Activity {
            id: "act-1".to_string(),
            project_id: "proj-1".to_string(),
            name: "Backend Development".to_string(),
            color: None,
            icon: None,
        })
        .execute(&mut conn)
        .expect("insert activity");

    let repo = GitLabRepo {
        id: "gl-repo-1".to_string(),
        connection_id: "gl-conn-1".to_string(),
        project_id: "proj-1".to_string(),
        default_activity_id: Some("act-1".to_string()),
        gitlab_project_id: 1234,
        path_with_namespace: "org/client-portal".to_string(),
        name: "client-portal".to_string(),
        sync_scope: "assigned_to_me".to_string(),
        label_filter: Some("backend".to_string()),
        last_synced_at: None,
        exclude_label_filter: Some("wontfix".to_string()),
        sync_merge_requests: true,
        mr_sync_scope: "assigned_to_me,reviewer".to_string(),
    };
    let inserted_repo = insert_repo(&mut conn, &repo).expect("insert repo");
    assert_eq!(inserted_repo.id, "gl-repo-1");

    let dup = find_duplicate_repo(&mut conn, "proj-1", "gl-conn-1", 1234)
        .expect("find duplicate repo");
    assert_eq!(dup.as_ref().map(|r| r.id.as_str()), Some("gl-repo-1"));
    assert!(find_duplicate_repo(&mut conn, "proj-1", "gl-conn-1", 9999)
        .expect("query non-duplicate repo")
        .is_none());

    let dtos = get_repo_dtos(&mut conn, Some("proj-1")).expect("get repo dtos");
    assert_eq!(dtos.len(), 1);
    assert_eq!(dtos[0].connection_name, "Work GitLab Updated");
    assert_eq!(dtos[0].project_name.as_deref(), Some("Client Portal"));
    assert_eq!(
        dtos[0].default_activity_name.as_deref(),
        Some("Backend Development")
    );

    let dto_by_id = get_repo_dto_by_id(&mut conn, "gl-repo-1").expect("get repo dto by id");
    assert_eq!(dto_by_id.connection_name, "Work GitLab Updated");
    assert_eq!(dto_by_id.project_name.as_deref(), Some("Client Portal"));
    assert_eq!(
        dto_by_id.default_activity_name.as_deref(),
        Some("Backend Development")
    );

    let todo = Todo {
        id: "todo-1".to_string(),
        project_id: Some("proj-1".to_string()),
        activity_id: Some("act-1".to_string()),
        status_id: "status-todo".to_string(),
        title: "Fix GitLab issue".to_string(),
        description: None,
        priority: None,
        due_date: None,
        sort_order: 0,
        gitlab_repo_id: Some("gl-repo-1".to_string()),
        gitlab_issue_id: Some(501),
        gitlab_iid: Some(12),
        gitlab_url: Some("https://gitlab.corp.example.com/org/client-portal/-/issues/12".to_string()),
        gitlab_state: Some("opened".to_string()),
        gitlab_labels_json: None,
        local_completed_while_gitlab_open: false,
        created_at: now,
        updated_at: now,
        gitlab_item_type: Some("issue".to_string()),
        jira_project_id: None,
        jira_issue_id: None,
        jira_issue_key: None,
        jira_url: None,
        jira_state: None,
        jira_status_category: None,
        jira_labels_json: None,
        external_assigned_to_me: true,
        external_assignee_name: None,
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
        .expect("insert todo referencing gitlab_repo_id");

    delete_connection(&mut conn, "gl-conn-1").expect("cascade delete gitlab connection");

    assert!(get_connections(&mut conn).expect("list connections").is_empty());
    assert!(get_all_repos(&mut conn).expect("list repos").is_empty());
    assert!(get_repo_by_id(&mut conn, "gl-repo-1").is_err());

    let remaining_todo: Todo = todos::table
        .filter(todos::id.eq("todo-1"))
        .select(Todo::as_select())
        .first(&mut conn)
        .expect("todo should remain after ON DELETE SET NULL");
    assert_eq!(remaining_todo.gitlab_repo_id, None);
    assert_eq!(remaining_todo.title, "Fix GitLab issue");
}
