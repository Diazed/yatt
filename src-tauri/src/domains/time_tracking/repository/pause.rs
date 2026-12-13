use chrono::NaiveDateTime;
use diesel::prelude::*;
use crate::error::AppError;
use crate::schema::pauses;
use super::super::models::Pause;

pub fn get_open_pause_for_entry(
    conn: &mut SqliteConnection,
    time_entry_id: &str,
) -> Result<Option<Pause>, AppError> {
    pauses::table
        .filter(pauses::time_entry_id.eq(time_entry_id))
        .filter(pauses::end_time.is_null())
        .select(Pause::as_select())
        .first::<Pause>(conn)
        .optional()
        .map_err(Into::into)
}

pub fn get_all_pauses(conn: &mut SqliteConnection) -> Result<Vec<Pause>, AppError> {
    pauses::table
        .select(Pause::as_select())
        .load::<Pause>(conn)
        .map_err(Into::into)
}

pub fn get_pauses_for_entries(
    conn: &mut SqliteConnection,
    entry_ids: &[String],
) -> Result<Vec<Pause>, AppError> {
    pauses::table
        .filter(pauses::time_entry_id.eq_any(entry_ids))
        .select(Pause::as_select())
        .load::<Pause>(conn)
        .map_err(Into::into)
}

pub fn create_pause(conn: &mut SqliteConnection, new_pause: Pause) -> Result<Pause, AppError> {
    diesel::insert_into(pauses::table)
        .values(&new_pause)
        .returning(Pause::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

pub fn stop_pause(
    conn: &mut SqliteConnection,
    id: &str,
    end_time: NaiveDateTime,
) -> Result<Pause, AppError> {
    diesel::update(pauses::table.filter(pauses::id.eq(id)))
        .set(pauses::end_time.eq(end_time))
        .returning(Pause::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

pub fn close_open_pauses_for_entry(
    conn: &mut SqliteConnection,
    time_entry_id: &str,
    end_time: NaiveDateTime,
) -> Result<(), AppError> {
    diesel::update(
        pauses::table
            .filter(pauses::time_entry_id.eq(time_entry_id))
            .filter(pauses::end_time.is_null()),
    )
    .set(pauses::end_time.eq(end_time))
    .execute(conn)?;
    Ok(())
}

pub fn update_pause(
    conn: &mut SqliteConnection,
    id: &str,
    start_time: NaiveDateTime,
    end_time: Option<NaiveDateTime>,
    counts_as_work: Option<bool>,
) -> Result<Pause, AppError> {
    let query = pauses::table.filter(pauses::id.eq(id));
    match counts_as_work {
        Some(caw) => diesel::update(query)
            .set((
                pauses::start_time.eq(start_time),
                pauses::end_time.eq(end_time),
                pauses::counts_as_work.eq(caw),
            ))
            .returning(Pause::as_returning())
            .get_result(conn)
            .map_err(Into::into),
        None => diesel::update(query)
            .set((
                pauses::start_time.eq(start_time),
                pauses::end_time.eq(end_time),
            ))
            .returning(Pause::as_returning())
            .get_result(conn)
            .map_err(Into::into),
    }
}

pub fn delete_pause(conn: &mut SqliteConnection, id: &str) -> Result<(), AppError> {
    diesel::delete(pauses::table.filter(pauses::id.eq(id)))
        .execute(conn)
        .map(|_| ())
        .map_err(Into::into)
}

pub fn reassign_pauses(
    conn: &mut SqliteConnection,
    from_entry_id: &str,
    to_entry_id: &str,
) -> Result<(), AppError> {
    diesel::update(pauses::table.filter(pauses::time_entry_id.eq(from_entry_id)))
        .set(pauses::time_entry_id.eq(to_entry_id))
        .execute(conn)?;
    Ok(())
}
