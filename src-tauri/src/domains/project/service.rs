use uuid::Uuid;
use crate::db;
use crate::error::AppError;
use super::models::Project;
use super::repository;

pub fn get_projects() -> Result<Vec<Project>, AppError> {
    let mut conn = db::establish_connection();
    repository::get_projects(&mut conn)
}

pub fn create_project(name: String, icon: Option<String>) -> Result<Project, AppError> {
    let mut conn = db::establish_connection();
    let new_project = Project {
        id: Uuid::new_v4().to_string(),
        name,
        icon,
    };
    repository::create_project(&mut conn, new_project)
}

pub fn update_project(id: String, name: String, icon: Option<String>) -> Result<Project, AppError> {
    let mut conn = db::establish_connection();
    repository::update_project(&mut conn, &id, &name, icon.as_deref())
}

pub fn delete_project(id: String) -> Result<(), AppError> {
    let mut conn = db::establish_connection();
    repository::delete_project(&mut conn, &id)
}
