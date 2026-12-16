use diesel::prelude::*;
use crate::error::AppError;
use crate::schema::jira_connections;
use super::super::models::JiraConnection;

pub fn get_connections(conn: &mut SqliteConnection) -> Result<Vec<JiraConnection>, AppError> {
    jira_connections::table
        .order(jira_connections::created_at.asc())
        .select(JiraConnection::as_select())
        .load(conn)
        .map_err(Into::into)
}

pub fn get_connection_by_id(
    conn: &mut SqliteConnection,
    id: &str,
) -> Result<JiraConnection, AppError> {
    jira_connections::table
        .filter(jira_connections::id.eq(id))
        .select(JiraConnection::as_select())
        .first(conn)
        .map_err(|err| match err {
            diesel::result::Error::NotFound => {
                AppError::new("Die gewählte Jira-Verbindung wurde nicht gefunden.")
            }
            other => other.into(),
        })
}

pub fn insert_connection(
    conn: &mut SqliteConnection,
    new_connection: &JiraConnection,
) -> Result<JiraConnection, AppError> {
    diesel::insert_into(jira_connections::table)
        .values(new_connection)
        .returning(JiraConnection::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

pub struct UpdateJiraConnectionParams<'a> {
    pub id: &'a str,
    pub name: &'a str,
    pub base_url: &'a str,
    pub auth_type: &'a str,
    pub email: Option<&'a str>,
    pub account_id: Option<&'a str>,
    pub display_name: Option<&'a str>,
    pub allow_insecure: bool,
}

pub fn update_connection(
    conn: &mut SqliteConnection,
    params: &UpdateJiraConnectionParams<'_>,
) -> Result<JiraConnection, AppError> {
    diesel::update(jira_connections::table.filter(jira_connections::id.eq(params.id)))
        .set((
            jira_connections::name.eq(params.name),
            jira_connections::base_url.eq(params.base_url),
            jira_connections::auth_type.eq(params.auth_type),
            jira_connections::email.eq(params.email),
            jira_connections::account_id.eq(params.account_id),
            jira_connections::display_name.eq(params.display_name),
            jira_connections::allow_insecure.eq(params.allow_insecure),
        ))
        .returning(JiraConnection::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

pub fn delete_connection(conn: &mut SqliteConnection, id: &str) -> Result<(), AppError> {
    diesel::delete(jira_connections::table.filter(jira_connections::id.eq(id)))
        .execute(conn)
        .map(|_| ())
        .map_err(Into::into)
}
