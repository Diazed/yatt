use diesel::{Connection, SqliteConnection};
use uuid::Uuid;
use crate::db;
use crate::error::AppError;
use super::super::models::{Activity, ActivityDto};
use super::super::repository;
use super::dto::map_to_dto;

pub fn get_activities(project_id: String) -> Result<Vec<ActivityDto>, AppError> {
    let mut conn = db::establish_connection();
    let activities_list = repository::get_activities(&mut conn, &project_id)?;
    map_to_dto(&mut conn, activities_list)
}

pub fn get_all_activities() -> Result<Vec<ActivityDto>, AppError> {
    let mut conn = db::establish_connection();
    let activities_list = repository::get_all_activities(&mut conn)?;
    map_to_dto(&mut conn, activities_list)
}

pub fn create_activity(
    project_id: String,
    name: String,
    color: Option<String>,
    icon: Option<String>,
    default_tags: Vec<String>,
) -> Result<Activity, AppError> {
    let mut conn = db::establish_connection();
    let new_activity = Activity {
        id: Uuid::new_v4().to_string(),
        project_id,
        name,
        color,
        icon,
    };
    repository::create_activity(&mut conn, new_activity, default_tags)
}

pub fn update_activity_on_conn(
    conn: &mut SqliteConnection,
    id: &str,
    project_id: Option<&str>,
    name: &str,
    color: Option<&str>,
    icon: Option<&str>,
    new_tags: Vec<String>,
) -> Result<Activity, AppError> {
    conn.transaction(|conn| {
        let activity = repository::update_activity_row(conn, id, project_id, name, color, icon)?;
        let old_tags = repository::get_activity_tag_ids(conn, id)?;

        let added_tags: Vec<String> = new_tags
            .iter()
            .filter(|t| !old_tags.contains(t))
            .cloned()
            .collect();
        let removed_tags: Vec<String> = old_tags
            .iter()
            .filter(|t| !new_tags.contains(t))
            .cloned()
            .collect();

        repository::remove_activity_tags(conn, id, &removed_tags)?;
        repository::insert_activity_tags(conn, id, &added_tags)?;
        sync_retroactive_time_entry_tags(conn, id, &added_tags, &removed_tags)?;

        Ok(activity)
    })
}

fn sync_retroactive_time_entry_tags(
    conn: &mut SqliteConnection,
    activity_id: &str,
    added_tags: &[String],
    removed_tags: &[String],
) -> Result<(), AppError> {
    if added_tags.is_empty() && removed_tags.is_empty() {
        return Ok(());
    }

    let time_entry_ids = repository::get_time_entry_ids_for_activity(conn, activity_id)?;
    if time_entry_ids.is_empty() {
        return Ok(());
    }

    repository::delete_time_entry_tags_for_entries(conn, &time_entry_ids, removed_tags)?;
    repository::insert_missing_time_entry_tags(conn, &time_entry_ids, added_tags)?;
    Ok(())
}

pub fn update_activity(
    id: String,
    project_id: Option<String>,
    name: String,
    color: Option<String>,
    icon: Option<String>,
    default_tags: Vec<String>,
) -> Result<Activity, AppError> {
    let mut conn = db::establish_connection();
    update_activity_on_conn(
        &mut conn,
        &id,
        project_id.as_deref(),
        &name,
        color.as_deref(),
        icon.as_deref(),
        default_tags,
    )
}

pub fn delete_activity(id: String) -> Result<(), AppError> {
    let mut conn = db::establish_connection();
    repository::delete_activity(&mut conn, &id)
}

pub fn get_recently_used_activities(limit: i64) -> Result<Vec<ActivityDto>, AppError> {
    let mut conn = db::establish_connection();
    let activities_list = repository::get_recently_used_activities(&mut conn, limit)?;
    map_to_dto(&mut conn, activities_list)
}
