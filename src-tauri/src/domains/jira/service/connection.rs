use chrono::{Timelike, Utc};
use uuid::Uuid;
use crate::db;
use crate::error::AppError;
use super::super::models::{
    JiraConnection, JiraConnectionDto, JiraRemoteProjectDto, JiraUserTestDto,
};
use super::super::{client, keyring_store, repository};

fn to_connection_dto(c: JiraConnection) -> JiraConnectionDto {
    let has_token = keyring_store::has_token(&c.id);
    JiraConnectionDto {
        id: c.id,
        name: c.name,
        base_url: c.base_url,
        auth_type: c.auth_type,
        email: c.email,
        account_id: c.account_id,
        display_name: c.display_name,
        has_token,
        created_at: c.created_at,
        allow_insecure: c.allow_insecure,
    }
}

pub(super) fn normalize_optional_text(value: Option<String>) -> Option<String> {
    value.map(|s| s.trim().to_string()).filter(|s| !s.is_empty())
}

fn validate_auth_type(auth_type: &str) -> Result<String, AppError> {
    let trimmed = auth_type.trim();
    if trimmed.is_empty() || trimmed == "cloud" {
        return Ok("cloud".to_string());
    }
    if trimmed == "server_pat" {
        return Ok("server_pat".to_string());
    }
    Err(AppError::new(
        "Ungültiger Jira Auth-Typ. Unterstützt werden 'cloud' und 'server_pat'.",
    ))
}

pub fn get_jira_connections() -> Result<Vec<JiraConnectionDto>, AppError> {
    let mut conn = db::establish_connection();
    let connections = repository::get_connections(&mut conn)?;
    Ok(connections.into_iter().map(to_connection_dto).collect())
}

pub async fn test_jira_connection(
    base_url: String,
    auth_type: String,
    email: Option<String>,
    token: String,
    allow_insecure: bool,
) -> Result<JiraUserTestDto, AppError> {
    let validated_auth = validate_auth_type(&auth_type)?;
    let clean_email = normalize_optional_text(email);
    let api_user = client::verify_user(
        &base_url,
        &validated_auth,
        clean_email.as_deref(),
        &token,
        allow_insecure,
    )
    .await?;
    Ok(JiraUserTestDto {
        account_id: api_user.effective_id().unwrap_or_default(),
        display_name: api_user.display_name,
        email: api_user.email_address,
    })
}

pub async fn create_jira_connection(
    name: String,
    base_url: String,
    auth_type: String,
    email: Option<String>,
    token: String,
    allow_insecure: bool,
) -> Result<JiraConnectionDto, AppError> {
    let trimmed_name = name.trim();
    if trimmed_name.is_empty() {
        return Err(AppError::new(
            "Bitte gib einen Namen für die Jira-Verbindung an.",
        ));
    }

    let validated_auth = validate_auth_type(&auth_type)?;
    let normalized_url = client::normalize_base_url(&base_url)?;
    let clean_email = normalize_optional_text(email);
    let trimmed_token = token.trim();

    let api_user = client::verify_user(
        &normalized_url,
        &validated_auth,
        clean_email.as_deref(),
        trimmed_token,
        allow_insecure,
    )
    .await?;

    let id = Uuid::new_v4().to_string();
    keyring_store::save_token(&id, trimmed_token)?;

    let created_at = Utc::now().naive_utc().with_nanosecond(0).unwrap();
    let new_conn = JiraConnection {
        id: id.clone(),
        name: trimmed_name.to_string(),
        base_url: normalized_url,
        auth_type: validated_auth,
        email: clean_email,
        account_id: api_user.effective_id(),
        display_name: api_user.display_name,
        created_at,
        allow_insecure,
    };

    let mut conn = db::establish_connection();
    match repository::insert_connection(&mut conn, &new_conn) {
        Ok(saved) => Ok(JiraConnectionDto {
            id: saved.id,
            name: saved.name,
            base_url: saved.base_url,
            auth_type: saved.auth_type,
            email: saved.email,
            account_id: saved.account_id,
            display_name: saved.display_name,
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

pub async fn update_jira_connection(
    id: String,
    name: String,
    base_url: String,
    auth_type: String,
    email: Option<String>,
    token: Option<String>,
    allow_insecure: bool,
) -> Result<JiraConnectionDto, AppError> {
    let trimmed_name = name.trim();
    if trimmed_name.is_empty() {
        return Err(AppError::new(
            "Bitte gib einen Namen für die Jira-Verbindung an.",
        ));
    }

    let validated_auth = validate_auth_type(&auth_type)?;
    let normalized_url = client::normalize_base_url(&base_url)?;
    let clean_email = normalize_optional_text(email);

    {
        let mut conn = db::establish_connection();
        repository::get_connection_by_id(&mut conn, &id)?;
    }

    let new_token = token.as_deref().map(str::trim).filter(|s| !s.is_empty());
    let api_user = if let Some(tok) = new_token {
        let user = client::verify_user(
            &normalized_url,
            &validated_auth,
            clean_email.as_deref(),
            tok,
            allow_insecure,
        )
        .await?;
        keyring_store::save_token(&id, tok)?;
        user
    } else {
        let existing_tok = keyring_store::get_token(&id)?;
        client::verify_user(
            &normalized_url,
            &validated_auth,
            clean_email.as_deref(),
            &existing_tok,
            allow_insecure,
        )
        .await?
    };

    let mut conn = db::establish_connection();
    let updated = repository::update_connection(
        &mut conn,
        &repository::UpdateJiraConnectionParams {
            id: &id,
            name: trimmed_name,
            base_url: &normalized_url,
            auth_type: &validated_auth,
            email: clean_email.as_deref(),
            account_id: api_user.effective_id().as_deref(),
            display_name: api_user.display_name.as_deref(),
            allow_insecure,
        },
    )?;

    Ok(to_connection_dto(updated))
}

pub fn delete_jira_connection(id: String) -> Result<(), AppError> {
    let mut conn = db::establish_connection();
    repository::delete_connection(&mut conn, &id)?;
    keyring_store::delete_token(&id)?;
    Ok(())
}

pub async fn search_jira_remote_projects(
    connection_id: String,
    search: Option<String>,
) -> Result<Vec<JiraRemoteProjectDto>, AppError> {
    let connection = {
        let mut conn = db::establish_connection();
        repository::get_connection_by_id(&mut conn, &connection_id)?
    };
    let token = keyring_store::get_token(&connection.id)?;
    client::search_remote_projects(
        &connection.base_url,
        &connection.auth_type,
        connection.email.as_deref(),
        &token,
        connection.allow_insecure,
        search.as_deref(),
    )
    .await
}
