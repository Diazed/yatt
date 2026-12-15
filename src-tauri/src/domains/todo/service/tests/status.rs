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
        None,
        None,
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

#[test]
fn mapping_rules_parse_legacy_and_structured_and_update_status() {
    use crate::domains::todo::models::{
        parse_all_mapping_values, parse_auto_apply_values, parse_mapping_rules, StatusMappingRule,
    };
    use crate::domains::todo::service::{
        match_status_for_gitlab_labels, match_status_for_jira_status,
    };

    let legacy_rules = parse_mapping_rules(Some(r#"["Doing","In Progress"]"#));
    assert_eq!(legacy_rules.len(), 2);
    assert!(legacy_rules.iter().all(|r| r.auto_apply));

    let mixed_json = r#"[{"value":"Review","auto_apply":false},{"value":"Doing","auto_apply":true}]"#;
    assert_eq!(parse_auto_apply_values(Some(mixed_json)), vec!["Doing".to_string()]);
    assert_eq!(
        parse_all_mapping_values(Some(mixed_json)),
        vec!["Review".to_string(), "Doing".to_string()]
    );

    let mut conn = setup_in_memory_db();
    let statuses = get_todo_statuses_on_conn(&mut conn).unwrap();
    let updated = update_todo_status_on_conn(
        &mut conn,
        statuses[1].id.clone(),
        statuses[1].name.clone(),
        statuses[1].color.clone(),
        None,
        None,
        Some(vec![StatusMappingRule {
            value: "Triage".to_string(),
            auto_apply: false,
        }]),
        Some(vec![StatusMappingRule {
            value: "In Review".to_string(),
            auto_apply: false,
        }]),
    )
    .unwrap();
    assert_eq!(updated.gitlab_label_rules.len(), 1);
    assert!(!updated.gitlab_label_rules[0].auto_apply);

    let raw_statuses = crate::domains::todo::repository::get_todo_statuses(&mut conn).unwrap();
    assert_eq!(
        match_status_for_gitlab_labels(&raw_statuses, &["Triage".to_string()]),
        Some(updated.id.clone())
    );
    assert_eq!(
        match_status_for_jira_status(&raw_statuses, "In Review"),
        Some(updated.id.clone())
    );
}

#[test]
fn todo_attachments_crud_and_disk_cleanup() {
    use crate::domains::todo::service::{
        delete_todo_attachment_on_conn, delete_todo_on_conn, get_todo_attachment_data_on_conn,
        get_todo_attachments_on_conn, save_todo_attachment_on_conn,
    };

    let mut conn = setup_in_memory_db();
    let todo = create_todo_on_conn(
        &mut conn,
        "With attachment".to_string(),
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
    )
    .unwrap();

    // Invalid MIME rejected
    let err = save_todo_attachment_on_conn(
        &mut conn,
        todo.id.clone(),
        "doc.pdf".to_string(),
        "application/pdf".to_string(),
        "AQID".to_string(),
    );
    assert!(err.is_err());

    // Valid PNG save + read + delete
    let att = save_todo_attachment_on_conn(
        &mut conn,
        todo.id.clone(),
        "shot.png".to_string(),
        "image/png".to_string(),
        "data:image/png;base64,AQID".to_string(),
    )
    .unwrap();
    assert_eq!(att.size_bytes, 3);

    let list = get_todo_attachments_on_conn(&mut conn, &todo.id).unwrap();
    assert_eq!(list.len(), 1);

    let data_url = get_todo_attachment_data_on_conn(&mut conn, &att.id).unwrap();
    assert_eq!(data_url, "data:image/png;base64,AQID");

    delete_todo_attachment_on_conn(&mut conn, &att.id).unwrap();
    assert!(get_todo_attachments_on_conn(&mut conn, &todo.id)
        .unwrap()
        .is_empty());

    // Save another attachment and verify delete_todo_on_conn cleans up disk file
    let att2 = save_todo_attachment_on_conn(
        &mut conn,
        todo.id.clone(),
        "shot2.webp".to_string(),
        "image/webp".to_string(),
        "AQID".to_string(),
    )
    .unwrap();
    let row = crate::domains::todo::repository::get_todo_attachment_by_id(&mut conn, &att2.id)
        .unwrap();
    let path = std::path::PathBuf::from(&row.storage_path);
    assert!(path.exists());

    delete_todo_on_conn(&mut conn, todo.id).unwrap();
    assert!(!path.exists());
}
