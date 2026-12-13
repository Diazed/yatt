use std::collections::HashMap;
use diesel::prelude::*;
use crate::domains::activity::models::Activity;
use crate::domains::project::models::Project;
use crate::domains::tag::models::Tag;
use crate::error::AppError;
use crate::schema::{
    activities, gitlab_repos, jira_projects, projects, tags, todo_checklist_items, todo_statuses,
    todo_tags,
};
use super::super::models::{Todo, TodoChecklistItem, TodoStatus};

pub(super) struct TodoDtoRelations {
    pub statuses: Vec<TodoStatus>,
    pub activities: Vec<Activity>,
    pub projects: Vec<Project>,
    pub gitlab_repos: Vec<(String, String)>,
    pub jira_projects: Vec<(String, String)>,
    pub checklist_items: Vec<TodoChecklistItem>,
    pub todo_tags: Vec<(String, Tag)>,
    pub tracked_map: HashMap<String, i64>,
    pub active_todo_id: Option<String>,
}

pub(super) fn load_todo_dto_relations(
    conn: &mut SqliteConnection,
    todos_list: &[Todo],
) -> Result<TodoDtoRelations, AppError> {
    let todo_ids: Vec<String> = todos_list.iter().map(|t| t.id.clone()).collect();
    let status_ids: Vec<String> = todos_list.iter().map(|t| t.status_id.clone()).collect();
    let activity_ids: Vec<String> = todos_list.iter().filter_map(|t| t.activity_id.clone()).collect();
    let gitlab_repo_ids: Vec<String> = todos_list.iter().filter_map(|t| t.gitlab_repo_id.clone()).collect();
    let jira_project_ids: Vec<String> = todos_list.iter().filter_map(|t| t.jira_project_id.clone()).collect();

    let statuses = todo_statuses::table
        .filter(todo_statuses::id.eq_any(&status_ids))
        .select(TodoStatus::as_select())
        .load::<TodoStatus>(conn)?;

    let related_activities = if activity_ids.is_empty() {
        Vec::new()
    } else {
        activities::table
            .filter(activities::id.eq_any(&activity_ids))
            .select(Activity::as_select())
            .load::<Activity>(conn)?
    };

    let mut project_ids: Vec<String> = todos_list.iter().filter_map(|t| t.project_id.clone()).collect();
    for act in &related_activities {
        project_ids.push(act.project_id.clone());
    }

    let related_projects = if project_ids.is_empty() {
        Vec::new()
    } else {
        projects::table
            .filter(projects::id.eq_any(&project_ids))
            .select(Project::as_select())
            .load::<Project>(conn)?
    };

    let related_repos = if gitlab_repo_ids.is_empty() {
        Vec::new()
    } else {
        gitlab_repos::table
            .filter(gitlab_repos::id.eq_any(&gitlab_repo_ids))
            .select((gitlab_repos::id, gitlab_repos::path_with_namespace))
            .load::<(String, String)>(conn)?
    };

    let related_jira_projects = if jira_project_ids.is_empty() {
        Vec::new()
    } else {
        jira_projects::table
            .filter(jira_projects::id.eq_any(&jira_project_ids))
            .select((jira_projects::id, jira_projects::jira_project_key))
            .load::<(String, String)>(conn)?
    };

    let checklist_items = todo_checklist_items::table
        .filter(todo_checklist_items::todo_id.eq_any(&todo_ids))
        .order((todo_checklist_items::sort_order.asc(), todo_checklist_items::id.asc()))
        .select(TodoChecklistItem::as_select())
        .load::<TodoChecklistItem>(conn)?;

    let todo_tags = todo_tags::table
        .inner_join(tags::table)
        .filter(todo_tags::todo_id.eq_any(&todo_ids))
        .order(tags::name.asc())
        .select((todo_tags::todo_id, Tag::as_select()))
        .load::<(String, Tag)>(conn)?;

    let tracked_map =
        crate::domains::time_tracking::service::calculate_tracked_seconds_for_todos(conn, &todo_ids)
            .map_err(|_| AppError::new("ERR_INTERNAL_SERVER_ERROR"))?;

    let active_todo_id = crate::domains::time_tracking::repository::get_active_time_entry(conn)?
        .and_then(|e| e.todo_id);

    Ok(TodoDtoRelations {
        statuses,
        activities: related_activities,
        projects: related_projects,
        gitlab_repos: related_repos,
        jira_projects: related_jira_projects,
        checklist_items,
        todo_tags,
        tracked_map,
        active_todo_id,
    })
}
