use diesel::prelude::*;
use uuid::Uuid;
use crate::db;
use crate::domains::tag::models::Tag;
use crate::error::AppError;
use crate::schema::{meeting_tags, tags};
use super::models::{Meeting, MeetingDto, MeetingTag};
use super::repository;

fn map_to_dto(
    conn: &mut SqliteConnection,
    meetings_list: Vec<Meeting>,
) -> Result<Vec<MeetingDto>, AppError> {
    if meetings_list.is_empty() {
        return Ok(Vec::new());
    }

    let meeting_ids: Vec<String> = meetings_list.iter().map(|m| m.id.clone()).collect();

    let all_tags: Vec<(MeetingTag, Tag)> = meeting_tags::table
        .inner_join(tags::table)
        .filter(meeting_tags::meeting_id.eq_any(&meeting_ids))
        .select((MeetingTag::as_select(), Tag::as_select()))
        .load(conn)?;

    let dtos = meetings_list
        .into_iter()
        .map(|meeting| {
            let default_tags = all_tags
                .iter()
                .filter(|(mt, _)| mt.meeting_id == meeting.id)
                .map(|(_, t)| t.clone())
                .collect();

            MeetingDto {
                id: meeting.id,
                name: meeting.name,
                days_of_week: meeting.days_of_week,
                start_time: meeting.start_time,
                estimated_duration: meeting.estimated_duration,
                auto_stop: meeting.auto_stop,
                activity_id: meeting.activity_id,
                default_tags,
            }
        })
        .collect();

    Ok(dtos)
}

pub fn get_meetings() -> Result<Vec<MeetingDto>, AppError> {
    let mut conn = db::establish_connection();
    let meetings_list = repository::get_meetings(&mut conn)?;
    map_to_dto(&mut conn, meetings_list)
}

pub fn create_meeting(
    name: String,
    days_of_week: String,
    start_time: String,
    estimated_duration: Option<i32>,
    auto_stop: bool,
    activity_id: Option<String>,
    tags: Vec<String>,
) -> Result<MeetingDto, AppError> {
    let mut conn = db::establish_connection();
    let new_meeting = Meeting {
        id: Uuid::new_v4().to_string(),
        name,
        days_of_week,
        start_time,
        estimated_duration,
        auto_stop,
        activity_id,
    };
    let created = repository::create_meeting(&mut conn, new_meeting, tags)?;
    let mut dtos = map_to_dto(&mut conn, vec![created])?;
    Ok(dtos.remove(0))
}

#[allow(clippy::too_many_arguments)]
pub fn update_meeting(
    id: String,
    name: String,
    days_of_week: String,
    start_time: String,
    estimated_duration: Option<i32>,
    auto_stop: bool,
    activity_id: Option<String>,
    tags: Vec<String>,
) -> Result<MeetingDto, AppError> {
    let mut conn = db::establish_connection();
    let updated = repository::update_meeting(
        &mut conn,
        &id,
        &name,
        &days_of_week,
        &start_time,
        estimated_duration,
        auto_stop,
        activity_id.as_deref(),
        tags,
    )?;
    let mut dtos = map_to_dto(&mut conn, vec![updated])?;
    Ok(dtos.remove(0))
}

pub fn delete_meeting(id: String) -> Result<(), AppError> {
    let mut conn = db::establish_connection();
    repository::delete_meeting(&mut conn, &id)
}
