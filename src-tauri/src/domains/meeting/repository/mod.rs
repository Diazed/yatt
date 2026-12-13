use diesel::prelude::*;
use crate::error::AppError;
use crate::schema::meeting_tags::dsl::*;
use crate::schema::meetings::dsl::*;
use super::models::{Meeting, MeetingTag};

#[cfg(test)]
mod tests;

pub fn get_meetings(conn: &mut SqliteConnection) -> Result<Vec<Meeting>, AppError> {
    meetings
        .select(Meeting::as_select())
        .load::<Meeting>(conn)
        .map_err(Into::into)
}

pub fn create_meeting(
    conn: &mut SqliteConnection,
    new_meeting: Meeting,
    tags: Vec<String>,
) -> Result<Meeting, AppError> {
    conn.transaction(|conn| {
        diesel::insert_into(meetings)
            .values(&new_meeting)
            .execute(conn)?;

        for tag_id_val in tags {
            diesel::insert_into(meeting_tags)
                .values(&MeetingTag {
                    meeting_id: new_meeting.id.clone(),
                    tag_id: tag_id_val,
                })
                .execute(conn)?;
        }

        Ok(new_meeting)
    })
}

#[allow(clippy::too_many_arguments)]
pub fn update_meeting(
    conn: &mut SqliteConnection,
    meeting_id_val: &str,
    new_name: &str,
    new_days_of_week: &str,
    new_start_time: &str,
    new_estimated_duration: Option<i32>,
    new_auto_stop: bool,
    new_activity_id: Option<&str>,
    tags: Vec<String>,
) -> Result<Meeting, AppError> {
    conn.transaction(|conn| {
        diesel::update(meetings.find(meeting_id_val))
            .set((
                name.eq(new_name),
                days_of_week.eq(new_days_of_week),
                start_time.eq(new_start_time),
                estimated_duration.eq(new_estimated_duration),
                auto_stop.eq(new_auto_stop),
                activity_id.eq(new_activity_id),
            ))
            .execute(conn)?;

        diesel::delete(meeting_tags.filter(meeting_id.eq(meeting_id_val))).execute(conn)?;

        for tag_id_val in tags {
            diesel::insert_into(meeting_tags)
                .values(&MeetingTag {
                    meeting_id: meeting_id_val.to_string(),
                    tag_id: tag_id_val,
                })
                .execute(conn)?;
        }

        meetings
            .find(meeting_id_val)
            .select(Meeting::as_select())
            .first(conn)
            .map_err(Into::into)
    })
}

pub fn delete_meeting(conn: &mut SqliteConnection, meeting_id_val: &str) -> Result<(), AppError> {
    diesel::delete(meetings.find(meeting_id_val)).execute(conn)?;
    Ok(())
}
