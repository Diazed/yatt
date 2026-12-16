use diesel::{Connection, SqliteConnection};
use uuid::Uuid;
use crate::db;
use crate::domains::time_tracking::service::current_time;
use crate::error::AppError;
use super::super::models::{Todo, TodoChecklistItem, TodoDto};
use super::super::repository;
use super::external_mapping::compute_local_completed_while_gitlab_open;
use super::timer::seamlessly_continue_activity_timer_if_running_on_todo;

fn resolve_project_id_for_activity(
    conn: &mut SqliteConnection,
    explicit_project_id: Option<String>,
    activity_id: Option<&str>,
) -> Result<Option<String>, AppError> {
    if explicit_project_id.is_some() {
        return Ok(explicit_project_id);
    }
    if let Some(aid) = activity_id {
        return repository::get_activity_project_id(conn, aid);
    }
    Ok(None)
}

pub fn get_todos_on_conn(
    conn: &mut SqliteConnection,
    project_id: Option<String>,
    include_done: Option<bool>,
) -> Result<Vec<TodoDto>, AppError> {
    let exclude_status_ids = if include_done == Some(false) {
        repository::get_todo_statuses(conn)?
            .into_iter()
            .filter(|s| s.system_role.as_deref() == Some("done"))
            .map(|s| s.id)
            .collect::<Vec<_>>()
    } else {
        Vec::new()
    };

    let todos_list = repository::query_todos(conn, project_id.as_deref(), &exclude_status_ids)?;
    repository::assemble_todo_dtos(conn, todos_list)
}

pub fn get_todos(
    project_id: Option<String>,
    include_done: Option<bool>,
) -> Result<Vec<TodoDto>, AppError> {
    let mut conn = db::establish_connection();
    get_todos_on_conn(&mut conn, project_id, include_done)
}

pub fn get_todo_on_conn(conn: &mut SqliteConnection, id: String) -> Result<TodoDto, AppError> {
    repository::get_todo_dto(conn, &id)
}

pub fn get_todo(id: String) -> Result<TodoDto, AppError> {
    let mut conn = db::establish_connection();
    get_todo_on_conn(&mut conn, id)
}

#[allow(clippy::too_many_arguments)]
pub fn create_todo_on_conn(
    conn: &mut SqliteConnection,
    title: String,
    description: Option<String>,
    project_id: Option<String>,
    activity_id: Option<String>,
    status_id: Option<String>,
    priority: Option<String>,
    due_date: Option<String>,
    estimated_seconds: Option<i32>,
    tag_ids: Option<Vec<String>>,
    checklist_titles: Option<Vec<String>>,
) -> Result<TodoDto, AppError> {
    let created_id = conn.transaction::<String, AppError, _>(|conn| {
        let target_status = match status_id {
            Some(ref sid) => repository::get_todo_status_by_id(conn, sid)?,
            None => {
                let configured = crate::domains::setting::repository::get_setting_value(
                    conn,
                    "todo_default_status_id",
                )
                .map(|v| v.trim().to_string())
                .filter(|id| !id.is_empty())
                .and_then(|id| repository::get_todo_status_by_id(conn, &id).ok());
                match configured {
                    Some(st) => st,
                    None => repository::get_todo_status_by_role(conn, "todo")?,
                }
            }
        };

        let resolved_project_id =
            resolve_project_id_for_activity(conn, project_id, activity_id.as_deref())?;
        let sort_order = repository::next_todo_sort_order_for_status(conn, &target_status.id)?;
        let now = current_time();
        let todo_id = Uuid::new_v4().to_string();

        let new_todo = Todo {
            id: todo_id.clone(),
            project_id: resolved_project_id,
            activity_id,
            status_id: target_status.id,
            title,
            description,
            priority,
            due_date,
            sort_order,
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
            jira_project_id: None,
            jira_issue_id: None,
            jira_issue_key: None,
            jira_url: None,
            jira_state: None,
            jira_status_category: None,
            jira_labels_json: None,
            external_assigned_to_me: true,
            external_assignee_name: None,
            estimated_seconds,
            external_logged_seconds: 0,
            external_updated_at: None,
            external_comment_count: 0,
            has_unread_updates: false,
            unread_reason: None,
            gitlab_confidential: false,
        };
        repository::create_todo(conn, new_todo)?;

        if let Some(tags) = tag_ids {
            repository::replace_todo_tags(conn, &todo_id, &tags)?;
        }

        if let Some(titles) = checklist_titles {
            for (idx, item_title) in titles.into_iter().enumerate() {
                repository::create_checklist_item(
                    conn,
                    TodoChecklistItem {
                        id: Uuid::new_v4().to_string(),
                        todo_id: todo_id.clone(),
                        title: item_title,
                        is_checked: false,
                        sort_order: idx as i32,
                    },
                )?;
            }
        }

        Ok(todo_id)
    })?;

    repository::get_todo_dto(conn, &created_id)
}

#[allow(clippy::too_many_arguments)]
pub fn create_todo(
    title: String,
    description: Option<String>,
    project_id: Option<String>,
    activity_id: Option<String>,
    status_id: Option<String>,
    priority: Option<String>,
    due_date: Option<String>,
    estimated_seconds: Option<i32>,
    tag_ids: Option<Vec<String>>,
    checklist_titles: Option<Vec<String>>,
) -> Result<TodoDto, AppError> {
    let mut conn = db::establish_connection();
    create_todo_on_conn(
        &mut conn, title, description, project_id, activity_id, status_id,
        priority, due_date, estimated_seconds, tag_ids, checklist_titles,
    )
}

#[allow(clippy::too_many_arguments)]
pub fn update_todo_on_conn(
    conn: &mut SqliteConnection,
    id: String,
    title: String,
    description: Option<String>,
    project_id: Option<String>,
    activity_id: Option<String>,
    status_id: String,
    priority: Option<String>,
    due_date: Option<String>,
    estimated_seconds: Option<i32>,
    tag_ids: Vec<String>,
) -> Result<TodoDto, AppError> {
    conn.transaction::<(), AppError, _>(|conn| {
        let existing = repository::get_todo_by_id(conn, &id)?;
        let previous_status = repository::get_todo_status_by_id(conn, &existing.status_id)?;
        let target_status = repository::get_todo_status_by_id(conn, &status_id)?;

        let local_completed_flag = compute_local_completed_while_gitlab_open(
            &existing,
            &previous_status,
            &target_status,
        );
        let resolved_project_id =
            resolve_project_id_for_activity(conn, project_id, activity_id.as_deref())?;
        let now = current_time();

        repository::update_todo_row(
            conn, &id, &title, description.as_deref(), resolved_project_id.as_deref(),
            activity_id.as_deref(), &status_id, priority.as_deref(), due_date.as_deref(),
            estimated_seconds, local_completed_flag, now,
        )?;
        repository::replace_todo_tags(conn, &id, &tag_ids)?;

        if target_status.system_role.as_deref() == Some("done") {
            seamlessly_continue_activity_timer_if_running_on_todo(conn, &id, now)?;
        }

        Ok(())
    })?;

    repository::get_todo_dto(conn, &id)
}

#[allow(clippy::too_many_arguments)]
pub fn update_todo(
    id: String,
    title: String,
    description: Option<String>,
    project_id: Option<String>,
    activity_id: Option<String>,
    status_id: String,
    priority: Option<String>,
    due_date: Option<String>,
    estimated_seconds: Option<i32>,
    tag_ids: Vec<String>,
) -> Result<TodoDto, AppError> {
    let mut conn = db::establish_connection();
    update_todo_on_conn(
        &mut conn, id, title, description, project_id, activity_id,
        status_id, priority, due_date, estimated_seconds, tag_ids,
    )
}

pub fn delete_todo_on_conn(conn: &mut SqliteConnection, id: String) -> Result<(), AppError> {
    if let Ok(attachments) = repository::get_todo_attachments(conn, &id) {
        for att in attachments {
            let path = std::path::PathBuf::from(&att.storage_path);
            if path.exists() {
                let _ = std::fs::remove_file(&path);
            }
        }
    }
    repository::delete_todo_by_id(conn, &id)
}

pub fn delete_todo(id: String) -> Result<(), AppError> {
    let mut conn = db::establish_connection();
    delete_todo_on_conn(&mut conn, id)
}

pub fn mark_todo_read_on_conn(
    conn: &mut SqliteConnection,
    id: &str,
) -> Result<TodoDto, AppError> {
    let _existing = repository::get_todo_by_id(conn, id)?;
    repository::clear_todo_unread_updates(conn, id)?;
    repository::get_todo_dto(conn, id)
}

pub fn mark_todo_read(id: String) -> Result<TodoDto, AppError> {
    let mut conn = db::establish_connection();
    mark_todo_read_on_conn(&mut conn, &id)
}

pub fn update_todo_tags_on_conn(
    conn: &mut SqliteConnection,
    id: &str,
    tag_ids: Vec<String>,
) -> Result<TodoDto, AppError> {
    conn.transaction::<(), AppError, _>(|conn| {
        let _existing = repository::get_todo_by_id(conn, id)?;
        repository::replace_todo_tags(conn, id, &tag_ids)?;
        repository::touch_todo_updated_at(conn, id, current_time())?;
        Ok(())
    })?;
    repository::get_todo_dto(conn, id)
}

pub fn update_todo_tags(id: String, tag_ids: Vec<String>) -> Result<TodoDto, AppError> {
    let mut conn = db::establish_connection();
    update_todo_tags_on_conn(&mut conn, &id, tag_ids)
}
