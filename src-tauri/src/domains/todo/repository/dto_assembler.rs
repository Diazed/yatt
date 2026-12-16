use diesel::SqliteConnection;
use crate::error::AppError;
use super::super::models::{parse_json_string_vec, Todo, TodoDto};
use super::dto_queries::load_todo_dto_relations;
use super::todo::get_todo_by_id;

pub fn get_todo_dto(conn: &mut SqliteConnection, id: &str) -> Result<TodoDto, AppError> {
    let todo = get_todo_by_id(conn, id)?;
    let mut dtos = assemble_todo_dtos(conn, vec![todo])?;
    dtos.pop()
        .ok_or_else(|| AppError::new("ERR_INTERNAL_SERVER_ERROR"))
}

pub fn assemble_todo_dtos(
    conn: &mut SqliteConnection,
    todos_list: Vec<Todo>,
) -> Result<Vec<TodoDto>, AppError> {
    if todos_list.is_empty() {
        return Ok(Vec::new());
    }

    let rel = load_todo_dto_relations(conn, &todos_list)?;

    let dtos = todos_list
        .into_iter()
        .map(|todo| {
            let status = rel.statuses.iter().find(|s| s.id == todo.status_id);
            let activity = todo
                .activity_id
                .as_ref()
                .and_then(|aid| rel.activities.iter().find(|a| &a.id == aid));
            let effective_project_id = todo
                .project_id
                .as_deref()
                .or_else(|| activity.map(|a| a.project_id.as_str()));
            let project_name = effective_project_id
                .and_then(|pid| rel.projects.iter().find(|p| p.id == pid))
                .map(|p| p.name.clone());

            let gitlab_repo_path = todo
                .gitlab_repo_id
                .as_ref()
                .and_then(|rid| rel.gitlab_repos.iter().find(|(id, _)| id == rid))
                .map(|(_, path)| path.clone());
            let jira_project_key = todo
                .jira_project_id
                .as_ref()
                .and_then(|jid| rel.jira_projects.iter().find(|(id, _)| id == jid))
                .map(|(_, key)| key.clone());

            let checklist_items = rel
                .checklist_items
                .iter()
                .filter(|item| item.todo_id == todo.id)
                .cloned()
                .collect();
            let todo_tags_vec = rel
                .todo_tags
                .iter()
                .filter(|(tid, _)| tid == &todo.id)
                .map(|(_, tag)| tag.clone())
                .collect();

            let tracked_seconds = rel.tracked_map.get(&todo.id).copied().unwrap_or(0);
            let is_timer_running = rel.active_todo_id.as_deref() == Some(todo.id.as_str());

            TodoDto {
                id: todo.id,
                project_id: todo.project_id,
                project_name,
                activity_id: todo.activity_id,
                activity_name: activity.map(|a| a.name.clone()),
                activity_color: activity.and_then(|a| a.color.clone()),
                status_id: todo.status_id,
                status_name: status
                    .map(|s| s.name.clone())
                    .unwrap_or_else(|| "Unknown".to_string()),
                status_color: status.and_then(|s| s.color.clone()),
                status_system_role: status.and_then(|s| s.system_role.clone()),
                title: todo.title,
                description: todo.description,
                priority: todo.priority,
                due_date: todo.due_date,
                sort_order: todo.sort_order,
                gitlab_repo_id: todo.gitlab_repo_id,
                gitlab_repo_path,
                gitlab_issue_id: todo.gitlab_issue_id,
                gitlab_iid: todo.gitlab_iid,
                gitlab_url: todo.gitlab_url,
                gitlab_state: todo.gitlab_state,
                gitlab_labels: parse_json_string_vec(todo.gitlab_labels_json.as_deref()),
                gitlab_item_type: todo.gitlab_item_type,
                gitlab_confidential: todo.gitlab_confidential,
                jira_project_id: todo.jira_project_id,
                jira_project_key,
                jira_issue_id: todo.jira_issue_id,
                jira_issue_key: todo.jira_issue_key,
                jira_url: todo.jira_url,
                jira_state: todo.jira_state,
                jira_status_category: todo.jira_status_category,
                jira_labels: parse_json_string_vec(todo.jira_labels_json.as_deref()),
                external_assigned_to_me: todo.external_assigned_to_me,
                external_assignee_name: todo.external_assignee_name,
                local_completed_while_gitlab_open: todo.local_completed_while_gitlab_open,
                checklist_items,
                tags: todo_tags_vec,
                tracked_seconds,
                estimated_seconds: todo.estimated_seconds,
                external_logged_seconds: todo.external_logged_seconds,
                external_updated_at: todo.external_updated_at,
                external_comment_count: todo.external_comment_count,
                has_unread_updates: todo.has_unread_updates,
                unread_reason: todo.unread_reason,
                is_timer_running,
                created_at: todo.created_at,
                updated_at: todo.updated_at,
            }
        })
        .collect();

    Ok(dtos)
}
