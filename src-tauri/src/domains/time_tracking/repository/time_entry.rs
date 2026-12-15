use chrono::NaiveDateTime;
use diesel::prelude::*;
use crate::error::AppError;
use crate::schema::{pauses, time_entries, time_entry_tags};
use super::super::models::{TimeEntry, TimeEntryTag};

pub fn get_active_time_entry(conn: &mut SqliteConnection) -> Result<Option<TimeEntry>, AppError> {
    time_entries::table
        .filter(time_entries::end_time.is_null())
        .select(TimeEntry::as_select())
        .first(conn)
        .optional()
        .map_err(Into::into)
}

pub fn get_time_entry_by_id(
    conn: &mut SqliteConnection,
    id: &str,
) -> Result<TimeEntry, AppError> {
    time_entries::table
        .filter(time_entries::id.eq(id))
        .select(TimeEntry::as_select())
        .first(conn)
        .map_err(Into::into)
}

pub fn get_time_entries(
    conn: &mut SqliteConnection,
    activity_id: &str,
) -> Result<Vec<TimeEntry>, AppError> {
    time_entries::table
        .filter(time_entries::activity_id.eq(activity_id))
        .select(TimeEntry::as_select())
        .load(conn)
        .map_err(Into::into)
}

pub fn get_time_entries_by_ids_ordered(
    conn: &mut SqliteConnection,
    entry_ids: &[String],
) -> Result<Vec<TimeEntry>, AppError> {
    time_entries::table
        .filter(time_entries::id.eq_any(entry_ids))
        .order(time_entries::start_time.asc())
        .select(TimeEntry::as_select())
        .load::<TimeEntry>(conn)
        .map_err(Into::into)
}

pub fn get_all_time_entries(conn: &mut SqliteConnection) -> Result<Vec<TimeEntry>, AppError> {
    time_entries::table
        .select(TimeEntry::as_select())
        .load::<TimeEntry>(conn)
        .map_err(Into::into)
}

pub fn get_time_entries_for_todos(
    conn: &mut SqliteConnection,
    todo_ids: &[String],
) -> Result<Vec<TimeEntry>, AppError> {
    time_entries::table
        .filter(time_entries::todo_id.eq_any(todo_ids))
        .select(TimeEntry::as_select())
        .load::<TimeEntry>(conn)
        .map_err(Into::into)
}

pub fn create_time_entry(
    conn: &mut SqliteConnection,
    new_entry: TimeEntry,
) -> Result<TimeEntry, AppError> {
    diesel::insert_into(time_entries::table)
        .values(&new_entry)
        .returning(TimeEntry::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

pub fn stop_time_entry(
    conn: &mut SqliteConnection,
    id: &str,
    end_time: NaiveDateTime,
) -> Result<TimeEntry, AppError> {
    super::pause::close_open_pauses_for_entry(conn, id, end_time)?;

    diesel::update(time_entries::table.filter(time_entries::id.eq(id)))
        .set(time_entries::end_time.eq(end_time))
        .returning(TimeEntry::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

pub struct UpdateTimeEntryPatch<'a> {
    pub activity_id: Option<&'a str>,
    pub start_time: NaiveDateTime,
    pub end_time: Option<NaiveDateTime>,
    pub note: Option<&'a str>,
    pub todo_id: Option<&'a str>,
    pub meeting_id: Option<&'a str>,
    pub update_links: bool,
}

pub fn update_time_entry(
    conn: &mut SqliteConnection,
    id: &str,
    patch: UpdateTimeEntryPatch<'_>,
) -> Result<TimeEntry, AppError> {
    let query = time_entries::table.filter(time_entries::id.eq(id));

    if patch.update_links {
        return match patch.activity_id {
            Some(aid) => diesel::update(query)
                .set((
                    time_entries::activity_id.eq(aid),
                    time_entries::start_time.eq(patch.start_time),
                    time_entries::end_time.eq(patch.end_time),
                    time_entries::note.eq(patch.note),
                    time_entries::todo_id.eq(patch.todo_id),
                    time_entries::meeting_id.eq(patch.meeting_id),
                ))
                .returning(TimeEntry::as_returning())
                .get_result(conn)
                .map_err(Into::into),
            None => diesel::update(query)
                .set((
                    time_entries::start_time.eq(patch.start_time),
                    time_entries::end_time.eq(patch.end_time),
                    time_entries::note.eq(patch.note),
                    time_entries::todo_id.eq(patch.todo_id),
                    time_entries::meeting_id.eq(patch.meeting_id),
                ))
                .returning(TimeEntry::as_returning())
                .get_result(conn)
                .map_err(Into::into),
        };
    }

    // Backwards-compatible partial update when update_links is false:
    // preserve existing todo_id/meeting_id when omitted (None).
    let updated = match patch.activity_id {
        Some(aid) => diesel::update(query)
            .set((
                time_entries::activity_id.eq(aid),
                time_entries::start_time.eq(patch.start_time),
                time_entries::end_time.eq(patch.end_time),
                time_entries::note.eq(patch.note),
                time_entries::todo_id.eq(patch.todo_id),
            ))
            .returning(TimeEntry::as_returning())
            .get_result(conn)?,
        None => match patch.todo_id {
            Some(tid) => diesel::update(query)
                .set((
                    time_entries::start_time.eq(patch.start_time),
                    time_entries::end_time.eq(patch.end_time),
                    time_entries::note.eq(patch.note),
                    time_entries::todo_id.eq(Some(tid)),
                ))
                .returning(TimeEntry::as_returning())
                .get_result(conn)?,
            None => diesel::update(query)
                .set((
                    time_entries::start_time.eq(patch.start_time),
                    time_entries::end_time.eq(patch.end_time),
                    time_entries::note.eq(patch.note),
                ))
                .returning(TimeEntry::as_returning())
                .get_result(conn)?,
        },
    };

    if let Some(mid) = patch.meeting_id {
        return diesel::update(time_entries::table.filter(time_entries::id.eq(id)))
            .set(time_entries::meeting_id.eq(Some(mid)))
            .returning(TimeEntry::as_returning())
            .get_result(conn)
            .map_err(Into::into);
    }

    Ok(updated)
}

pub fn update_time_entry_merge_fields(
    conn: &mut SqliteConnection,
    id: &str,
    end_time: Option<NaiveDateTime>,
    note: Option<&str>,
    todo_id: Option<&str>,
    meeting_id: Option<&str>,
) -> Result<(), AppError> {
    diesel::update(time_entries::table.filter(time_entries::id.eq(id)))
        .set((
            time_entries::end_time.eq(end_time),
            time_entries::note.eq(note),
            time_entries::todo_id.eq(todo_id),
            time_entries::meeting_id.eq(meeting_id),
        ))
        .execute(conn)?;
    Ok(())
}

pub fn update_time_entry_note(
    conn: &mut SqliteConnection,
    id: &str,
    note: Option<&str>,
) -> Result<(), AppError> {
    diesel::update(time_entries::table.filter(time_entries::id.eq(id)))
        .set(time_entries::note.eq(note))
        .execute(conn)
        .map(|_| ())
        .map_err(Into::into)
}

pub fn delete_time_entry(conn: &mut SqliteConnection, id: &str) -> Result<(), AppError> {
    conn.transaction(|conn| {
        diesel::delete(pauses::table.filter(pauses::time_entry_id.eq(id))).execute(conn)?;
        diesel::delete(time_entry_tags::table.filter(time_entry_tags::time_entry_id.eq(id)))
            .execute(conn)?;
        diesel::delete(time_entries::table.filter(time_entries::id.eq(id))).execute(conn)?;
        Ok(())
    })
}

pub fn delete_time_entry_row(conn: &mut SqliteConnection, id: &str) -> Result<(), AppError> {
    diesel::delete(time_entries::table.filter(time_entries::id.eq(id))).execute(conn)?;
    Ok(())
}

pub fn get_time_entry_tags(
    conn: &mut SqliteConnection,
    time_entry_id: &str,
) -> Result<Vec<TimeEntryTag>, AppError> {
    time_entry_tags::table
        .filter(time_entry_tags::time_entry_id.eq(time_entry_id))
        .select(TimeEntryTag::as_select())
        .load::<TimeEntryTag>(conn)
        .map_err(Into::into)
}

pub fn add_time_entry_tag(
    conn: &mut SqliteConnection,
    entry_tag: TimeEntryTag,
) -> Result<(), AppError> {
    diesel::insert_into(time_entry_tags::table)
        .values(&entry_tag)
        .execute(conn)
        .map(|_| ())
        .map_err(Into::into)
}

pub fn remove_time_entry_tag(
    conn: &mut SqliteConnection,
    time_entry_id: &str,
    tag_id: &str,
) -> Result<(), AppError> {
    diesel::delete(
        time_entry_tags::table
            .filter(time_entry_tags::time_entry_id.eq(time_entry_id))
            .filter(time_entry_tags::tag_id.eq(tag_id)),
    )
    .execute(conn)
    .map(|_| ())
    .map_err(Into::into)
}

pub fn delete_time_entry_tags_for_entry(
    conn: &mut SqliteConnection,
    time_entry_id: &str,
) -> Result<(), AppError> {
    diesel::delete(
        time_entry_tags::table.filter(time_entry_tags::time_entry_id.eq(time_entry_id)),
    )
    .execute(conn)?;
    Ok(())
}
