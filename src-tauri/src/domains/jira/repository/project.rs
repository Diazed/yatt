use diesel::prelude::*;
use crate::error::AppError;
use crate::schema::{activities, jira_connections, jira_projects, projects, todos};
use super::super::models::{JiraProject, JiraProjectDto};

pub fn get_all_projects(conn: &mut SqliteConnection) -> Result<Vec<JiraProject>, AppError> {
    jira_projects::table
        .order(jira_projects::jira_project_key.asc())
        .select(JiraProject::as_select())
        .load(conn)
        .map_err(Into::into)
}

pub fn get_project_by_id(conn: &mut SqliteConnection, id: &str) -> Result<JiraProject, AppError> {
    jira_projects::table
        .filter(jira_projects::id.eq(id))
        .select(JiraProject::as_select())
        .first(conn)
        .map_err(|err| match err {
            diesel::result::Error::NotFound => {
                AppError::new("Die Jira-Projektverknüpfung wurde nicht gefunden.")
            }
            other => other.into(),
        })
}

pub fn find_duplicate_project(
    conn: &mut SqliteConnection,
    project_id: &str,
    connection_id: &str,
    jira_project_key: &str,
) -> Result<Option<JiraProject>, AppError> {
    jira_projects::table
        .filter(jira_projects::project_id.eq(project_id))
        .filter(jira_projects::connection_id.eq(connection_id))
        .filter(jira_projects::jira_project_key.eq(jira_project_key))
        .select(JiraProject::as_select())
        .first(conn)
        .optional()
        .map_err(Into::into)
}

pub fn insert_project(
    conn: &mut SqliteConnection,
    new_project: &JiraProject,
) -> Result<JiraProject, AppError> {
    diesel::insert_into(jira_projects::table)
        .values(new_project)
        .returning(JiraProject::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

pub fn update_project(
    conn: &mut SqliteConnection,
    id: &str,
    default_activity_id: Option<&str>,
    sync_scope: &str,
    jql_filter: Option<&str>,
) -> Result<JiraProject, AppError> {
    diesel::update(jira_projects::table.filter(jira_projects::id.eq(id)))
        .set((
            jira_projects::default_activity_id.eq(default_activity_id),
            jira_projects::sync_scope.eq(sync_scope),
            jira_projects::jql_filter.eq(jql_filter),
        ))
        .returning(JiraProject::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

pub fn delete_project(conn: &mut SqliteConnection, id: &str) -> Result<(), AppError> {
    diesel::delete(jira_projects::table.filter(jira_projects::id.eq(id)))
        .execute(conn)
        .map(|_| ())
        .map_err(Into::into)
}

type ProjectJoinRow = (JiraProject, String, Option<String>, Option<String>);

fn map_project_join_row(
    (jp, connection_name, project_name, default_activity_name): ProjectJoinRow,
) -> JiraProjectDto {
    JiraProjectDto {
        id: jp.id,
        connection_id: jp.connection_id,
        connection_name,
        project_id: jp.project_id,
        project_name,
        default_activity_id: jp.default_activity_id,
        default_activity_name,
        jira_project_key: jp.jira_project_key,
        name: jp.name,
        sync_scope: jp.sync_scope,
        jql_filter: jp.jql_filter,
        last_synced_at: jp.last_synced_at,
    }
}

pub fn get_project_dtos(
    conn: &mut SqliteConnection,
    project_id_filter: Option<&str>,
) -> Result<Vec<JiraProjectDto>, AppError> {
    let mut query = jira_projects::table
        .inner_join(jira_connections::table)
        .left_join(projects::table)
        .left_join(activities::table)
        .into_boxed();

    if let Some(pid) = project_id_filter.map(str::trim).filter(|s| !s.is_empty()) {
        query = query.filter(jira_projects::project_id.eq(pid.to_string()));
    }

    let rows: Vec<ProjectJoinRow> = query
        .order(jira_projects::jira_project_key.asc())
        .select((
            JiraProject::as_select(),
            jira_connections::name,
            projects::name.nullable(),
            activities::name.nullable(),
        ))
        .load(conn)?;

    Ok(rows.into_iter().map(map_project_join_row).collect())
}

pub fn get_project_dto_by_id(
    conn: &mut SqliteConnection,
    id: &str,
) -> Result<JiraProjectDto, AppError> {
    let row: ProjectJoinRow = jira_projects::table
        .inner_join(jira_connections::table)
        .left_join(projects::table)
        .left_join(activities::table)
        .filter(jira_projects::id.eq(id))
        .select((
            JiraProject::as_select(),
            jira_connections::name,
            projects::name.nullable(),
            activities::name.nullable(),
        ))
        .first(conn)?;

    Ok(map_project_join_row(row))
}

pub fn get_local_open_jira_issues(
    conn: &mut SqliteConnection,
    jira_project_id: &str,
) -> Result<Vec<(String, String)>, AppError> {
    let rows: Vec<(Option<String>, Option<String>)> = todos::table
        .filter(todos::jira_project_id.eq(jira_project_id))
        .filter(
            todos::jira_status_category
                .is_null()
                .or(todos::jira_status_category.ne("done")),
        )
        .select((todos::jira_issue_id, todos::jira_issue_key))
        .load(conn)?;

    Ok(rows
        .into_iter()
        .filter_map(|(issue_id, key)| Some((issue_id?, key?)))
        .collect())
}
