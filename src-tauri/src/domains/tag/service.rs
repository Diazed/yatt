use crate::error::AppError;
use crate::db;
use uuid::Uuid;
use super::models::Tag;
use super::repository;

pub fn get_tags() -> Result<Vec<Tag>, AppError> {
    let mut conn = db::establish_connection();
    repository::get_tags(&mut conn)
}

pub fn create_tag(name: String, color: Option<String>) -> Result<Tag, AppError> {
    let mut conn = db::establish_connection();
    let new_tag = Tag {
        id: Uuid::new_v4().to_string(),
        name,
        color,
    };
    repository::create_tag(&mut conn, new_tag)
}

pub fn update_tag(id: String, name: String, color: Option<String>) -> Result<Tag, AppError> {
    let mut conn = db::establish_connection();
    repository::update_tag(&mut conn, &id, &name, color.as_deref())
}

pub fn delete_tag(id: String) -> Result<(), AppError> {
    let mut conn = db::establish_connection();
    repository::delete_tag(&mut conn, &id)
}
