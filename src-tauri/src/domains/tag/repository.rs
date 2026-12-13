use diesel::prelude::*;
use crate::error::AppError;
use crate::schema::{activity_tags, meeting_tags, tags, time_entry_tags, todo_tags};
use super::models::Tag;

pub fn get_tags(conn: &mut SqliteConnection) -> Result<Vec<Tag>, AppError> {
    tags::table
        .select(Tag::as_select())
        .load(conn)
        .map_err(Into::into)
}

pub fn create_tag(conn: &mut SqliteConnection, new_tag: Tag) -> Result<Tag, AppError> {
    diesel::insert_into(tags::table)
        .values(&new_tag)
        .returning(Tag::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

pub fn update_tag(
    conn: &mut SqliteConnection,
    id: &str,
    name: &str,
    color: Option<&str>,
) -> Result<Tag, AppError> {
    diesel::update(tags::table.filter(tags::id.eq(id)))
        .set((tags::name.eq(name), tags::color.eq(color)))
        .returning(Tag::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

pub fn delete_tag(conn: &mut SqliteConnection, id: &str) -> Result<(), AppError> {
    conn.transaction(|conn| {
        diesel::delete(time_entry_tags::table.filter(time_entry_tags::tag_id.eq(id)))
            .execute(conn)?;
        diesel::delete(activity_tags::table.filter(activity_tags::tag_id.eq(id)))
            .execute(conn)?;
        diesel::delete(meeting_tags::table.filter(meeting_tags::tag_id.eq(id)))
            .execute(conn)?;
        diesel::delete(todo_tags::table.filter(todo_tags::tag_id.eq(id)))
            .execute(conn)?;
        diesel::delete(tags::table.filter(tags::id.eq(id))).execute(conn)?;
        Ok(())
    })
}
