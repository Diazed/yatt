use diesel::prelude::*;
use crate::error::AppError;
use crate::schema::day_adjustments;
use super::super::models::DayAdjustment;

pub fn get_all_day_adjustments(
    conn: &mut SqliteConnection,
) -> Result<Vec<DayAdjustment>, AppError> {
    day_adjustments::table
        .select(DayAdjustment::as_select())
        .load::<DayAdjustment>(conn)
        .map_err(Into::into)
}

pub fn get_day_adjustments_in_range(
    conn: &mut SqliteConnection,
    start_date: &str,
    end_date: &str,
) -> Result<Vec<DayAdjustment>, AppError> {
    day_adjustments::table
        .filter(day_adjustments::date.ge(start_date))
        .filter(day_adjustments::date.le(end_date))
        .order(day_adjustments::date.asc())
        .select(DayAdjustment::as_select())
        .load::<DayAdjustment>(conn)
        .map_err(Into::into)
}

pub fn upsert_day_adjustment(
    conn: &mut SqliteConnection,
    adjustment: DayAdjustment,
) -> Result<DayAdjustment, AppError> {
    diesel::insert_into(day_adjustments::table)
        .values(&adjustment)
        .on_conflict(day_adjustments::date)
        .do_update()
        .set((
            day_adjustments::target_minutes.eq(adjustment.target_minutes),
            day_adjustments::note.eq(&adjustment.note),
        ))
        .execute(conn)?;

    day_adjustments::table
        .filter(day_adjustments::date.eq(&adjustment.date))
        .select(DayAdjustment::as_select())
        .first(conn)
        .map_err(Into::into)
}

pub fn upsert_day_adjustments_batch(
    conn: &mut SqliteConnection,
    adjustments: Vec<DayAdjustment>,
) -> Result<Vec<DayAdjustment>, AppError> {
    conn.transaction::<Vec<DayAdjustment>, AppError, _>(|conn| {
        let mut results = Vec::with_capacity(adjustments.len());
        for adj in adjustments {
            results.push(upsert_day_adjustment(conn, adj)?);
        }
        Ok(results)
    })
}

pub fn delete_day_adjustment(conn: &mut SqliteConnection, date: &str) -> Result<(), AppError> {
    diesel::delete(day_adjustments::table.filter(day_adjustments::date.eq(date))).execute(conn)?;
    Ok(())
}
