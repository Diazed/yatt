use diesel::prelude::*;
use crate::domains::gitlab::models::GitLabApiMergeRequest;
use crate::domains::gitlab::sync_service::{reconcile_repo_issues, reconcile_repo_merge_requests};
use crate::schema::{todo_statuses, todos};
use super::{me_user, other_user, sample_issue, setup_test_db};

#[test]
fn maps_column_labels_tracks_assignee_changes_and_syncs_merge_requests() {
    let (mut conn, repo) = setup_test_db();

    diesel::insert_into(todo_statuses::table)
        .values((
            todo_statuses::id.eq("status-review"),
            todo_statuses::name.eq("Review"),
            todo_statuses::color.eq(Some("#a855f7")),
            todo_statuses::sort_order.eq(10),
            todo_statuses::system_role.eq(None::<String>),
            todo_statuses::gitlab_labels_json.eq(Some(r#"["A-Review","Another Review Label"]"#)),
            todo_statuses::jira_statuses_json.eq(None::<String>),
        ))
        .execute(&mut conn)
        .unwrap();

    let mut issue = sample_issue(7001, 55, "Feature X", None, "opened");
    issue.labels = vec!["Another Review Label".to_string()];

    let res1 = reconcile_repo_issues(&mut conn, &repo, std::slice::from_ref(&issue), &[])
        .expect("sync issue with mapped label");
    assert_eq!(res1.created_todos, 1);

    let (todo_id, status_id, assigned_to_me, assignee_name): (
        String, String, bool, Option<String>,
    ) = todos::table
        .filter(todos::gitlab_issue_id.eq(7001))
        .select((
            todos::id,
            todos::status_id,
            todos::external_assigned_to_me,
            todos::external_assignee_name,
        ))
        .first(&mut conn)
        .unwrap();
    assert_eq!(status_id, "status-review");
    assert!(assigned_to_me);
    assert_eq!(assignee_name.as_deref(), Some("Maik"));

    let mut reassigned = issue.clone();
    reassigned.assignees = vec![other_user()];
    reassigned.assignee = Some(other_user());

    let res2 = reconcile_repo_issues(&mut conn, &repo, &[], std::slice::from_ref(&reassigned))
        .expect("reconcile disappeared reassigned issue");
    assert_eq!(res2.updated_todos, 1);

    let (assigned_after, assignee_after, state_after): (bool, Option<String>, Option<String>) =
        todos::table
            .filter(todos::id.eq(&todo_id))
            .select((
                todos::external_assigned_to_me,
                todos::external_assignee_name,
                todos::gitlab_state,
            ))
            .first(&mut conn)
            .unwrap();
    assert!(!assigned_after);
    assert_eq!(assignee_after.as_deref(), Some("Anna"));
    assert_eq!(state_after.as_deref(), Some("opened"));

    let mr = GitLabApiMergeRequest {
        id: 7001,
        iid: 101,
        title: "MR: Feature X umsetzen".to_string(),
        description: Some("Bitte reviewen".to_string()),
        state: "opened".to_string(),
        web_url: "https://gitlab.example.com/team/kundenportal/-/merge_requests/101".to_string(),
        labels: vec!["A-Review".to_string()],
        assignees: vec![other_user()],
        assignee: Some(other_user()),
        reviewers: vec![me_user()],
        author: Some(other_user()),
        time_stats: None,
        updated_at: None,
        user_notes_count: 0,
    };

    let mr_res = reconcile_repo_merge_requests(&mut conn, &repo, std::slice::from_ref(&mr), &[])
        .expect("sync merge request");
    assert_eq!(mr_res.created_todos, 1);

    let (mr_status, mr_type, mr_assigned_to_me): (String, Option<String>, bool) = todos::table
        .filter(todos::gitlab_item_type.eq(Some("merge_request")))
        .select((
            todos::status_id,
            todos::gitlab_item_type,
            todos::external_assigned_to_me,
        ))
        .first(&mut conn)
        .unwrap();
    assert_eq!(mr_status, "status-review");
    assert_eq!(mr_type.as_deref(), Some("merge_request"));
    assert!(mr_assigned_to_me);
}
