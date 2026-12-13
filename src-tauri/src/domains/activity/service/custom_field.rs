use uuid::Uuid;
use crate::db;
use crate::error::AppError;
use super::super::models::ActivityCustomField;
use super::super::repository;

pub fn add_activity_custom_field(
    activity_id: String,
    field_name: String,
    field_value: String,
) -> Result<ActivityCustomField, AppError> {
    let mut conn = db::establish_connection();
    let new_field = ActivityCustomField {
        id: Uuid::new_v4().to_string(),
        activity_id,
        field_name,
        field_value,
    };
    repository::add_custom_field(&mut conn, new_field)
}

pub fn update_activity_custom_field(
    id: String,
    field_name: String,
    field_value: String,
) -> Result<ActivityCustomField, AppError> {
    let mut conn = db::establish_connection();
    repository::update_custom_field(&mut conn, &id, &field_name, &field_value)
}

pub fn remove_activity_custom_field(id: String) -> Result<(), AppError> {
    let mut conn = db::establish_connection();
    repository::remove_custom_field(&mut conn, &id)
}

pub fn get_activity_custom_fields(
    activity_id: String,
) -> Result<Vec<ActivityCustomField>, AppError> {
    let mut conn = db::establish_connection();
    repository::get_activity_custom_fields(&mut conn, &activity_id)
}

pub fn get_all_custom_field_names() -> Result<Vec<String>, AppError> {
    let mut conn = db::establish_connection();
    repository::get_all_custom_field_names(&mut conn)
}
