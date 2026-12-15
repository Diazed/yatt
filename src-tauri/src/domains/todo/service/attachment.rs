use std::fs;
use std::path::PathBuf;
use base64::{engine::general_purpose::STANDARD, Engine as _};
use diesel::SqliteConnection;
use uuid::Uuid;
use crate::db;
use crate::domains::time_tracking::service::current_time;
use crate::error::AppError;
use super::super::models::{TodoAttachment, TodoAttachmentDto};
use super::super::repository;

const MAX_ATTACHMENT_BYTES: usize = 10 * 1024 * 1024; // 10 MB

fn extension_for_mime(mime: &str) -> Option<&'static str> {
    match mime.trim().to_ascii_lowercase().as_str() {
        "image/png" => Some("png"),
        "image/jpeg" | "image/jpg" => Some("jpg"),
        "image/webp" => Some("webp"),
        "image/gif" => Some("gif"),
        _ => None,
    }
}

fn strip_data_url_prefix(data_base64: &str) -> &str {
    if let Some(rest) = data_base64.strip_prefix("data:") {
        if let Some((_, b64)) = rest.split_once(";base64,") {
            return b64;
        }
    }
    data_base64
}

pub fn save_todo_attachment_on_conn(
    conn: &mut SqliteConnection,
    todo_id: String,
    file_name: String,
    mime_type: String,
    data_base64: String,
) -> Result<TodoAttachmentDto, AppError> {
    let ext = extension_for_mime(&mime_type).ok_or_else(|| {
        AppError::new(&format!(
            "Unsupported attachment MIME type '{}'. Allowed: image/png, image/jpeg, image/webp, image/gif.",
            mime_type
        ))
    })?;

    // Ensure todo exists
    let _ = repository::get_todo_by_id(conn, &todo_id)?;

    let raw_b64 = strip_data_url_prefix(data_base64.trim());
    let bytes = STANDARD
        .decode(raw_b64)
        .map_err(|e| AppError::new(&format!("Invalid base64 attachment data: {}", e)))?;

    if bytes.len() > MAX_ATTACHMENT_BYTES {
        return Err(AppError::new(&format!(
            "Attachment exceeds maximum size of {} bytes.",
            MAX_ATTACHMENT_BYTES
        )));
    }

    let id = Uuid::new_v4().to_string();
    let stored_name = format!("{}.{}", id, ext);
    let dir = db::attachments_dir();
    let file_path = dir.join(&stored_name);

    fs::write(&file_path, &bytes)
        .map_err(|e| AppError::new(&format!("Failed to write attachment file: {}", e)))?;

    let item = TodoAttachment {
        id,
        todo_id,
        file_name,
        mime_type: mime_type.trim().to_ascii_lowercase(),
        size_bytes: bytes.len() as i32,
        storage_path: file_path.to_string_lossy().to_string(),
        created_at: current_time(),
    };

    let created = repository::create_todo_attachment(conn, item)?;
    Ok(TodoAttachmentDto::from(created))
}

pub fn save_todo_attachment(
    todo_id: String,
    file_name: String,
    mime_type: String,
    data_base64: String,
) -> Result<TodoAttachmentDto, AppError> {
    let mut conn = db::establish_connection();
    save_todo_attachment_on_conn(&mut conn, todo_id, file_name, mime_type, data_base64)
}

pub fn get_todo_attachments_on_conn(
    conn: &mut SqliteConnection,
    todo_id: &str,
) -> Result<Vec<TodoAttachmentDto>, AppError> {
    let rows = repository::get_todo_attachments(conn, todo_id)?;
    Ok(rows.into_iter().map(TodoAttachmentDto::from).collect())
}

pub fn get_todo_attachments(todo_id: String) -> Result<Vec<TodoAttachmentDto>, AppError> {
    let mut conn = db::establish_connection();
    get_todo_attachments_on_conn(&mut conn, &todo_id)
}

pub fn get_todo_attachment_data_on_conn(
    conn: &mut SqliteConnection,
    id: &str,
) -> Result<String, AppError> {
    let att = repository::get_todo_attachment_by_id(conn, id)?;
    let bytes = fs::read(PathBuf::from(&att.storage_path))
        .map_err(|e| AppError::new(&format!("Failed to read attachment file: {}", e)))?;
    let encoded = STANDARD.encode(&bytes);
    Ok(format!("data:{};base64,{}", att.mime_type, encoded))
}

pub fn get_todo_attachment_data(id: String) -> Result<String, AppError> {
    let mut conn = db::establish_connection();
    get_todo_attachment_data_on_conn(&mut conn, &id)
}

pub fn delete_todo_attachment_on_conn(
    conn: &mut SqliteConnection,
    id: &str,
) -> Result<(), AppError> {
    let att = repository::get_todo_attachment_by_id(conn, id)?;
    let path = PathBuf::from(&att.storage_path);
    if path.exists() {
        let _ = fs::remove_file(&path);
    }
    repository::delete_todo_attachment_by_id(conn, id)
}

pub fn delete_todo_attachment(id: String) -> Result<(), AppError> {
    let mut conn = db::establish_connection();
    delete_todo_attachment_on_conn(&mut conn, &id)
}
