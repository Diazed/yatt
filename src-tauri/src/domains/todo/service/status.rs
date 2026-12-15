use std::collections::HashSet;
use diesel::{Connection, SqliteConnection};
use uuid::Uuid;
use crate::db;
use crate::domains::time_tracking::service::current_time;
use crate::error::AppError;
use super::super::models::{
    normalize_mapping_rules, parse_json_string_vec, StatusMappingRule, TodoStatus, TodoStatusDto,
};
use super::super::repository;
use super::external_mapping::{match_status_for_gitlab_labels, match_status_for_jira_status};

pub fn get_todo_statuses_on_conn(
    conn: &mut SqliteConnection,
) -> Result<Vec<TodoStatusDto>, AppError> {
    let rows = repository::get_todo_statuses(conn)?;
    Ok(rows.into_iter().map(TodoStatusDto::from).collect())
}

pub fn get_todo_statuses() -> Result<Vec<TodoStatusDto>, AppError> {
    let mut conn = db::establish_connection();
    get_todo_statuses_on_conn(&mut conn)
}

pub fn create_todo_status_on_conn(
    conn: &mut SqliteConnection,
    name: String,
    color: Option<String>,
    gitlab_labels: Option<Vec<String>>,
    jira_statuses: Option<Vec<String>>,
    gitlab_label_rules: Option<Vec<StatusMappingRule>>,
    jira_status_rules: Option<Vec<StatusMappingRule>>,
) -> Result<TodoStatusDto, AppError> {
    let created = conn.transaction(|conn| {
        let statuses = repository::get_todo_statuses(conn)?;
        let insert_order = if let Some(done_status) = statuses
            .iter()
            .find(|s| s.system_role.as_deref() == Some("done"))
        {
            let order = done_status.sort_order;
            repository::shift_statuses_from_sort_order(conn, order, 1)?;
            order
        } else {
            statuses
                .iter()
                .map(|s| s.sort_order)
                .max()
                .map(|m| m + 1)
                .unwrap_or(0)
        };

        let new_status = TodoStatus {
            id: Uuid::new_v4().to_string(),
            name,
            color,
            sort_order: insert_order,
            system_role: None,
            gitlab_labels_json: normalize_mapping_rules(gitlab_label_rules, gitlab_labels).flatten(),
            jira_statuses_json: normalize_mapping_rules(jira_status_rules, jira_statuses).flatten(),
        };
        repository::create_todo_status(conn, new_status)
    })?;
    Ok(TodoStatusDto::from(created))
}

pub fn create_todo_status(
    name: String,
    color: Option<String>,
    gitlab_labels: Option<Vec<String>>,
    jira_statuses: Option<Vec<String>>,
    gitlab_label_rules: Option<Vec<StatusMappingRule>>,
    jira_status_rules: Option<Vec<StatusMappingRule>>,
) -> Result<TodoStatusDto, AppError> {
    let mut conn = db::establish_connection();
    create_todo_status_on_conn(
        &mut conn,
        name,
        color,
        gitlab_labels,
        jira_statuses,
        gitlab_label_rules,
        jira_status_rules,
    )
}

pub fn reapply_external_status_mappings_on_conn(
    conn: &mut SqliteConnection,
) -> Result<usize, AppError> {
    let statuses = repository::get_todo_statuses(conn)?;
    let all_todos = repository::query_todos(conn, None, &[])?;
    let now = current_time();
    let mut moved = 0usize;

    for todo in all_todos {
        if todo.local_completed_while_gitlab_open {
            continue;
        }
        let target_status_id = if let Some(ref jira_state) = todo.jira_state {
            match_status_for_jira_status(&statuses, jira_state)
        } else if todo.gitlab_issue_id.is_some()
            && todo.gitlab_state.as_deref() == Some("opened")
        {
            let labels = parse_json_string_vec(todo.gitlab_labels_json.as_deref());
            match_status_for_gitlab_labels(&statuses, &labels)
        } else {
            None
        };

        if let Some(target_id) = target_status_id {
            if target_id != todo.status_id {
                let sort_order = repository::next_todo_sort_order_for_status(conn, &target_id)?;
                repository::update_todo_placement(
                    conn,
                    &todo.id,
                    &target_id,
                    sort_order,
                    todo.local_completed_while_gitlab_open,
                    now,
                )?;
                moved += 1;
            }
        }
    }

    Ok(moved)
}

#[allow(clippy::too_many_arguments)]
pub fn update_todo_status_on_conn(
    conn: &mut SqliteConnection,
    id: String,
    name: String,
    color: Option<String>,
    gitlab_labels: Option<Vec<String>>,
    jira_statuses: Option<Vec<String>>,
    gitlab_label_rules: Option<Vec<StatusMappingRule>>,
    jira_status_rules: Option<Vec<StatusMappingRule>>,
) -> Result<TodoStatusDto, AppError> {
    let existing = repository::get_todo_status_by_id(conn, &id)?;
    let has_mapping_update = gitlab_labels.is_some()
        || jira_statuses.is_some()
        || gitlab_label_rules.is_some()
        || jira_status_rules.is_some();
    let gitlab_json = normalize_mapping_rules(gitlab_label_rules, gitlab_labels)
        .unwrap_or(existing.gitlab_labels_json);
    let jira_json = normalize_mapping_rules(jira_status_rules, jira_statuses)
        .unwrap_or(existing.jira_statuses_json);
    let updated = repository::update_todo_status(
        conn,
        &id,
        &name,
        color.as_deref(),
        gitlab_json.as_deref(),
        jira_json.as_deref(),
    )?;
    if has_mapping_update {
        let _ = reapply_external_status_mappings_on_conn(conn)?;
    }
    Ok(TodoStatusDto::from(updated))
}

#[allow(clippy::too_many_arguments)]
pub fn update_todo_status(
    id: String,
    name: String,
    color: Option<String>,
    gitlab_labels: Option<Vec<String>>,
    jira_statuses: Option<Vec<String>>,
    gitlab_label_rules: Option<Vec<StatusMappingRule>>,
    jira_status_rules: Option<Vec<StatusMappingRule>>,
) -> Result<TodoStatusDto, AppError> {
    let mut conn = db::establish_connection();
    update_todo_status_on_conn(
        &mut conn,
        id,
        name,
        color,
        gitlab_labels,
        jira_statuses,
        gitlab_label_rules,
        jira_status_rules,
    )
}

pub fn reorder_todo_statuses_on_conn(
    conn: &mut SqliteConnection,
    status_ids: Vec<String>,
) -> Result<Vec<TodoStatusDto>, AppError> {
    let rows = conn.transaction(|conn| {
        let existing = repository::get_todo_statuses(conn)?;
        let mut seen = HashSet::new();
        let mut next_order: i32 = 0;

        for status_id in &status_ids {
            if seen.insert(status_id.clone()) {
                repository::set_todo_status_sort_order(conn, status_id, next_order)?;
                next_order += 1;
            }
        }

        for status in existing {
            if !seen.contains(&status.id) {
                repository::set_todo_status_sort_order(conn, &status.id, next_order)?;
                next_order += 1;
            }
        }

        repository::get_todo_statuses(conn)
    })?;
    Ok(rows.into_iter().map(TodoStatusDto::from).collect())
}

pub fn reorder_todo_statuses(status_ids: Vec<String>) -> Result<Vec<TodoStatusDto>, AppError> {
    let mut conn = db::establish_connection();
    reorder_todo_statuses_on_conn(&mut conn, status_ids)
}

pub fn delete_todo_status_on_conn(conn: &mut SqliteConnection, id: String) -> Result<(), AppError> {
    let status = repository::get_todo_status_by_id(conn, &id)?;
    if status.system_role.is_some() {
        return Err(AppError::new(
            "Basis-Status (Todo, In Arbeit, Erledigt) können nicht gelöscht werden.",
        ));
    }

    conn.transaction(|conn| {
        let fallback_todo = repository::get_todo_status_by_role(conn, "todo")?;
        let now = current_time();
        repository::move_all_todos_from_status_to_status(
            conn,
            &id,
            &fallback_todo.id,
            false,
            now,
        )?;
        repository::delete_todo_status_by_id(conn, &id)?;
        Ok(())
    })
}

pub fn delete_todo_status(id: String) -> Result<(), AppError> {
    let mut conn = db::establish_connection();
    delete_todo_status_on_conn(&mut conn, id)
}
