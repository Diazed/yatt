use diesel::prelude::*;
use crate::domains::todo::models::Todo;
use crate::domains::todo::repository;
use crate::domains::todo::service::{
    add_todo_checklist_item_on_conn, create_todo_on_conn, delete_todo_checklist_item_on_conn,
    delete_todo_on_conn, get_todo_on_conn, get_todos_on_conn, move_todo_on_conn,
    update_todo_checklist_item_on_conn,
};
use crate::schema::todos;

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
