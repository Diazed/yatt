use crate::error::AppError;

#[cfg(target_os = "windows")]
use std::mem::size_of;
#[cfg(target_os = "windows")]
use windows_sys::Win32::System::SystemInformation::GetTickCount;
#[cfg(target_os = "windows")]
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};
#[cfg(target_os = "windows")]
use winreg::enums::*;
#[cfg(target_os = "windows")]
use winreg::RegKey;

#[tauri::command]
pub fn get_idle_time() -> Result<u32, AppError> {
    #[cfg(target_os = "windows")]
    unsafe {
        let mut lii = LASTINPUTINFO {
            cbSize: size_of::<LASTINPUTINFO>() as u32,
            dwTime: 0,
        };
        if GetLastInputInfo(&mut lii) != 0 {
            let tick = GetTickCount();
            // GetTickCount and dwTime are in milliseconds
            let idle_ms = tick.wrapping_sub(lii.dwTime);
            return Ok(idle_ms / 1000); // Return in seconds
        }
        Err(AppError::new("GetLastInputInfo failed"))
    }

    #[cfg(not(target_os = "windows"))]
    {
        // TODO: Implement Linux (e.g. using xprintidle or wayland idle protocol) and macOS fallback
        // For now, return 0 to prevent crashes
        Ok(0)
    }
}

#[tauri::command]
pub fn get_windows_accent_color() -> Result<String, AppError> {
    #[cfg(target_os = "windows")]
    {
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let dwm = hkcu.open_subkey("SOFTWARE\\Microsoft\\Windows\\DWM")
            .map_err(|_| AppError::new("Could not open DWM registry key"))?;

        let colorization_color: u32 = dwm.get_value("ColorizationColor")
            .map_err(|_| AppError::new("Could not read ColorizationColor"))?;

        // The color is in ARGB format (AARRGGBB)
        // We only need RRGGBB
        let rgb = colorization_color & 0x00FFFFFF;
        Ok(format!("#{:06X}", rgb))
    }

    #[cfg(not(target_os = "windows"))]
    {
        // Fallback for Linux/macOS
        Ok("#1976D2".to_string())
    }
}

#[derive(Clone, Debug, PartialEq, Eq, serde::Serialize)]
pub struct IdleReturnPayload {
    pub idle_start_ms: i64,
    pub idle_end_ms: i64,
    pub away_seconds: i64,
}

#[derive(Default)]
pub struct IdleMonitorState {
    last_idle_secs: u32,
    idle_start_ms: Option<i64>,
}

impl IdleMonitorState {
    pub fn step(&mut self, now_ms: i64, idle_secs: u32) -> Option<IdleReturnPayload> {
        if idle_secs >= 10 && self.idle_start_ms.is_none() {
            self.idle_start_ms = Some(now_ms - (idle_secs as i64) * 1000);
        }

        let mut payload = None;
        if idle_secs < self.last_idle_secs {
            if let Some(start_ms) = self.idle_start_ms.take() {
                let end_ms = (now_ms - (idle_secs as i64) * 1000).max(start_ms);
                payload = Some(IdleReturnPayload {
                    idle_start_ms: start_ms,
                    idle_end_ms: end_ms,
                    away_seconds: (end_ms - start_ms) / 1000,
                });
            }
        }

        self.last_idle_secs = idle_secs;
        payload
    }
}

pub fn start_idle_monitor(app: tauri::AppHandle) {
    std::thread::spawn(move || {
        let mut state = IdleMonitorState::default();
        loop {
            std::thread::sleep(std::time::Duration::from_secs(2));
            let Ok(idle_secs) = get_idle_time() else {
                continue;
            };
            let now_ms = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_millis() as i64)
                .unwrap_or(0);

            if let Some(payload) = state.step(now_ms, idle_secs) {
                let _ = tauri::Emitter::emit(&app, "system-idle-return", payload);
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_idle_monitor_away_and_return_with_8s_idle() {
        let mut state = IdleMonitorState::default();
        // T=600_000ms: user has been idle for 600s
        assert_eq!(state.step(600_000, 600), None);
        // T=610_000ms: user returns, idle_secs drops to 8s
        let payload = state.step(610_000, 8).expect("expected idle return payload");
        assert_eq!(payload.idle_start_ms, 0);
        assert_eq!(payload.idle_end_ms, 602_000);
        assert_eq!(payload.away_seconds, 602);
    }

    #[test]
    fn test_idle_monitor_short_idle_ignored() {
        let mut state = IdleMonitorState::default();
        assert_eq!(state.step(10_000, 5), None);
        assert_eq!(state.step(12_000, 9), None);
        assert_eq!(state.step(14_000, 1), None);
    }

    #[test]
    fn test_idle_monitor_no_double_emit() {
        let mut state = IdleMonitorState::default();
        assert_eq!(state.step(100_000, 20), None);
        assert!(state.step(105_000, 3).is_some());
        // Subsequent drop from 3 to 0 should not emit again
        assert_eq!(state.step(107_000, 0), None);
    }
}
