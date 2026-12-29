#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod google_calendar;

use google_calendar::{
    create_event, delete_event, fetch_calendars, fetch_events, get_auth_status, open_external_url,
    save_oauth_config, sign_out, start_google_sign_in, update_event,
};
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

fn settings_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data dir: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create app data dir: {e}"))?;
    Ok(dir.join("settings.json"))
}

#[tauri::command]
fn load_settings(app: AppHandle) -> Result<Option<serde_json::Value>, String> {
    let path = settings_path(&app)?;
    if !path.exists() {
        return Ok(None);
    }
    let data = fs::read_to_string(&path).map_err(|e| format!("Failed to read settings: {e}"))?;
    let parsed: serde_json::Value =
        serde_json::from_str(&data).map_err(|e| format!("Failed to parse settings: {e}"))?;
    Ok(Some(parsed))
}

#[tauri::command]
fn save_settings(app: AppHandle, settings: serde_json::Value) -> Result<(), String> {
    let path = settings_path(&app)?;
    let data =
        serde_json::to_string_pretty(&settings).map_err(|e| format!("Serialize error: {e}"))?;
    fs::write(&path, data).map_err(|e| format!("Failed to write settings: {e}"))
}

#[tauri::command]
fn get_auto_start() -> Result<bool, String> {
    #[cfg(windows)]
    {
        use winreg::enums::HKEY_CURRENT_USER;
        use winreg::RegKey;
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let run = hkcu
            .open_subkey("Software\\Microsoft\\Windows\\CurrentVersion\\Run")
            .map_err(|e| format!("Failed to open Run key: {e}"))?;
        let val: Result<String, _> = run.get_value("GlassmorphicCalendar");
        return Ok(val.is_ok());
    }
    #[cfg(not(windows))]
    Ok(false)
}

#[tauri::command]
fn set_auto_start(enabled: bool) -> Result<bool, String> {
    #[cfg(windows)]
    {
        use winreg::enums::{HKEY_CURRENT_USER, KEY_SET_VALUE};
        use winreg::RegKey;
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let run = hkcu
            .open_subkey_with_flags("Software\\Microsoft\\Windows\\CurrentVersion\\Run", KEY_SET_VALUE)
            .map_err(|e| format!("Failed to open Run key: {e}"))?;
        if enabled {
            let exe = std::env::current_exe()
                .map_err(|e| format!("Failed to resolve executable path: {e}"))?;
            let quoted = format!("\"{}\"", exe.display());
            run.set_value("GlassmorphicCalendar", &quoted)
                .map_err(|e| format!("Failed to enable auto-start: {e}"))?;
        } else {
            let _ = run.delete_value("GlassmorphicCalendar");
        }
        return Ok(enabled);
    }
    #[cfg(not(windows))]
    Ok(false)
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![
            get_auth_status,
            open_external_url,
            save_oauth_config,
            start_google_sign_in,
            sign_out,
            fetch_calendars,
            fetch_events,
            create_event,
            update_event,
            delete_event,
            load_settings,
            save_settings,
            get_auto_start,
            set_auto_start,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
