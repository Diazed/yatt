use crate::domains::todo::service::{
    create_todo_on_conn, create_todo_status_on_conn, delete_todo_status_on_conn, get_todo_on_conn,
    get_todo_statuses_on_conn, reorder_todo_statuses_on_conn, update_todo_status_on_conn,
};

use super::setup_in_memory_db;

#[test]
fn status_management_guards_base_roles_and_moves_todos_on_custom_delete() {
    let mut conn = setup_in_memory_db();

    let initial = get_todo_statuses_on_conn(&mut conn).unwrap();
    assert_eq!(initial.len(), 3);
    assert_eq!(initial[0].system_role.as_deref(), Some("todo"));
    assert_eq!(initial[1].system_role.as_deref(), Some("in_progress"));
    assert_eq!(initial[2].system_role.as_deref(), Some("done"));

    for base in &initial {
        let err = delete_todo_status_on_conn(&mut conn, base.id.clone()).unwrap_err();
        assert_eq!(
            err.code,
            "Basis-Status (Todo, In Arbeit, Erledigt) können nicht gelöscht werden."
        );
    }

    let renamed = update_todo_status_on_conn(
        &mut conn,
        initial[0].id.clone(),
        "Backlog".to_string(),
        Some("#94a3b8".to_string()),
        None,
        None,
    )
    .unwrap();
    assert_eq!(renamed.name, "Backlog");
    assert_eq!(renamed.color.as_deref(), Some("#94a3b8"));
    assert_eq!(renamed.system_role.as_deref(), Some("todo"));

    let review_status = create_todo_status_on_conn(
        &mut conn,
        "Review".to_string(),
        Some("#a855f7".to_string()),
        Some(vec!["A-Review".to_string(), "Another Review Label".to_string()]),
        Some(vec!["In Review".to_string()]),
    )
    .unwrap();
    assert!(review_status.system_role.is_none());
    assert_eq!(
        review_status.gitlab_labels,
        vec!["A-Review".to_string(), "Another Review Label".to_string()]
    );
    assert_eq!(review_status.jira_statuses, vec!["In Review".to_string()]);

    let after_create = get_todo_statuses_on_conn(&mut conn).unwrap();
    assert_eq!(after_create.len(), 4);
    assert_eq!(after_create[2].id, review_status.id);
    assert_eq!(after_create[3].system_role.as_deref(), Some("done"));

    let reversed_ids: Vec<String> = after_create.iter().rev().map(|s| s.id.clone()).collect();
    let reordered = reorder_todo_statuses_on_conn(&mut conn, reversed_ids.clone()).unwrap();
    assert_eq!(
        reordered.iter().map(|s| s.id.clone()).collect::<Vec<_>>(),
        reversed_ids
    );
    assert_eq!(
        reordered.iter().map(|s| s.sort_order).collect::<Vec<_>>(),
        vec![0, 1, 2, 3]
    );

    let todo_in_review = create_todo_on_conn(
        &mut conn,
        "PR Review durchführen".to_string(),
        None, None, None, Some(review_status.id.clone()),
        Some("high".to_string()), None, None, None, None,
    )
    .unwrap();
    assert_eq!(todo_in_review.status_id, review_status.id);

    delete_todo_status_on_conn(&mut conn, review_status.id).unwrap();

    let remaining_statuses = get_todo_statuses_on_conn(&mut conn).unwrap();
    assert_eq!(remaining_statuses.len(), 3);

    let moved_todo = get_todo_on_conn(&mut conn, todo_in_review.id).unwrap();
    assert_eq!(moved_todo.status_system_role.as_deref(), Some("todo"));
    assert_eq!(moved_todo.status_name, "Backlog");
}

#[test]
fn reorder_todo_statuses_persists_new_sort_order() {
    let mut conn = setup_in_memory_db();

    let custom = create_todo_status_on_conn(
        &mut conn,
        "QA".to_string(),
        Some("#06b6d4".to_string()),
        None,
        None,
    )
    .unwrap();

    let statuses = get_todo_statuses_on_conn(&mut conn).unwrap();
    assert_eq!(statuses.len(), 4);
    assert!(statuses.iter().any(|s| s.id == custom.id));

    let reversed_ids: Vec<String> = statuses.iter().rev().map(|s| s.id.clone()).collect();
    let reordered = reorder_todo_statuses_on_conn(&mut conn, reversed_ids.clone()).unwrap();
    assert_eq!(
        reordered.iter().map(|s| s.id.clone()).collect::<Vec<_>>(),
        reversed_ids
    );

    let persisted = get_todo_statuses_on_conn(&mut conn).unwrap();
    assert_eq!(
        persisted.iter().map(|s| s.id.clone()).collect::<Vec<_>>(),
        reversed_ids
    );
    assert_eq!(
        persisted.iter().map(|s| s.sort_order).collect::<Vec<_>>(),
        vec![0, 1, 2, 3]
    );
}
