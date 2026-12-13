use diesel::prelude::*;
use crate::error::AppError;
use crate::schema::projects;
use super::models::Project;

#[cfg(test)]
mod tests;

pub fn get_projects(conn: &mut SqliteConnection) -> Result<Vec<Project>, AppError> {
    projects::table
        .select(Project::as_select())
        .load(conn)
        .map_err(Into::into)
}

pub fn create_project(
    conn: &mut SqliteConnection,
    new_project: Project,
) -> Result<Project, AppError> {
    diesel::insert_into(projects::table)
        .values(&new_project)
        .returning(Project::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

pub fn update_project(
    conn: &mut SqliteConnection,
    id: &str,
    name: &str,
    icon: Option<&str>,
) -> Result<Project, AppError> {
    diesel::update(projects::table.filter(projects::id.eq(id)))
        .set((projects::name.eq(name), projects::icon.eq(icon)))
        .returning(Project::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

pub fn delete_project(conn: &mut SqliteConnection, id: &str) -> Result<(), AppError> {
    diesel::delete(projects::table.filter(projects::id.eq(id)))
        .execute(conn)
        .map(|_| ())
        .map_err(Into::into)
}
