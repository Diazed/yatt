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
        Ok(0)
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
