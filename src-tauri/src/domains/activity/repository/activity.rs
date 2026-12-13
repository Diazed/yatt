use diesel::prelude::*;
use crate::error::AppError;
use crate::schema::{activities, activity_tags, time_entries};
use super::super::models::{Activity, ActivityTag};

pub fn get_activities(
    conn: &mut SqliteConnection,
    project_id: &str,
) -> Result<Vec<Activity>, AppError> {
    activities::table
        .filter(activities::project_id.eq(project_id))
        .select(Activity::as_select())
        .load(conn)
        .map_err(Into::into)
}

pub fn get_all_activities(conn: &mut SqliteConnection) -> Result<Vec<Activity>, AppError> {
    activities::table
        .select(Activity::as_select())
        .load(conn)
        .map_err(Into::into)
}

pub fn create_activity(
    conn: &mut SqliteConnection,
    new_activity: Activity,
    default_tags: Vec<String>,
) -> Result<Activity, AppError> {
    conn.transaction(|conn| {
        let activity = diesel::insert_into(activities::table)
            .values(&new_activity)
            .returning(Activity::as_returning())
            .get_result(conn)?;

        if !default_tags.is_empty() {
            let rows: Vec<ActivityTag> = default_tags
                .into_iter()
                .map(|tag_id| ActivityTag {
                    activity_id: activity.id.clone(),
                    tag_id,
                })
                .collect();

            diesel::insert_into(activity_tags::table)
                .values(&rows)
                .execute(conn)?;
        }

        Ok(activity)
    })
}

pub fn update_activity_row(
    conn: &mut SqliteConnection,
    id: &str,
    project_id: Option<&str>,
    name: &str,
    color: Option<&str>,
    icon: Option<&str>,
) -> Result<Activity, AppError> {
    let target = activities::table.filter(activities::id.eq(id));
    if let Some(pid) = project_id {
        diesel::update(target)
            .set((
                activities::project_id.eq(pid),
                activities::name.eq(name),
                activities::color.eq(color),
                activities::icon.eq(icon),
            ))
            .returning(Activity::as_returning())
            .get_result(conn)
            .map_err(Into::into)
    } else {
        diesel::update(target)
            .set((
                activities::name.eq(name),
                activities::color.eq(color),
                activities::icon.eq(icon),
            ))
            .returning(Activity::as_returning())
            .get_result(conn)
            .map_err(Into::into)
    }
}

pub fn delete_activity(conn: &mut SqliteConnection, id: &str) -> Result<(), AppError> {
    diesel::delete(activities::table.filter(activities::id.eq(id)))
        .execute(conn)
        .map(|_| ())
        .map_err(Into::into)
}

pub fn get_recently_used_activities(
    conn: &mut SqliteConnection,
    limit: i64,
) -> Result<Vec<Activity>, AppError> {
    if limit <= 0 {
        return Ok(Vec::new());
    }

    let recent_activity_ids = time_entries::table
        .order(time_entries::start_time.desc())
        .limit(limit * 5)
        .select(time_entries::activity_id)
        .load::<String>(conn)?;

    let mut unique_activity_ids = Vec::new();
    for id in recent_activity_ids {
        if !unique_activity_ids.contains(&id) {
            unique_activity_ids.push(id);
            if unique_activity_ids.len() as i64 == limit {
                break;
            }
        }
    }

    if unique_activity_ids.is_empty() {
        return Ok(Vec::new());
    }

    let mut fetched_activities = activities::table
        .filter(activities::id.eq_any(&unique_activity_ids))
        .select(Activity::as_select())
        .load::<Activity>(conn)?;

    let mut sorted_activities = Vec::with_capacity(unique_activity_ids.len());
    for id in unique_activity_ids {
        if let Some(pos) = fetched_activities.iter().position(|a| a.id == id) {
            sorted_activities.push(fetched_activities.remove(pos));
        }
    }

    Ok(sorted_activities)
}
