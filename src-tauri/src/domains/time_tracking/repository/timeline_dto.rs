use std::collections::HashMap;
use chrono::NaiveDateTime;
use diesel::prelude::*;
use crate::domains::activity::models::{Activity, ActivityCustomField};
use crate::domains::project::models::Project;
use crate::domains::tag::models::Tag;
use crate::error::AppError;
use crate::schema::{
    activities, activity_custom_fields, meetings, pauses, projects, tags, time_entries,
    time_entry_tags, todos,
};
use super::super::models::{AdjacentTimeEntriesDto, Pause, TimeEntry, TimelineEntryDto};

pub fn get_active_timeline_entry(
    conn: &mut SqliteConnection,
) -> Result<Option<TimelineEntryDto>, AppError> {
    let Some(active_entry) = super::time_entry::get_active_time_entry(conn)? else {
        return Ok(None);
    };
    let dtos = assemble_timeline_dtos(conn, vec![active_entry])?;
    Ok(dtos.into_iter().next())
}

pub fn get_timeline_entries(
    conn: &mut SqliteConnection,
    limit: i64,
) -> Result<Vec<TimelineEntryDto>, AppError> {
    let recent_entries = time_entries::table
        .order(time_entries::start_time.desc())
        .limit(limit)
        .select(TimeEntry::as_select())
        .load::<TimeEntry>(conn)?;
    assemble_timeline_dtos(conn, recent_entries)
}

pub fn get_today_time_entries(
    conn: &mut SqliteConnection,
    start_of_day: NaiveDateTime,
    end_of_day: NaiveDateTime,
) -> Result<Vec<TimelineEntryDto>, AppError> {
    get_time_entries_in_range(conn, start_of_day, end_of_day)
}

pub fn get_time_entries_in_range(
    conn: &mut SqliteConnection,
    start: NaiveDateTime,
    end: NaiveDateTime,
) -> Result<Vec<TimelineEntryDto>, AppError> {
    let entries = time_entries::table
        .filter(
            time_entries::start_time.lt(end).and(
                time_entries::end_time
                    .is_null()
                    .or(time_entries::end_time.gt(start))
                    .or(time_entries::start_time.ge(start)),
            ),
        )
        .order(time_entries::start_time.asc())
        .select(TimeEntry::as_select())
        .load::<TimeEntry>(conn)?;
    assemble_timeline_dtos(conn, entries)
}

pub fn get_adjacent_time_entries(
    conn: &mut SqliteConnection,
    entry_id: &str,
) -> Result<AdjacentTimeEntriesDto, AppError> {
    let entry = super::time_entry::get_time_entry_by_id(conn, entry_id)?;

    let prev_entry = time_entries::table
        .filter(time_entries::id.ne(entry_id))
        .filter(
            time_entries::start_time.lt(entry.start_time).or(
                time_entries::start_time
                    .eq(entry.start_time)
                    .and(time_entries::id.lt(&entry.id)),
            ),
        )
        .order((time_entries::start_time.desc(), time_entries::id.desc()))
        .select(TimeEntry::as_select())
        .first::<TimeEntry>(conn)
        .optional()?;

    let next_entry = time_entries::table
        .filter(time_entries::id.ne(entry_id))
        .filter(
            time_entries::start_time.gt(entry.start_time).or(
                time_entries::start_time
                    .eq(entry.start_time)
                    .and(time_entries::id.gt(&entry.id)),
            ),
        )
        .order((time_entries::start_time.asc(), time_entries::id.asc()))
        .select(TimeEntry::as_select())
        .first::<TimeEntry>(conn)
        .optional()?;

    let previous = match prev_entry {
        Some(e) => assemble_timeline_dtos(conn, vec![e])?.into_iter().next(),
        None => None,
    };

    let next = match next_entry {
        Some(e) => assemble_timeline_dtos(conn, vec![e])?.into_iter().next(),
        None => None,
    };

    Ok(AdjacentTimeEntriesDto { previous, next })
}

fn assemble_timeline_dtos(
    conn: &mut SqliteConnection,
    entries: Vec<TimeEntry>,
) -> Result<Vec<TimelineEntryDto>, AppError> {
    if entries.is_empty() {
        return Ok(Vec::new());
    }

    let entry_ids: Vec<String> = entries.iter().map(|e| e.id.clone()).collect();
    let activity_ids: Vec<String> = entries.iter().map(|e| e.activity_id.clone()).collect();
    let todo_ids: Vec<String> = entries.iter().filter_map(|e| e.todo_id.clone()).collect();
    let mut meeting_ids: Vec<String> = entries.iter().filter_map(|e| e.meeting_id.clone()).collect();
    meeting_ids.sort();
    meeting_ids.dedup();

    let related_activities = activities::table
        .filter(activities::id.eq_any(&activity_ids))
        .select(Activity::as_select())
        .load::<Activity>(conn)?;

    let project_ids: Vec<String> = related_activities.iter().map(|a| a.project_id.clone()).collect();
    let related_projects = if project_ids.is_empty() {
        Vec::new()
    } else {
        projects::table
            .filter(projects::id.eq_any(&project_ids))
            .select(Project::as_select())
            .load::<Project>(conn)?
    };

    let related_todos: Vec<(String, String, Option<i32>)> = if todo_ids.is_empty() {
        Vec::new()
    } else {
        todos::table
            .filter(todos::id.eq_any(&todo_ids))
            .select((todos::id, todos::title, todos::gitlab_iid))
            .load(conn)?
    };

    let related_meetings: HashMap<String, String> = if meeting_ids.is_empty() {
        HashMap::new()
    } else {
        meetings::table
            .filter(meetings::id.eq_any(&meeting_ids))
            .select((meetings::id, meetings::name))
            .load::<(String, String)>(conn)?
            .into_iter()
            .collect()
    };

    let related_pauses = pauses::table
        .filter(pauses::time_entry_id.eq_any(&entry_ids))
        .select(Pause::as_select())
        .load::<Pause>(conn)?;

    let entry_tags_with_tags = time_entry_tags::table
        .inner_join(tags::table)
        .filter(time_entry_tags::time_entry_id.eq_any(&entry_ids))
        .select((time_entry_tags::time_entry_id, Tag::as_select()))
        .load::<(String, Tag)>(conn)?;

    let related_custom_fields = activity_custom_fields::table
        .filter(activity_custom_fields::activity_id.eq_any(&activity_ids))
        .select(ActivityCustomField::as_select())
        .load::<ActivityCustomField>(conn)?;

    let dtos = entries
        .into_iter()
        .map(|entry| {
            let activity = related_activities.iter().find(|a| a.id == entry.activity_id);
            let project = activity
                .and_then(|a| related_projects.iter().find(|p| p.id == a.project_id));
            let todo_info = entry
                .todo_id
                .as_ref()
                .and_then(|tid| related_todos.iter().find(|(id, _, _)| id == tid));

            TimelineEntryDto {
                id: entry.id.clone(),
                activity_id: entry.activity_id.clone(),
                activity_name: activity
                    .map(|a| a.name.clone())
                    .unwrap_or_else(|| "Unknown Activity".to_string()),
                project_name: project.map(|p| p.name.clone()),
                project_icon: project.and_then(|p| p.icon.clone()),
                activity_color: activity.and_then(|a| a.color.clone()),
                activity_icon: activity.and_then(|a| a.icon.clone()),
                todo_id: entry.todo_id,
                todo_title: todo_info.map(|(_, title, _)| title.clone()),
                todo_gitlab_iid: todo_info.and_then(|(_, _, iid)| *iid),
                meeting_id: entry.meeting_id.clone(),
                meeting_name: entry
                    .meeting_id
                    .as_ref()
                    .and_then(|mid| related_meetings.get(mid))
                    .cloned(),
                start_time: entry.start_time,
                end_time: entry.end_time,
                note: entry.note,
                activity_custom_fields: related_custom_fields
                    .iter()
                    .filter(|cf| cf.activity_id == entry.activity_id)
                    .cloned()
                    .collect(),
                tags: entry_tags_with_tags
                    .iter()
                    .filter(|(te_id, _)| te_id == &entry.id)
                    .map(|(_, tag)| tag.clone())
                    .collect(),
                pauses: related_pauses
                    .iter()
                    .filter(|p| p.time_entry_id == entry.id)
                    .cloned()
                    .collect(),
            }
        })
        .collect();

    Ok(dtos)
}
