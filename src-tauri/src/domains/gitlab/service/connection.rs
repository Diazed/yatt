use chrono::{Timelike, Utc};
use uuid::Uuid;
use crate::db;
use crate::error::AppError;
use super::super::models::{
    GitLabConnection, GitLabConnectionDto, GitLabRemoteProjectDto, GitLabUserTestDto,
};
use super::super::{client, keyring_store, repository};

fn to_connection_dto(connection: GitLabConnection) -> GitLabConnectionDto {
    let has_token = keyring_store::has_token(&connection.id);
    GitLabConnectionDto {
        id: connection.id,
        name: connection.name,
        base_url: connection.base_url,
        username: connection.username,
        gitlab_user_id: connection.gitlab_user_id,
        has_token,
        created_at: connection.created_at,
        allow_insecure: connection.allow_insecure,
    }
}

pub fn get_gitlab_connections() -> Result<Vec<GitLabConnectionDto>, AppError> {
    let mut conn = db::establish_connection();
    let connections = repository::get_connections(&mut conn)?;
    Ok(connections.into_iter().map(to_connection_dto).collect())
}

pub async fn test_gitlab_connection(
    base_url: String,
    token: String,
    allow_insecure: bool,
) -> Result<GitLabUserTestDto, AppError> {
    let api_user = client::verify_user(&base_url, &token, allow_insecure).await?;
    Ok(GitLabUserTestDto {
        gitlab_user_id: api_user.id,
        username: api_user.username,
        name: api_user.name,
    })
}

pub async fn create_gitlab_connection(
    name: String,
    base_url: String,
    token: String,
    allow_insecure: bool,
) -> Result<GitLabConnectionDto, AppError> {
    let trimmed_name = name.trim();
    if trimmed_name.is_empty() {
        return Err(AppError::new(
            "Bitte gib einen Namen für die GitLab-Verbindung an.",
        ));
    }

    let normalized_url = client::normalize_base_url(&base_url)?;
    let trimmed_token = token.trim();
    let api_user = client::verify_user(&normalized_url, trimmed_token, allow_insecure).await?;

    let id = Uuid::new_v4().to_string();
    keyring_store::save_token(&id, trimmed_token)?;

    let created_at = Utc::now().naive_utc().with_nanosecond(0).unwrap();
    let new_connection = GitLabConnection {
        id: id.clone(),
        name: trimmed_name.to_string(),
        base_url: normalized_url,
        username: Some(api_user.username),
        gitlab_user_id: Some(api_user.id),
        created_at,
        allow_insecure,
    };

    let mut conn = db::establish_connection();
    match repository::insert_connection(&mut conn, &new_connection) {
        Ok(saved) => Ok(GitLabConnectionDto {
            id: saved.id,
            name: saved.name,
            base_url: saved.base_url,
            username: saved.username,
            gitlab_user_id: saved.gitlab_user_id,
            has_token: true,
            created_at: saved.created_at,
            allow_insecure: saved.allow_insecure,
        }),
        Err(err) => {
            let _ = keyring_store::delete_token(&id);
            Err(err)
        }
    }
}

pub async fn update_gitlab_connection(
    id: String,
    name: String,
    base_url: String,
    token: Option<String>,
    allow_insecure: bool,
) -> Result<GitLabConnectionDto, AppError> {
    let trimmed_name = name.trim();
    if trimmed_name.is_empty() {
        return Err(AppError::new(
            "Bitte gib einen Namen für die GitLab-Verbindung an.",
        ));
    }

    let normalized_url = client::normalize_base_url(&base_url)?;
    {
        let mut conn = db::establish_connection();
        repository::get_connection_by_id(&mut conn, &id)?;
    }

    let new_token = token.as_deref().map(str::trim).filter(|s| !s.is_empty());
    let api_user = if let Some(tok) = new_token {
        let user = client::verify_user(&normalized_url, tok, allow_insecure).await?;
        keyring_store::save_token(&id, tok)?;
        user
    } else {
        let existing_tok = keyring_store::get_token(&id)?;
        client::verify_user(&normalized_url, &existing_tok, allow_insecure).await?
    };

    let mut conn = db::establish_connection();
    let updated = repository::update_connection(
        &mut conn,
        &id,
        trimmed_name,
        &normalized_url,
        Some(&api_user.username),
        Some(api_user.id),
        allow_insecure,
    )?;

    Ok(to_connection_dto(updated))
}

pub fn delete_gitlab_connection(id: String) -> Result<(), AppError> {
    let mut conn = db::establish_connection();
    repository::delete_connection(&mut conn, &id)?;
    keyring_store::delete_token(&id)?;
    Ok(())
}

pub async fn search_gitlab_remote_projects(
    connection_id: String,
    search: Option<String>,
) -> Result<Vec<GitLabRemoteProjectDto>, AppError> {
    let connection = {
        let mut conn = db::establish_connection();
        repository::get_connection_by_id(&mut conn, &connection_id)?
    };
    let token = keyring_store::get_token(&connection.id)?;
    client::search_member_projects(
        &connection.base_url,
        &token,
        connection.allow_insecure,
        search.as_deref(),
    )
    .await
}
