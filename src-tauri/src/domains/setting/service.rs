use crate::error::AppError;
use crate::db;
use super::models::Setting;
use super::repository;

pub fn get_settings() -> Result<Vec<Setting>, AppError> {
    let mut conn = db::establish_connection();
    repository::get_settings(&mut conn)
}

pub fn set_setting(key: String, value: String) -> Result<Setting, AppError> {
    let mut conn = db::establish_connection();
    repository::set_setting(&mut conn, &key, &value)
}
