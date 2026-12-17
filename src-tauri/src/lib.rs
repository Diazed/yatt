// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
pub mod config;
pub mod db;
pub mod domains;
pub mod error;
pub mod schema;
pub mod system;
pub mod tray;
pub mod updater;

use tauri::Manager;
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};

#[tauri::command]
fn force_exit(app: tauri::AppHandle) {
    app.exit(0);
}

#[tauri::command]
fn hide_to_tray(window: tauri::Window) {
    let _ = window.hide();
}

trait FrontWindow {
    fn is_visible(&self) -> tauri::Result<bool>;
    fn is_minimized(&self) -> tauri::Result<bool>;
    fn is_focused(&self) -> tauri::Result<bool>;
    fn is_always_on_top(&self) -> tauri::Result<bool>;
    fn unminimize(&self) -> tauri::Result<()>;
    fn show(&self) -> tauri::Result<()>;
    fn set_always_on_top(&self, always_on_top: bool) -> tauri::Result<()>;
    fn set_focus(&self) -> tauri::Result<()>;
    fn request_user_attention(
        &self,
        request_type: Option<tauri::UserAttentionType>,
    ) -> tauri::Result<()>;
}

macro_rules! impl_front_window {
    ($($t:ty),+ $(,)?) => {
        $(
            impl FrontWindow for $t {
                fn is_visible(&self) -> tauri::Result<bool> { <$t>::is_visible(self) }
                fn is_minimized(&self) -> tauri::Result<bool> { <$t>::is_minimized(self) }
                fn is_focused(&self) -> tauri::Result<bool> { <$t>::is_focused(self) }
                fn is_always_on_top(&self) -> tauri::Result<bool> { <$t>::is_always_on_top(self) }
                fn unminimize(&self) -> tauri::Result<()> { <$t>::unminimize(self) }
                fn show(&self) -> tauri::Result<()> { <$t>::show(self) }
                fn set_always_on_top(&self, always_on_top: bool) -> tauri::Result<()> {
                    <$t>::set_always_on_top(self, always_on_top)
                }
                fn set_focus(&self) -> tauri::Result<()> { <$t>::set_focus(self) }
                fn request_user_attention(
                    &self,
                    request_type: Option<tauri::UserAttentionType>,
                ) -> tauri::Result<()> {
                    <$t>::request_user_attention(self, request_type)
                }
            }
        )+
    };
}

impl_front_window!(tauri::Window, tauri::WebviewWindow);

fn compute_attention_actions(
    was_visible: bool,
    was_minimized: bool,
    was_focused: bool,
    urgent: bool,
) -> (bool, bool, bool) {
    let should_restore = !was_visible || was_minimized;
    let should_pulse_topmost = urgent;
    let should_request_attention = urgent && !was_focused;
    (should_restore, should_pulse_topmost, should_request_attention)
}

fn pulse_always_on_top_and_focus<W: FrontWindow>(window: &W) {
    let was_always_on_top = window.is_always_on_top().unwrap_or(false);
    if !was_always_on_top {
        let _ = window.set_always_on_top(true);
    }
    let _ = window.set_focus();
    if !was_always_on_top {
        let _ = window.set_always_on_top(false);
    }
}

fn bring_front_window<W: FrontWindow>(window: &W, urgent: bool, pulse_on_restore: bool) {
    let was_visible = window.is_visible().unwrap_or(true);
    let was_minimized = window.is_minimized().unwrap_or(false);
    let was_focused = window.is_focused().unwrap_or(false);
    let (should_restore, should_pulse_topmost, should_request_attention) =
        compute_attention_actions(was_visible, was_minimized, was_focused, urgent);

    if should_restore {
        let _ = window.unminimize();
        let _ = window.show();
    }
    if urgent || should_restore || !was_focused {
        if should_pulse_topmost || pulse_on_restore {
            pulse_always_on_top_and_focus(window);
        }
        let _ = window.set_focus();
        if should_request_attention || (urgent && !window.is_focused().unwrap_or(false)) {
            let _ = window.request_user_attention(Some(tauri::UserAttentionType::Critical));
        }
    }
}

#[allow(dead_code)]
pub(crate) fn bring_window_to_front(window: &tauri::WebviewWindow, urgent: bool) {
    bring_front_window(window, urgent, false);
}

pub(crate) fn restore_and_focus_window(window: &tauri::WebviewWindow) {
    bring_front_window(window, false, true);
}

#[tauri::command]
fn show_from_tray(window: tauri::Window, urgent: Option<bool>) {
    bring_front_window(&window, urgent.unwrap_or(false), false);
}

#[tauri::command]
fn is_autostart_enabled(app: tauri::AppHandle) -> Result<bool, String> {
    app.autolaunch().is_enabled().map_err(|e| e.to_string())
}

#[tauri::command]
fn set_autostart_enabled(app: tauri::AppHandle, enabled: bool) -> Result<bool, String> {
    let autolaunch = app.autolaunch();
    if enabled {
        autolaunch.enable().map_err(|e| e.to_string())?;
    } else {
        autolaunch.disable().map_err(|e| e.to_string())?;
    }
    autolaunch.is_enabled().map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            tray::restore_main_window(app);
        }))
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--autostart"]),
        ))
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let app_data_dir = app.path().app_data_dir()?;
            db::init_database(app_data_dir)?;
            tray::setup_tray(app)?;
            system::start_idle_monitor(app.handle().clone());

            let launched_via_autostart = std::env::args().any(|arg| arg == "--autostart");
            if launched_via_autostart {
                let mut conn = db::establish_connection();
                let start_minimized = domains::setting::repository::get_bool_setting(
                    &mut conn,
                    "start_minimized_to_tray",
                    false,
                );
                if start_minimized {
                    if let Some(window) = app.get_webview_window("main") {
                        let _ = window.hide();
                    }
                }
            }
            Ok(())
        })
        .on_window_event(tray::handle_window_event)
        .invoke_handler(tauri::generate_handler![
            force_exit,
            hide_to_tray,
            show_from_tray,
            is_autostart_enabled,
            set_autostart_enabled,
            updater::check_for_update,
            updater::install_update,
            tray::update_tray_menu,
            domains::project::commands::create_project,
            domains::project::commands::get_projects,
            domains::project::commands::update_project,
            domains::project::commands::delete_project,
            domains::activity::commands::create_activity,
            domains::activity::commands::get_activities,
            domains::activity::commands::get_all_activities,
            domains::activity::commands::update_activity,
            domains::activity::commands::delete_activity,
            domains::activity::commands::add_activity_custom_field,
            domains::activity::commands::update_activity_custom_field,
            domains::activity::commands::remove_activity_custom_field,
            domains::activity::commands::get_activity_custom_fields,
            domains::activity::commands::get_all_custom_field_names,
            domains::activity::commands::get_recently_used_activities,
            domains::tag::commands::create_tag,
            domains::tag::commands::get_tags,
            domains::tag::commands::update_tag,
            domains::tag::commands::delete_tag,
            domains::time_tracking::commands::start_time_entry,
            domains::time_tracking::commands::stop_active_time_entry,
            domains::time_tracking::commands::get_active_time_entry,
            domains::time_tracking::commands::get_active_timeline_entry,
            domains::time_tracking::commands::get_time_entries,
            domains::time_tracking::commands::get_time_entries_in_range,
            domains::time_tracking::commands::delete_time_entry,
            domains::time_tracking::commands::update_time_entry,
            domains::time_tracking::commands::update_time_entry_note,
            domains::time_tracking::commands::add_time_entry_tag,
            domains::time_tracking::commands::remove_time_entry_tag,
            domains::time_tracking::commands::start_pause,
            domains::time_tracking::commands::stop_pause,
            domains::time_tracking::commands::update_pause,
            domains::time_tracking::commands::create_pause,
            domains::time_tracking::commands::delete_pause,
            domains::time_tracking::commands::get_timeline_entries,
            domains::time_tracking::commands::get_adjacent_time_entries,
            domains::time_tracking::commands::get_today_time_entries,
            domains::time_tracking::commands::create_manual_time_entry,
            domains::time_tracking::commands::process_contiguous_entries,
            domains::time_tracking::commands::split_time_entry,
            domains::time_tracking::commands::get_overtime_balance,
            domains::time_tracking::commands::get_day_adjustments_in_range,
            domains::time_tracking::commands::upsert_day_adjustment,
            domains::time_tracking::commands::upsert_day_adjustments_range,
            domains::time_tracking::commands::delete_day_adjustment,
            domains::setting::commands::get_settings,
            domains::setting::commands::set_setting,
            domains::meeting::commands::create_meeting,
            domains::meeting::commands::get_meetings,
            domains::meeting::commands::update_meeting,
            domains::meeting::commands::delete_meeting,
            domains::todo::commands::get_todo_statuses,
            domains::todo::commands::create_todo_status,
            domains::todo::commands::update_todo_status,
            domains::todo::commands::reorder_todo_statuses,
            domains::todo::commands::delete_todo_status,
            domains::todo::commands::get_todos,
            domains::todo::commands::get_todo,
            domains::todo::commands::create_todo,
            domains::todo::commands::update_todo,
            domains::todo::commands::move_todo,
            domains::todo::commands::assign_todo_activity,
            domains::todo::commands::start_todo_timer,
            domains::todo::commands::delete_todo,
            domains::todo::commands::mark_todo_read,
            domains::todo::commands::update_todo_tags,
            domains::todo::commands::save_todo_attachment,
            domains::todo::commands::get_todo_attachments,
            domains::todo::commands::get_todo_attachment_data,
            domains::todo::commands::delete_todo_attachment,
            domains::todo::commands::add_todo_checklist_item,
            domains::todo::commands::update_todo_checklist_item,
            domains::todo::commands::delete_todo_checklist_item,
            domains::gitlab::commands::get_gitlab_connections,
            domains::gitlab::commands::test_gitlab_connection,
            domains::gitlab::commands::create_gitlab_connection,
            domains::gitlab::commands::update_gitlab_connection,
            domains::gitlab::commands::delete_gitlab_connection,
            domains::gitlab::commands::search_gitlab_remote_projects,
            domains::gitlab::commands::get_gitlab_repos,
            domains::gitlab::commands::link_gitlab_repo,
            domains::gitlab::commands::update_gitlab_repo,
            domains::gitlab::commands::unlink_gitlab_repo,
            domains::gitlab::commands::sync_gitlab_repo,
            domains::gitlab::commands::sync_all_gitlab_repos,
            domains::jira::commands::get_jira_connections,
            domains::jira::commands::test_jira_connection,
            domains::jira::commands::create_jira_connection,
            domains::jira::commands::update_jira_connection,
            domains::jira::commands::delete_jira_connection,
            domains::jira::commands::search_jira_remote_projects,
            domains::jira::commands::get_jira_projects,
            domains::jira::commands::link_jira_project,
            domains::jira::commands::update_jira_project,
            domains::jira::commands::unlink_jira_project,
            domains::jira::commands::sync_jira_project,
            domains::jira::commands::sync_all_jira_projects,
            domains::integrations::commands::get_external_mapping_options,
            domains::integrations::commands::sync_all_integrations,
            domains::integrations::commands::sync_todo_status_to_external,
            domains::integrations::commands::sync_todo_due_date_to_external,
            domains::integrations::commands::sync_todo_priority_to_external,
            domains::integrations::commands::sync_todo_estimate_to_external,
            domains::integrations::commands::sync_todo_description_to_external,
            domains::integrations::commands::assign_external_todo_to_me,
            domains::integrations::commands::log_external_worklog,
            domains::integrations::commands::complete_external_todo,
            domains::integrations::commands::get_external_comments,
            domains::integrations::commands::add_external_comment,
            domains::integrations::commands::get_external_commits,
            domains::integrations::commands::fetch_gitlab_image,
            domains::integrations::commands::get_todo_external_label_options,
            domains::integrations::commands::update_todo_external_labels,
            domains::integrations::commands::get_jira_todo_transitions,
            domains::integrations::commands::transition_jira_todo,
            system::get_windows_accent_color,
            system::get_idle_time,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::compute_attention_actions;

    #[test]
    fn compute_attention_actions_handles_visibility_focus_and_urgency() {
        assert_eq!(
            compute_attention_actions(true, false, true, false),
            (false, false, false)
        );
        assert_eq!(
            compute_attention_actions(true, false, true, true),
            (false, true, false)
        );
        assert_eq!(
            compute_attention_actions(false, false, false, false),
            (true, false, false)
        );
        assert_eq!(
            compute_attention_actions(true, true, false, false),
            (true, false, false)
        );
        assert_eq!(
            compute_attention_actions(true, false, false, true),
            (false, true, true)
        );
        assert_eq!(
            compute_attention_actions(false, true, false, true),
            (true, true, true)
        );
    }
}
