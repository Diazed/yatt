mod checklist;
mod reconcile_issues;
mod reconcile_mrs;

use diesel::prelude::*;
use crate::db;
use crate::domains::gitlab::models::{GitLabApiIssue, GitLabApiUser, GitLabConnection, GitLabRepo};
use crate::schema::{activities, gitlab_connections, gitlab_repos, projects};
use super::reconcile_db::current_utc_timestamp;

pub(super) fn setup_test_db() -> (SqliteConnection, GitLabRepo) {
    let mut conn = SqliteConnection::establish(":memory:").expect("in-memory sqlite");
    db::configure_connection(&mut conn);
    db::run_migrations(&mut conn);

    let now = current_utc_timestamp();

    diesel::insert_into(projects::table)
        .values((
            projects::id.eq("proj-1"),
            projects::name.eq("Kundenportal"),
            projects::icon.eq(Some("folder")),
        ))
        .execute(&mut conn)
        .expect("insert project");

    diesel::insert_into(activities::table)
        .values((
            activities::id.eq("act-default"),
            activities::project_id.eq("proj-1"),
            activities::name.eq("Entwicklung"),
            activities::color.eq(Some("#3b82f6")),
            activities::icon.eq(None::<String>),
        ))
        .execute(&mut conn)
        .expect("insert default activity");

    diesel::insert_into(activities::table)
        .values((
            activities::id.eq("act-custom"),
            activities::project_id.eq("proj-1"),
            activities::name.eq("Bugfixing"),
            activities::color.eq(Some("#ef4444")),
            activities::icon.eq(None::<String>),
        ))
        .execute(&mut conn)
        .expect("insert custom activity");

    let gitlab_conn = GitLabConnection {
        id: "conn-1".to_string(),
        name: "Firmen GitLab".to_string(),
        base_url: "https://gitlab.example.com".to_string(),
        username: Some("maik".to_string()),
        gitlab_user_id: Some(42),
        created_at: now,
        allow_insecure: false,
    };

    diesel::insert_into(gitlab_connections::table)
        .values(&gitlab_conn)
        .execute(&mut conn)
        .expect("insert gitlab connection");

    let repo = GitLabRepo {
        id: "repo-1".to_string(),
        connection_id: "conn-1".to_string(),
        project_id: "proj-1".to_string(),
        default_activity_id: Some("act-default".to_string()),
        gitlab_project_id: 999,
        path_with_namespace: "team/kundenportal".to_string(),
        name: "Kundenportal".to_string(),
        sync_scope: "assigned_to_me".to_string(),
        label_filter: None,
        last_synced_at: None,
        exclude_label_filter: None,
        sync_merge_requests: false,
        mr_sync_scope: "assigned_to_me,reviewer".to_string(),
    };

    diesel::insert_into(gitlab_repos::table)
        .values(&repo)
        .execute(&mut conn)
        .expect("insert gitlab repo");

    (conn, repo)
}

pub(super) fn me_user() -> GitLabApiUser {
    GitLabApiUser {
        id: 42,
        username: "maik".to_string(),
        name: Some("Maik".to_string()),
    }
}

pub(super) fn other_user() -> GitLabApiUser {
    GitLabApiUser {
        id: 99,
        username: "anna".to_string(),
        name: Some("Anna".to_string()),
    }
}

pub(super) fn sample_issue(
    id: i32,
    iid: i32,
    title: &str,
    description: Option<&str>,
    state: &str,
) -> GitLabApiIssue {
    GitLabApiIssue {
        id,
        iid,
        title: title.to_string(),
        description: description.map(str::to_string),
        state: state.to_string(),
        web_url: format!("https://gitlab.example.com/team/kundenportal/-/issues/{}", iid),
        due_date: Some("2026-12-31".to_string()),
        labels: vec!["backend".to_string(), "prio:high".to_string()],
        assignees: vec![me_user()],
        assignee: Some(me_user()),
        time_stats: None,
        updated_at: None,
        user_notes_count: 0,
        confidential: false,
    }
}
