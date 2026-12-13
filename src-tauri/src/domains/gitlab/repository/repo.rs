use diesel::prelude::*;
use crate::error::AppError;
use crate::schema::{activities, gitlab_connections, gitlab_repos, projects, todos};
use super::super::models::{GitLabRepo, GitLabRepoDto};

pub fn get_all_repos(conn: &mut SqliteConnection) -> Result<Vec<GitLabRepo>, AppError> {
    gitlab_repos::table
        .order(gitlab_repos::path_with_namespace.asc())
        .select(GitLabRepo::as_select())
        .load(conn)
        .map_err(Into::into)
}

pub fn get_repo_by_id(conn: &mut SqliteConnection, id: &str) -> Result<GitLabRepo, AppError> {
    gitlab_repos::table
        .filter(gitlab_repos::id.eq(id))
        .select(GitLabRepo::as_select())
        .first(conn)
        .map_err(|err| match err {
            diesel::result::Error::NotFound => {
                AppError::new("Die GitLab-Repository-Verknüpfung wurde nicht gefunden.")
            }
            other => other.into(),
        })
}

pub fn find_duplicate_repo(
    conn: &mut SqliteConnection,
    project_id: &str,
    connection_id: &str,
    gitlab_project_id: i32,
) -> Result<Option<GitLabRepo>, AppError> {
    gitlab_repos::table
        .filter(gitlab_repos::project_id.eq(project_id))
        .filter(gitlab_repos::connection_id.eq(connection_id))
        .filter(gitlab_repos::gitlab_project_id.eq(gitlab_project_id))
        .select(GitLabRepo::as_select())
        .first(conn)
        .optional()
        .map_err(Into::into)
}

pub fn insert_repo(
    conn: &mut SqliteConnection,
    new_repo: &GitLabRepo,
) -> Result<GitLabRepo, AppError> {
    diesel::insert_into(gitlab_repos::table)
        .values(new_repo)
        .returning(GitLabRepo::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

#[allow(clippy::too_many_arguments)]
pub fn update_repo(
    conn: &mut SqliteConnection,
    id: &str,
    default_activity_id: Option<&str>,
    sync_scope: &str,
    label_filter: Option<&str>,
    exclude_label_filter: Option<&str>,
    sync_merge_requests: bool,
    mr_sync_scope: &str,
) -> Result<GitLabRepo, AppError> {
    diesel::update(gitlab_repos::table.filter(gitlab_repos::id.eq(id)))
        .set((
            gitlab_repos::default_activity_id.eq(default_activity_id),
            gitlab_repos::sync_scope.eq(sync_scope),
            gitlab_repos::label_filter.eq(label_filter),
            gitlab_repos::exclude_label_filter.eq(exclude_label_filter),
            gitlab_repos::sync_merge_requests.eq(sync_merge_requests),
            gitlab_repos::mr_sync_scope.eq(mr_sync_scope),
        ))
        .returning(GitLabRepo::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

pub fn delete_repo(conn: &mut SqliteConnection, id: &str) -> Result<(), AppError> {
    diesel::delete(gitlab_repos::table.filter(gitlab_repos::id.eq(id)))
        .execute(conn)
        .map(|_| ())
        .map_err(Into::into)
}

type RepoJoinRow = (GitLabRepo, String, Option<String>, Option<String>);

fn map_repo_join_row(
    (repo, connection_name, project_name, default_activity_name): RepoJoinRow,
) -> GitLabRepoDto {
    GitLabRepoDto {
        id: repo.id,
        connection_id: repo.connection_id,
        connection_name,
        project_id: repo.project_id,
        project_name,
        default_activity_id: repo.default_activity_id,
        default_activity_name,
        gitlab_project_id: repo.gitlab_project_id,
        path_with_namespace: repo.path_with_namespace,
        name: repo.name,
        sync_scope: repo.sync_scope,
        label_filter: repo.label_filter,
        exclude_label_filter: repo.exclude_label_filter,
        sync_merge_requests: repo.sync_merge_requests,
        mr_sync_scope: repo.mr_sync_scope,
        last_synced_at: repo.last_synced_at,
    }
}

pub fn get_repo_dtos(
    conn: &mut SqliteConnection,
    project_id_filter: Option<&str>,
) -> Result<Vec<GitLabRepoDto>, AppError> {
    let mut query = gitlab_repos::table
        .inner_join(gitlab_connections::table)
        .left_join(projects::table)
        .left_join(activities::table)
        .into_boxed();

    if let Some(pid) = project_id_filter.map(str::trim).filter(|s| !s.is_empty()) {
        query = query.filter(gitlab_repos::project_id.eq(pid.to_string()));
    }

    let rows: Vec<RepoJoinRow> = query
        .order(gitlab_repos::path_with_namespace.asc())
        .select((
            GitLabRepo::as_select(),
            gitlab_connections::name,
            projects::name.nullable(),
            activities::name.nullable(),
        ))
        .load(conn)?;

    Ok(rows.into_iter().map(map_repo_join_row).collect())
}

pub fn get_repo_dto_by_id(
    conn: &mut SqliteConnection,
    repo_id: &str,
) -> Result<GitLabRepoDto, AppError> {
    let row: RepoJoinRow = gitlab_repos::table
        .inner_join(gitlab_connections::table)
        .left_join(projects::table)
        .left_join(activities::table)
        .filter(gitlab_repos::id.eq(repo_id))
        .select((
            GitLabRepo::as_select(),
            gitlab_connections::name,
            projects::name.nullable(),
            activities::name.nullable(),
        ))
        .first(conn)?;

    Ok(map_repo_join_row(row))
}

pub fn get_local_open_repo_issues(
    conn: &mut SqliteConnection,
    repo_id: &str,
) -> Result<Vec<(i32, i32)>, AppError> {
    let rows: Vec<(Option<i32>, Option<i32>)> = todos::table
        .filter(todos::gitlab_repo_id.eq(repo_id))
        .filter(
            todos::gitlab_item_type
                .is_null()
                .or(todos::gitlab_item_type.eq("issue")),
        )
        .filter(
            todos::gitlab_state
                .is_null()
                .or(todos::gitlab_state.ne("closed")),
        )
        .select((todos::gitlab_issue_id, todos::gitlab_iid))
        .load(conn)?;

    Ok(rows
        .into_iter()
        .filter_map(|(issue_id, iid)| Some((issue_id?, iid?)))
        .collect())
}

pub fn get_local_open_repo_merge_requests(
    conn: &mut SqliteConnection,
    repo_id: &str,
) -> Result<Vec<(i32, i32)>, AppError> {
    let rows: Vec<(Option<i32>, Option<i32>)> = todos::table
        .filter(todos::gitlab_repo_id.eq(repo_id))
        .filter(todos::gitlab_item_type.eq(Some("merge_request")))
        .filter(
            todos::gitlab_state
                .is_null()
                .or(todos::gitlab_state.eq("opened")),
        )
        .select((todos::gitlab_issue_id, todos::gitlab_iid))
        .load(conn)?;

    Ok(rows
        .into_iter()
        .filter_map(|(mr_id, iid)| Some((mr_id?, iid?)))
        .collect())
}
