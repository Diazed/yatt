use diesel::prelude::*;
use crate::error::AppError;
use crate::schema::gitlab_connections;
use super::super::models::GitLabConnection;

pub fn get_connections(conn: &mut SqliteConnection) -> Result<Vec<GitLabConnection>, AppError> {
    gitlab_connections::table
        .order(gitlab_connections::created_at.asc())
        .select(GitLabConnection::as_select())
        .load(conn)
        .map_err(Into::into)
}

pub fn get_connection_by_id(
    conn: &mut SqliteConnection,
    id: &str,
) -> Result<GitLabConnection, AppError> {
    gitlab_connections::table
        .filter(gitlab_connections::id.eq(id))
        .select(GitLabConnection::as_select())
        .first(conn)
        .map_err(|err| match err {
            diesel::result::Error::NotFound => {
                AppError::new("Die gewählte GitLab-Verbindung wurde nicht gefunden.")
            }
            other => other.into(),
        })
}

pub fn insert_connection(
    conn: &mut SqliteConnection,
    new_connection: &GitLabConnection,
) -> Result<GitLabConnection, AppError> {
    diesel::insert_into(gitlab_connections::table)
        .values(new_connection)
        .returning(GitLabConnection::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

pub fn update_connection(
    conn: &mut SqliteConnection,
    id: &str,
    name: &str,
    base_url: &str,
    username: Option<&str>,
    gitlab_user_id: Option<i32>,
    allow_insecure: bool,
) -> Result<GitLabConnection, AppError> {
    diesel::update(gitlab_connections::table.filter(gitlab_connections::id.eq(id)))
        .set((
            gitlab_connections::name.eq(name),
            gitlab_connections::base_url.eq(base_url),
            gitlab_connections::username.eq(username),
            gitlab_connections::gitlab_user_id.eq(gitlab_user_id),
            gitlab_connections::allow_insecure.eq(allow_insecure),
        ))
        .returning(GitLabConnection::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

pub fn delete_connection(conn: &mut SqliteConnection, id: &str) -> Result<(), AppError> {
    diesel::delete(gitlab_connections::table.filter(gitlab_connections::id.eq(id)))
        .execute(conn)
        .map(|_| ())
        .map_err(Into::into)
}
