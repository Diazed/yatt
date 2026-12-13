use diesel::SqliteConnection;
use crate::error::AppError;
use super::super::models::{Activity, ActivityDto};
use super::super::repository;

pub(super) fn map_to_dto(
    conn: &mut SqliteConnection,
    activities_list: Vec<Activity>,
) -> Result<Vec<ActivityDto>, AppError> {
    if activities_list.is_empty() {
        return Ok(Vec::new());
    }

    let activity_ids: Vec<String> = activities_list.iter().map(|a| a.id.clone()).collect();
    let all_fields = repository::get_custom_fields_for_activities(conn, &activity_ids)?;
    let all_tags = repository::get_activity_tags_with_models(conn, &activity_ids)?;

    let dtos = activities_list
        .into_iter()
        .map(|activity| {
            let custom_fields = all_fields
                .iter()
                .filter(|f| f.activity_id == activity.id)
                .cloned()
                .collect();

            let default_tags = all_tags
                .iter()
                .filter(|(at, _)| at.activity_id == activity.id)
                .map(|(_, t)| t.clone())
                .collect();

            ActivityDto {
                id: activity.id,
                project_id: activity.project_id,
                name: activity.name,
                color: activity.color,
                icon: activity.icon,
                custom_fields,
                default_tags,
            }
        })
        .collect();

    Ok(dtos)
}
