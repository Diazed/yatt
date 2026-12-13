use serde::Deserialize;
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    App, AppHandle, Emitter, Manager, Result, Window, WindowEvent,
};

#[derive(Debug, Clone, Deserialize)]
pub struct TrayRecentActivity {
    pub id: String,
    pub label: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct TrayUpcomingMeeting {
    pub id: String,
    pub name: String,
    pub remaining_text: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct TrayMenuState {
    pub active_label: Option<String>,
    pub elapsed_text: Option<String>,
    pub is_paused: bool,
    pub recent_activities: Vec<TrayRecentActivity>,
    pub upcoming_meeting: Option<TrayUpcomingMeeting>,
}

pub fn restore_main_window(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

fn emit_to_main<S: serde::Serialize + Clone>(app: &AppHandle, event: &str, payload: S) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.emit(event, payload);
    }
}

pub fn build_tray_menu(app: &AppHandle, state: Option<&TrayMenuState>) -> Result<Menu<tauri::Wry>> {
    let menu = Menu::new(app)?;

    let active_pair = state.and_then(|s| s.active_label.as_deref().map(|label| (s, label)));
    let status_text = match active_pair {
        Some((s, label)) => {
            let elapsed = s.elapsed_text.as_deref().unwrap_or("0m");
            if s.is_paused {
                format!("⏸ {} · {} · Pausiert", label, elapsed)
            } else {
                format!("● {} · {}", label, elapsed)
            }
        }
        None => "Kein Timer aktiv".to_string(),
    };
    let status_item = MenuItem::with_id(app, "status", status_text, false, None::<&str>)?;
    menu.append(&status_item)?;

    if let Some((s, _)) = active_pair {
        let pause_label = if s.is_paused { "Fortsetzen" } else { "Pause" };
        let pause_item = MenuItem::with_id(app, "toggle_pause", pause_label, true, None::<&str>)?;
        let stop_item = MenuItem::with_id(app, "stop_timer", "Timer beenden", true, None::<&str>)?;
        menu.append(&pause_item)?;
        menu.append(&stop_item)?;
    }

    if let Some(m) = state.and_then(|s| s.upcoming_meeting.as_ref()) {
        let sep = PredefinedMenuItem::separator(app)?;
        let header_text = format!("📅 {} · {}", m.name, m.remaining_text);
        let header_item = MenuItem::with_id(app, "meeting_header", header_text, false, None::<&str>)?;
        let start_id = format!("meeting_start:{}", m.id);
        let dismiss_id = format!("meeting_dismiss:{}", m.id);
        let start_item = MenuItem::with_id(app, start_id, "Meeting jetzt starten", true, None::<&str>)?;
        let dismiss_item = MenuItem::with_id(app, dismiss_id, "Meeting abgesagt", true, None::<&str>)?;
        menu.append(&sep)?;
        menu.append(&header_item)?;
        menu.append(&start_item)?;
        menu.append(&dismiss_item)?;
    }

    if let Some(s) = state.filter(|s| !s.recent_activities.is_empty()) {
        let sep = PredefinedMenuItem::separator(app)?;
        let header_item = MenuItem::with_id(app, "recent_header", "Letzte Tätigkeiten", false, None::<&str>)?;
        menu.append(&sep)?;
        menu.append(&header_item)?;
        for act in s.recent_activities.iter().take(5) {
            let item_id = format!("start_activity:{}", act.id);
            let item = MenuItem::with_id(app, item_id, &act.label, true, None::<&str>)?;
            menu.append(&item)?;
        }
    }

    let footer_sep = PredefinedMenuItem::separator(app)?;
    let show_item = MenuItem::with_id(app, "show", "Öffnen", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "quit", "Beenden", true, None::<&str>)?;
    menu.append(&footer_sep)?;
    menu.append(&show_item)?;
    menu.append(&quit_item)?;

    Ok(menu)
}

fn handle_tray_menu_event(app: &AppHandle, id: &str) {
    match id {
        "show" => restore_main_window(app),
        "quit" => {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.emit("tray-quit-requested", ());
            } else {
                app.exit(0);
            }
        }
        "toggle_pause" => emit_to_main(app, "tray-toggle-pause", ()),
        "stop_timer" => emit_to_main(app, "tray-stop-timer", ()),
        _ => {
            if let Some(activity_id) = id.strip_prefix("start_activity:") {
                emit_to_main(app, "tray-start-activity", activity_id);
            } else if let Some(meeting_id) = id.strip_prefix("meeting_start:") {
                emit_to_main(app, "tray-meeting-start", meeting_id);
            } else if let Some(meeting_id) = id.strip_prefix("meeting_dismiss:") {
                emit_to_main(app, "tray-meeting-dismiss", meeting_id);
            }
        }
    }
}

#[tauri::command]
pub fn update_tray_menu(app: AppHandle, state: TrayMenuState) -> std::result::Result<(), String> {
    let menu = build_tray_menu(&app, Some(&state)).map_err(|e| e.to_string())?;
    if let Some(tray) = app.tray_by_id("main-tray") {
        tray.set_menu(Some(menu)).map_err(|e| e.to_string())?;
        let tooltip = match state.active_label.as_deref() {
            Some(label) => {
                let elapsed = state.elapsed_text.as_deref().unwrap_or("0m");
                format!("YATT · {} · {}", label, elapsed)
            }
            None => "YATT – Yet Another Time Tracker".to_string(),
        };
        tray.set_tooltip(Some(tooltip)).map_err(|e| e.to_string())?;
    }
    Ok(())
}

pub fn setup_tray(app: &App) -> Result<()> {
    let menu = build_tray_menu(app.handle(), None)?;

    let mut builder = TrayIconBuilder::with_id("main-tray")
        .tooltip("YATT – Yet Another Time Tracker")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| handle_tray_menu_event(app, event.id.as_ref()))
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                restore_main_window(tray.app_handle());
            }
        });

    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }

    builder.build(app)?;
    Ok(())
}

pub fn handle_window_event(window: &Window, event: &WindowEvent) {
    if let WindowEvent::Resized(_) = event {
        if window.label() == "main" && window.is_minimized().unwrap_or(false) {
            let mut conn = crate::db::establish_connection();
            let minimize_to_tray = crate::domains::setting::repository::get_bool_setting(
                &mut conn,
                "minimize_to_tray",
                false,
            );
            if minimize_to_tray {
                let _ = window.hide();
            }
        }
    }
}
