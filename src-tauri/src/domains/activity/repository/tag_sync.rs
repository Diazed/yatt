use diesel::prelude::*;
use crate::domains::tag::models::Tag;
use crate::error::AppError;
use crate::schema::{activity_tags, tags, time_entries, time_entry_tags};
use super::super::models::ActivityTag;

pub fn get_activity_tag_ids(
    conn: &mut SqliteConnection,
    activity_id: &str,
) -> Result<Vec<String>, AppError> {
    activity_tags::table
        .filter(activity_tags::activity_id.eq(activity_id))
        .select(activity_tags::tag_id)
        .load::<String>(conn)
        .map_err(Into::into)
}

pub fn get_activity_tags_with_models(
    conn: &mut SqliteConnection,
    activity_ids: &[String],
) -> Result<Vec<(ActivityTag, Tag)>, AppError> {
    activity_tags::table
        .inner_join(tags::table)
        .filter(activity_tags::activity_id.eq_any(activity_ids))
        .select((ActivityTag::as_select(), Tag::as_select()))
        .load(conn)
        .map_err(Into::into)
}

pub fn remove_activity_tags(
    conn: &mut SqliteConnection,
    activity_id: &str,
    tag_ids: &[String],
) -> Result<(), AppError> {
    if tag_ids.is_empty() {
        return Ok(());
    }
    diesel::delete(
        activity_tags::table
            .filter(activity_tags::activity_id.eq(activity_id))
            .filter(activity_tags::tag_id.eq_any(tag_ids)),
    )
    .execute(conn)?;
    Ok(())
}

pub fn insert_activity_tags(
    conn: &mut SqliteConnection,
    activity_id: &str,
    tag_ids: &[String],
) -> Result<(), AppError> {
    if tag_ids.is_empty() {
        return Ok(());
    }
    let rows: Vec<ActivityTag> = tag_ids
        .iter()
        .map(|tag_id| ActivityTag {
            activity_id: activity_id.to_string(),
            tag_id: tag_id.clone(),
        })
        .collect();
    diesel::insert_into(activity_tags::table)
        .values(&rows)
        .execute(conn)?;
    Ok(())
}

pub fn get_time_entry_ids_for_activity(
    conn: &mut SqliteConnection,
    activity_id: &str,
) -> Result<Vec<String>, AppError> {
    time_entries::table
        .filter(time_entries::activity_id.eq(activity_id))
        .select(time_entries::id)
        .load::<String>(conn)
        .map_err(Into::into)
}

pub fn delete_time_entry_tags_for_entries(
    conn: &mut SqliteConnection,
    time_entry_ids: &[String],
    tag_ids: &[String],
) -> Result<(), AppError> {
    if time_entry_ids.is_empty() || tag_ids.is_empty() {
        return Ok(());
    }
    diesel::delete(
        time_entry_tags::table
            .filter(time_entry_tags::time_entry_id.eq_any(time_entry_ids))
            .filter(time_entry_tags::tag_id.eq_any(tag_ids)),
    )
    .execute(conn)?;
    Ok(())
}

pub fn insert_missing_time_entry_tags(
    conn: &mut SqliteConnection,
    time_entry_ids: &[String],
    tag_ids: &[String],
) -> Result<(), AppError> {
    if time_entry_ids.is_empty() || tag_ids.is_empty() {
        return Ok(());
    }
    let existing_pairings: Vec<(String, String)> = time_entry_tags::table
        .filter(time_entry_tags::time_entry_id.eq_any(time_entry_ids))
        .filter(time_entry_tags::tag_id.eq_any(tag_ids))
        .select((time_entry_tags::time_entry_id, time_entry_tags::tag_id))
        .load(conn)?;

    let mut new_entry_tags = Vec::new();
    for te_id in time_entry_ids {
        for tag_id in tag_ids {
            if !existing_pairings.contains(&(te_id.clone(), tag_id.clone())) {
                new_entry_tags.push((
                    time_entry_tags::time_entry_id.eq(te_id.clone()),
                    time_entry_tags::tag_id.eq(tag_id.clone()),
                ));
            }
        }
    }

    if !new_entry_tags.is_empty() {
        diesel::insert_into(time_entry_tags::table)
            .values(&new_entry_tags)
            .execute(conn)?;
    }
    Ok(())
}
