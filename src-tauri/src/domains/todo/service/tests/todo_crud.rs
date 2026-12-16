use diesel::prelude::*;
use crate::domains::tag::models::Tag;
use crate::domains::todo::models::Todo;
use crate::domains::todo::repository;
use crate::domains::todo::service::{
    add_todo_checklist_item_on_conn, create_todo_on_conn, delete_todo_checklist_item_on_conn,
    delete_todo_on_conn, detect_external_update_reason, get_todo_on_conn, get_todos_on_conn,
    mark_todo_read_on_conn, move_todo_on_conn, parse_external_timestamp_utc, same_label_set_json,
    update_todo_checklist_item_on_conn, update_todo_tags_on_conn,
};
use crate::schema::{tags, todos};

use super::{seed_project_and_activity, setup_in_memory_db};

#[test]
fn checklist_crud_and_get_todos_filtering_work_end_to_end() {
    let mut conn = setup_in_memory_db();
    seed_project_and_activity(&mut conn);

    let todo_open = create_todo_on_conn(
        &mut conn,
        "Open Task".to_string(),
        None,
        Some("proj-1".to_string()),
        None,
        None,
        Some("medium".to_string()),
        None,
        None,
        Some(vec!["tag-rust".to_string()]),
        Some(vec!["Step 1".to_string(), "Step 2".to_string()]),
    )
    .unwrap();
    assert_eq!(todo_open.checklist_items.len(), 2);
    assert_eq!(todo_open.checklist_items[0].title, "Step 1");
    assert_eq!(todo_open.checklist_items[1].sort_order, 1);

    let step3 =
        add_todo_checklist_item_on_conn(&mut conn, todo_open.id.clone(), "Step 3".to_string())
            .unwrap();
    assert_eq!(step3.sort_order, 2);

    let updated_step1 = update_todo_checklist_item_on_conn(
        &mut conn,
        todo_open.checklist_items[0].id.clone(),
        Some("Step 1 (updated)".to_string()),
        Some(true),
        None,
    )
    .unwrap();
    assert!(updated_step1.is_checked);
    assert_eq!(updated_step1.title, "Step 1 (updated)");

    delete_todo_checklist_item_on_conn(&mut conn, todo_open.checklist_items[1].id.clone())
        .unwrap();

    let reloaded = get_todo_on_conn(&mut conn, todo_open.id.clone()).unwrap();
    assert_eq!(reloaded.checklist_items.len(), 2);

    let done_status = repository::get_todo_status_by_role(&mut conn, "done").unwrap();
    let todo_done = create_todo_on_conn(
        &mut conn,
        "Done Task".to_string(),
        None, Some("proj-1".to_string()), None, Some(done_status.id),
        None, None, None, None, None,
    )
    .unwrap();

    let only_open =
        get_todos_on_conn(&mut conn, Some("proj-1".to_string()), Some(false)).unwrap();
    assert_eq!(only_open.len(), 1);
    assert_eq!(only_open[0].id, todo_open.id);

    let all_for_proj =
        get_todos_on_conn(&mut conn, Some("proj-1".to_string()), Some(true)).unwrap();
    assert_eq!(all_for_proj.len(), 2);

    delete_todo_on_conn(&mut conn, todo_done.id).unwrap();
    let remaining = get_todos_on_conn(&mut conn, None, None).unwrap();
    assert_eq!(remaining.len(), 1);
}

#[test]
fn move_todo_reorders_within_same_column_and_updates_gitlab_local_done_flag_across_columns() {
    let mut conn = setup_in_memory_db();
    let todo_status = repository::get_todo_status_by_role(&mut conn, "todo").unwrap();
    let done_status = repository::get_todo_status_by_role(&mut conn, "done").unwrap();

    let t1 = create_todo_on_conn(
        &mut conn, "Todo 1".to_string(), None, None, None,
        Some(todo_status.id.clone()), None, None, None, None, None,
    )
    .unwrap();
    let t2 = create_todo_on_conn(
        &mut conn, "Todo 2".to_string(), None, None, None,
        Some(todo_status.id.clone()), None, None, None, None, None,
    )
    .unwrap();
    let t3 = create_todo_on_conn(
        &mut conn, "Todo 3".to_string(), None, None, None,
        Some(todo_status.id.clone()), None, None, None, None, None,
    )
    .unwrap();

    assert_eq!(t1.sort_order, 0);
    assert_eq!(t2.sort_order, 1);
    assert_eq!(t3.sort_order, 2);

    move_todo_on_conn(&mut conn, t3.id.clone(), todo_status.id.clone(), 0).unwrap();
    move_todo_on_conn(&mut conn, t1.id.clone(), todo_status.id.clone(), 2).unwrap();

    let ordered: Vec<Todo> = todos::table
        .filter(todos::status_id.eq(&todo_status.id))
        .order(todos::sort_order.asc())
        .select(Todo::as_select())
        .load(&mut conn)
        .unwrap();
    assert_eq!(
        ordered.iter().map(|t| t.id.as_str()).collect::<Vec<_>>(),
        vec![t3.id.as_str(), t2.id.as_str(), t1.id.as_str()]
    );
    assert_eq!(
        ordered.iter().map(|t| t.sort_order).collect::<Vec<_>>(),
        vec![0, 1, 2]
    );

    diesel::update(todos::table.filter(todos::id.eq(&t2.id)))
        .set((
            todos::gitlab_issue_id.eq(Some(42)),
            todos::gitlab_state.eq(Some("opened")),
        ))
        .execute(&mut conn)
        .unwrap();

    let moved_done =
        move_todo_on_conn(&mut conn, t2.id.clone(), done_status.id.clone(), 0).unwrap();
    assert_eq!(moved_done.status_id, done_status.id);
    assert!(moved_done.local_completed_while_gitlab_open);

    let moved_back =
        move_todo_on_conn(&mut conn, t2.id.clone(), todo_status.id.clone(), 1).unwrap();
    assert_eq!(moved_back.status_id, todo_status.id);
    assert!(!moved_back.local_completed_while_gitlab_open);
}

#[test]
fn detect_external_update_reason_handles_comments_updates_and_initial_baseline() {
    assert_eq!(
        detect_external_update_reason(
            None,
            Some("2026-12-16T10:00:00Z"),
            0,
            0,
            false,
            None,
        ),
        None
    );

    assert_eq!(
        detect_external_update_reason(
            Some("2026-12-16T10:00:00Z"),
            Some("2026-12-16T10:00:00Z"),
            2,
            2,
            false,
            None,
        ),
        None
    );

    assert_eq!(
        detect_external_update_reason(
            Some("2026-12-16T10:00:00Z"),
            Some("2026-12-16T10:05:00Z"),
            2,
            3,
            false,
            None,
        ),
        Some("Neuer Kommentar".to_string())
    );

    assert_eq!(
        detect_external_update_reason(
            Some("2026-12-16T10:00:00Z"),
            Some("2026-12-16T11:00:00Z"),
            2,
            2,
            false,
            None,
        ),
        Some("Ticket aktualisiert".to_string())
    );

    assert_eq!(
        detect_external_update_reason(
            Some("2026-12-16T10:00:00Z"),
            Some("2026-12-16T10:00:00Z"),
            2,
            2,
            true,
            None,
        ),
        Some("Ticket aktualisiert".to_string())
    );

    assert_eq!(
        detect_external_update_reason(
            Some("2026-12-16T10:00:00Z"),
            Some("2026-12-16T11:00:00Z"),
            2,
            2,
            true,
            Some("Neuer Kommentar"),
        ),
        Some("Neuer Kommentar".to_string())
    );

    // Timezone-equivalent timestamps (Z vs +0100 / Jira +0000) must not trigger an update
    assert_eq!(
        detect_external_update_reason(
            Some("2026-12-16T10:00:00Z"),
            Some("2026-12-16T11:00:00+0100"),
            2,
            2,
            false,
            None,
        ),
        None
    );
    assert_eq!(
        detect_external_update_reason(
            Some("2026-12-16T10:00:00.250+0000"),
            Some("2026-12-16T10:00:00Z"),
            2,
            2,
            false,
            None,
        ),
        None
    );
    assert!(parse_external_timestamp_utc("2026-12-16T10:00:00.250+0000").is_some());

    // Minor clock skew (+2s <= 5s) must not trigger an update
    assert_eq!(
        detect_external_update_reason(
            Some("2026-12-16T10:00:00Z"),
            Some("2026-12-16T10:00:02Z"),
            2,
            2,
            false,
            None,
        ),
        None
    );

    // Real advance (+10s > 5s) must trigger an update
    assert_eq!(
        detect_external_update_reason(
            Some("2026-12-16T10:00:00Z"),
            Some("2026-12-16T10:00:10Z"),
            2,
            2,
            false,
            None,
        ),
        Some("Ticket aktualisiert".to_string())
    );

    assert!(same_label_set_json(None, None));
    assert!(same_label_set_json(None, Some("[]")));
    assert!(same_label_set_json(
        Some(r#"["b","a"]"#),
        Some(r#"["a","b"]"#)
    ));
    assert!(!same_label_set_json(
        Some(r#"["a"]"#),
        Some(r#"["b"]"#)
    ));
    assert!(!same_label_set_json(
        Some(r#"["a","a"]"#),
        Some(r#"["a"]"#)
    ));
}

#[test]
fn mark_todo_read_and_update_todo_tags_on_conn() {
    let mut conn = setup_in_memory_db();
    seed_project_and_activity(&mut conn);

    diesel::insert_into(tags::table)
        .values(&Tag {
            id: "tag-vue".to_string(),
            name: "Vue".to_string(),
            color: Some("#10b981".to_string()),
        })
        .execute(&mut conn)
        .unwrap();

    let created = create_todo_on_conn(
        &mut conn,
        "External Ticket".to_string(),
        None,
        Some("proj-1".to_string()),
        Some("act-1".to_string()),
        None,
        None,
        None,
        None,
        Some(vec!["tag-rust".to_string()]),
        None,
    )
    .unwrap();
    assert!(!created.has_unread_updates);
    assert_eq!(created.unread_reason, None);
    assert_eq!(created.external_comment_count, 0);
    assert_eq!(created.tags.len(), 1);
    assert_eq!(created.tags[0].id, "tag-rust");

    diesel::update(todos::table.filter(todos::id.eq(&created.id)))
        .set((
            todos::external_updated_at.eq(Some("2026-12-16T12:00:00Z")),
            todos::external_comment_count.eq(3),
            todos::has_unread_updates.eq(true),
            todos::unread_reason.eq(Some("Neuer Kommentar")),
        ))
        .execute(&mut conn)
        .unwrap();

    let unread = get_todo_on_conn(&mut conn, created.id.clone()).unwrap();
    assert!(unread.has_unread_updates);
    assert_eq!(unread.unread_reason.as_deref(), Some("Neuer Kommentar"));
    assert_eq!(unread.external_comment_count, 3);
    assert_eq!(
        unread.external_updated_at.as_deref(),
        Some("2026-12-16T12:00:00Z")
    );

    let read = mark_todo_read_on_conn(&mut conn, &created.id).unwrap();
    assert!(!read.has_unread_updates);
    assert_eq!(read.unread_reason, None);
    assert_eq!(read.external_comment_count, 3);
    assert_eq!(
        read.external_updated_at.as_deref(),
        Some("2026-12-16T12:00:00Z")
    );

    let retagged = update_todo_tags_on_conn(
        &mut conn,
        &created.id,
        vec!["tag-vue".to_string(), "tag-vue".to_string()],
    )
    .unwrap();
    assert_eq!(retagged.tags.len(), 1);
    assert_eq!(retagged.tags[0].id, "tag-vue");

    assert!(mark_todo_read_on_conn(&mut conn, "non-existent").is_err());
    assert!(update_todo_tags_on_conn(&mut conn, "non-existent", vec![]).is_err());
}
