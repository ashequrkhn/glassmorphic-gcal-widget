use base64::{engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD}, Engine};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpListener;
use url::Url;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct OAuthSession {
    pub client_id: String,
    pub client_secret: String,
    pub access_token: Option<String>,
    pub refresh_token: Option<String>,
    pub expires_at: Option<i64>,
    pub user_email: Option<String>,
    pub user_name: Option<String>,
    pub user_picture: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthStatus {
    pub signed_in: bool,
    pub has_client_id: bool,
    pub client_id: String,
    pub has_client_secret: bool,
    pub user_email: Option<String>,
    pub user_name: Option<String>,
    pub user_picture: Option<String>,
}

impl From<&OAuthSession> for AuthStatus {
    fn from(s: &OAuthSession) -> Self {
        Self {
            signed_in: s.access_token.is_some() || s.refresh_token.is_some(),
            has_client_id: !s.client_id.trim().is_empty(),
            client_id: s.client_id.clone(),
            has_client_secret: !s.client_secret.trim().is_empty(),
            user_email: s.user_email.clone(),
            user_name: s.user_name.clone(),
            user_picture: s.user_picture.clone(),
        }
    }
}

#[derive(Debug, Deserialize)]
struct TokenResponse {
    access_token: String,
    refresh_token: Option<String>,
    expires_in: Option<i64>,
}

#[derive(Debug, Deserialize)]
struct UserInfo {
    email: Option<String>,
    name: Option<String>,
    picture: Option<String>,
}

fn session_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data dir: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create app data dir: {e}"))?;
    Ok(dir.join("session.json"))
}

#[cfg(windows)]
fn dpapi_protect(plaintext: &[u8]) -> Result<Vec<u8>, String> {
    use std::ptr;
    use windows_sys::Win32::Foundation::LocalFree;
    use windows_sys::Win32::Security::Cryptography::{CryptProtectData, CRYPT_INTEGER_BLOB};

    let mut input = CRYPT_INTEGER_BLOB {
        cbData: plaintext.len() as u32,
        pbData: plaintext.as_ptr() as *mut u8,
    };
    let mut output = CRYPT_INTEGER_BLOB {
        cbData: 0,
        pbData: ptr::null_mut(),
    };
    let ok = unsafe {
        CryptProtectData(
            &mut input,
            ptr::null(),
            ptr::null_mut(),
            ptr::null_mut(),
            ptr::null_mut(),
            0,
            &mut output,
        )
    };
    if ok == 0 {
        return Err("Windows DPAPI encryption failed.".to_string());
    }
    let slice = unsafe { std::slice::from_raw_parts(output.pbData, output.cbData as usize) };
    let result = slice.to_vec();
    unsafe {
        LocalFree(output.pbData as _);
    }
    Ok(result)
}

#[cfg(windows)]
fn dpapi_unprotect(ciphertext: &[u8]) -> Result<Vec<u8>, String> {
    use std::ptr;
    use windows_sys::Win32::Foundation::LocalFree;
    use windows_sys::Win32::Security::Cryptography::{CryptUnprotectData, CRYPT_INTEGER_BLOB};

    let mut input = CRYPT_INTEGER_BLOB {
        cbData: ciphertext.len() as u32,
        pbData: ciphertext.as_ptr() as *mut u8,
    };
    let mut output = CRYPT_INTEGER_BLOB {
        cbData: 0,
        pbData: ptr::null_mut(),
    };
    let ok = unsafe {
        CryptUnprotectData(
            &mut input,
            ptr::null_mut(),
            ptr::null_mut(),
            ptr::null_mut(),
            ptr::null_mut(),
            0,
            &mut output,
        )
    };
    if ok == 0 {
        return Err("Windows DPAPI decryption failed.".to_string());
    }
    let slice = unsafe { std::slice::from_raw_parts(output.pbData, output.cbData as usize) };
    let result = slice.to_vec();
    unsafe {
        LocalFree(output.pbData as _);
    }
    Ok(result)
}

pub fn load_session(app: &AppHandle) -> Result<OAuthSession, String> {
    let path = session_path(app)?;
    if !path.exists() {
        return Ok(OAuthSession::default());
    }
    let data = fs::read_to_string(&path).map_err(|e| format!("Failed to read session: {e}"))?;
    let trimmed = data.trim();

    #[cfg(windows)]
    if let Some(b64) = trimmed.strip_prefix("dpapi:") {
        let encrypted = STANDARD
            .decode(b64)
            .map_err(|e| format!("Failed to decode encrypted session: {e}"))?;
        let decrypted = dpapi_unprotect(&encrypted)?;
        let json_str = String::from_utf8(decrypted)
            .map_err(|e| format!("Invalid UTF-8 in decrypted session: {e}"))?;
        return serde_json::from_str(&json_str)
            .map_err(|e| format!("Failed to parse session: {e}"));
    }

    // Migrate legacy plaintext session.json to DPAPI on first load (Windows only)
    let session: OAuthSession =
        serde_json::from_str(trimmed).map_err(|e| format!("Failed to parse session: {e}"))?;
    #[cfg(windows)]
    {
        let _ = save_session(app, &session);
    }
    Ok(session)
}

pub fn save_session(app: &AppHandle, session: &OAuthSession) -> Result<(), String> {
    let path = session_path(app)?;
    let tmp_path = path.with_extension("json.tmp");
    let data =
        serde_json::to_string_pretty(session).map_err(|e| format!("Failed to serialize: {e}"))?;

    #[cfg(windows)]
    {
        let encrypted = dpapi_protect(data.as_bytes())?;
        let encoded = format!("dpapi:{}", STANDARD.encode(encrypted));
        fs::write(&tmp_path, encoded).map_err(|e| format!("Failed to write session: {e}"))?;
        return fs::rename(&tmp_path, &path)
            .map_err(|e| format!("Failed to finalize session: {e}"));
    }

    #[cfg(not(windows))]
    {
        fs::write(&tmp_path, data).map_err(|e| format!("Failed to write session: {e}"))?;
        fs::rename(&tmp_path, &path).map_err(|e| format!("Failed to finalize session: {e}"))
    }
}

fn random_urlsafe(len_bytes: usize) -> Result<String, String> {
    let mut buf = vec![0u8; len_bytes];
    getrandom::getrandom(&mut buf).map_err(|e| format!("RNG error: {e}"))?;
    Ok(URL_SAFE_NO_PAD.encode(&buf))
}

fn pkce_challenge(verifier: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(verifier.as_bytes());
    let digest = hasher.finalize();
    URL_SAFE_NO_PAD.encode(digest)
}

async fn get_valid_token(app: &AppHandle) -> Result<String, String> {
    let mut session = load_session(app)?;
    let now = chrono::Utc::now().timestamp();

    if let (Some(token), Some(exp)) = (&session.access_token, session.expires_at) {
        if exp > now + 60 {
            return Ok(token.clone());
        }
    }

    let refresh_token = session
        .refresh_token
        .clone()
        .ok_or_else(|| "Not signed in or refresh token missing. Please sign in.".to_string())?;

    if session.client_id.trim().is_empty() {
        return Err("Google OAuth Client ID is not configured.".to_string());
    }

    let client = reqwest::Client::new();
    let mut params = vec![
        ("client_id", session.client_id.as_str()),
        ("grant_type", "refresh_token"),
        ("refresh_token", refresh_token.as_str()),
    ];
    if !session.client_secret.trim().is_empty() {
        params.push(("client_secret", session.client_secret.as_str()));
    }

    let resp = client
        .post("https://oauth2.googleapis.com/token")
        .form(&params)
        .send()
        .await
        .map_err(|e| format!("Token refresh request failed: {e}"))?;

    if !resp.status().is_success() {
        let body = resp.text().await.unwrap_or_default();
        return Err(format!("Token refresh failed: {body}"));
    }

    let token_res: TokenResponse = resp
        .json()
        .await
        .map_err(|e| format!("Invalid token refresh response: {e}"))?;

    session.access_token = Some(token_res.access_token.clone());
    session.expires_at = Some(now + token_res.expires_in.unwrap_or(3600));
    if let Some(new_refresh) = token_res.refresh_token {
        session.refresh_token = Some(new_refresh);
    }
    save_session(app, &session)?;

    Ok(token_res.access_token)
}

fn html_escape(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

#[tauri::command]
pub fn open_external_url(url: String) -> Result<(), String> {
    let parsed = Url::parse(url.trim()).map_err(|e| format!("Invalid URL: {e}"))?;
    if parsed.scheme() != "https" || !parsed.has_host() {
        return Err("Only valid https:// URLs are allowed.".to_string());
    }
    open::that(parsed.as_str()).map_err(|e| format!("Failed to open browser: {e}"))
}

#[tauri::command]
pub fn get_auth_status(app: AppHandle) -> Result<AuthStatus, String> {
    let session = load_session(&app)?;
    Ok(AuthStatus::from(&session))
}

#[tauri::command]
pub fn save_oauth_config(
    app: AppHandle,
    client_id: String,
    client_secret: String,
) -> Result<AuthStatus, String> {
    let mut session = load_session(&app)?;
    session.client_id = client_id.trim().to_string();
    if !client_secret.trim().is_empty() {
        session.client_secret = client_secret.trim().to_string();
    }
    save_session(&app, &session)?;
    Ok(AuthStatus::from(&session))
}

#[tauri::command]
pub async fn start_google_sign_in(app: AppHandle) -> Result<AuthStatus, String> {
    let mut session = load_session(&app)?;
    if session.client_id.trim().is_empty() {
        return Err(
            "Please enter your Google OAuth Client ID in Settings > Account before signing in."
                .to_string(),
        );
    }

    let listener = TcpListener::bind("127.0.0.1:0")
        .await
        .map_err(|e| format!("Failed to bind local OAuth callback port: {e}"))?;
    let port = listener
        .local_addr()
        .map_err(|e| format!("Failed to get callback port: {e}"))?
        .port();
    let redirect_uri = format!("http://127.0.0.1:{port}/callback");

    let verifier = random_urlsafe(32)?;
    let challenge = pkce_challenge(&verifier);
    let state = random_urlsafe(16)?;

    let mut auth_url = Url::parse("https://accounts.google.com/o/oauth2/v2/auth")
        .map_err(|e| format!("URL parse error: {e}"))?;
    auth_url
        .query_pairs_mut()
        .append_pair("client_id", &session.client_id)
        .append_pair("redirect_uri", &redirect_uri)
        .append_pair("response_type", "code")
        .append_pair(
            "scope",
            "https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile",
        )
        .append_pair("code_challenge", &challenge)
        .append_pair("code_challenge_method", "S256")
        .append_pair("state", &state)
        .append_pair("access_type", "offline")
        .append_pair("prompt", "consent");

    open::that(auth_url.as_str())
        .map_err(|e| format!("Failed to open browser for Google Sign-In: {e}"))?;

    // Wait up to 3 minutes for the /callback request (ignoring /favicon.ico etc.)
    let deadline = tokio::time::Instant::now() + std::time::Duration::from_secs(180);
    let (mut socket, path_part) = loop {
        let (mut sock, _) = tokio::time::timeout_at(deadline, listener.accept())
            .await
            .map_err(|_| "Google Sign-In timed out after 3 minutes.".to_string())?
            .map_err(|e| format!("Failed to accept callback connection: {e}"))?;

        let mut buf = vec![0u8; 4096];
        let n = sock
            .read(&mut buf)
            .await
            .map_err(|e| format!("Failed to read callback request: {e}"))?;
        let req_str = String::from_utf8_lossy(&buf[..n]);
        let first_line = req_str.lines().next().unwrap_or("");
        let part = first_line.split_whitespace().nth(1).unwrap_or("/").to_string();

        if part.starts_with("/callback") {
            break (sock, part);
        }
        let _ = sock
            .write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
            .await;
    };

    let callback_url = Url::parse(&format!("http://127.0.0.1:{port}{path_part}"))
        .map_err(|e| format!("Invalid callback URL: {e}"))?;
    let query_params: HashMap<String, String> = callback_url.query_pairs().into_owned().collect();

    if let Some(err) = query_params.get("error") {
        let safe_err = html_escape(err);
        let html = format!(
            "<html><body style='font-family:sans-serif;background:#e6e9ef;color:#2d3748;display:flex;align-items:center;justify-content:center;height:100vh'><div><h2>Sign-in cancelled</h2><p>Error: {safe_err}</p><p>You can close this tab.</p></div></body></html>"
        );
        let response = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
            html.len(),
            html
        );
        let _ = socket.write_all(response.as_bytes()).await;
        return Err(format!("Google Sign-In error: {err}"));
    }

    let returned_state = query_params
        .get("state")
        .ok_or_else(|| "Missing OAuth state parameter".to_string())?;
    if returned_state != &state {
        return Err("OAuth state mismatch. Please try again.".to_string());
    }

    let code = query_params
        .get("code")
        .ok_or_else(|| "Missing authorization code".to_string())?
        .clone();

    let success_html = "<html><body style='font-family:system-ui,sans-serif;background:#e6e9ef;color:#2d3748;display:flex;align-items:center;justify-content:center;height:100vh;margin:0'><div style='background:#e6e9ef;padding:32px 40px;border-radius:24px;box-shadow:10px 10px 20px #c2c8d4,-10px -10px 20px #ffffff;text-align:center'><h2 style='margin:0 0 8px;color:#4f6ef7'>Signed in to Google Calendar</h2><p style='margin:0;color:#64748b'>You can close this browser tab and return to your desktop widget.</p></div></body></html>";
    let response = format!(
        "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
        success_html.len(),
        success_html
    );
    let _ = socket.write_all(response.as_bytes()).await;

    // Exchange authorization code for tokens
    let client = reqwest::Client::new();
    let mut params = vec![
        ("client_id", session.client_id.as_str()),
        ("code", code.as_str()),
        ("code_verifier", verifier.as_str()),
        ("grant_type", "authorization_code"),
        ("redirect_uri", redirect_uri.as_str()),
    ];
    if !session.client_secret.trim().is_empty() {
        params.push(("client_secret", session.client_secret.as_str()));
    }

    let token_resp = client
        .post("https://oauth2.googleapis.com/token")
        .form(&params)
        .send()
        .await
        .map_err(|e| format!("Token exchange failed: {e}"))?;

    if !token_resp.status().is_success() {
        let err_body = token_resp.text().await.unwrap_or_default();
        return Err(format!("Token exchange error: {err_body}"));
    }

    let token_data: TokenResponse = token_resp
        .json()
        .await
        .map_err(|e| format!("Failed to parse token response: {e}"))?;

    let now = chrono::Utc::now().timestamp();
    session.access_token = Some(token_data.access_token.clone());
    session.expires_at = Some(now + token_data.expires_in.unwrap_or(3600));
    if let Some(rt) = token_data.refresh_token {
        session.refresh_token = Some(rt);
    }

    // Fetch user info
    if let Ok(ui_resp) = client
        .get("https://www.googleapis.com/oauth2/v2/userinfo")
        .bearer_auth(&token_data.access_token)
        .send()
        .await
    {
        if let Ok(info) = ui_resp.json::<UserInfo>().await {
            session.user_email = info.email;
            session.user_name = info.name;
            session.user_picture = info.picture;
        }
    }

    save_session(&app, &session)?;
    Ok(AuthStatus::from(&session))
}

#[tauri::command]
pub async fn sign_out(app: AppHandle) -> Result<AuthStatus, String> {
    let mut session = load_session(&app)?;
    if let Some(token) = session.access_token.take().or(session.refresh_token.clone()) {
        let client = reqwest::Client::new();
        let _ = client
            .post("https://oauth2.googleapis.com/revoke")
            .form(&[("token", token.as_str())])
            .send()
            .await;
    }
    session.access_token = None;
    session.refresh_token = None;
    session.expires_at = None;
    session.user_email = None;
    session.user_name = None;
    session.user_picture = None;
    save_session(&app, &session)?;
    Ok(AuthStatus::from(&session))
}

#[tauri::command]
pub async fn fetch_calendars(app: AppHandle) -> Result<serde_json::Value, String> {
    let token = get_valid_token(&app).await?;
    let client = reqwest::Client::new();
    let resp = client
        .get("https://www.googleapis.com/calendar/v3/users/me/calendarList")
        .bearer_auth(&token)
        .send()
        .await
        .map_err(|e| format!("Failed to fetch calendars: {e}"))?;

    if !resp.status().is_success() {
        let text = resp.text().await.unwrap_or_default();
        return Err(format!("Google Calendar API error: {text}"));
    }

    resp.json::<serde_json::Value>()
        .await
        .map_err(|e| format!("Failed to parse calendar list: {e}"))
}

#[tauri::command]
pub async fn fetch_events(
    app: AppHandle,
    calendar_id: String,
    time_min: String,
    time_max: String,
) -> Result<serde_json::Value, String> {
    let token = get_valid_token(&app).await?;
    let client = reqwest::Client::new();
    let encoded_id: String = url::form_urlencoded::byte_serialize(calendar_id.as_bytes()).collect();
    let endpoint = format!(
        "https://www.googleapis.com/calendar/v3/calendars/{encoded_id}/events"
    );

    let resp = client
        .get(&endpoint)
        .bearer_auth(&token)
        .query(&[
            ("timeMin", time_min.as_str()),
            ("timeMax", time_max.as_str()),
            ("singleEvents", "true"),
            ("orderBy", "startTime"),
            ("maxResults", "250"),
        ])
        .send()
        .await
        .map_err(|e| format!("Failed to fetch events: {e}"))?;

    if !resp.status().is_success() {
        let text = resp.text().await.unwrap_or_default();
        return Err(format!("Google Calendar events error: {text}"));
    }

    resp.json::<serde_json::Value>()
        .await
        .map_err(|e| format!("Failed to parse events: {e}"))
}

#[tauri::command]
pub async fn create_event(
    app: AppHandle,
    calendar_id: String,
    payload: serde_json::Value,
    add_conference: bool,
) -> Result<serde_json::Value, String> {
    let token = get_valid_token(&app).await?;
    let client = reqwest::Client::new();
    let encoded_id: String = url::form_urlencoded::byte_serialize(calendar_id.as_bytes()).collect();
    let endpoint = format!(
        "https://www.googleapis.com/calendar/v3/calendars/{encoded_id}/events"
    );

    let mut req = client.post(&endpoint).bearer_auth(&token).json(&payload);
    if add_conference {
        req = req.query(&[("conferenceDataVersion", "1")]);
    }

    let resp = req
        .send()
        .await
        .map_err(|e| format!("Failed to create event: {e}"))?;

    if !resp.status().is_success() {
        let text = resp.text().await.unwrap_or_default();
        return Err(format!("Failed to create event: {text}"));
    }

    resp.json::<serde_json::Value>()
        .await
        .map_err(|e| format!("Failed to parse created event: {e}"))
}

#[tauri::command]
pub async fn update_event(
    app: AppHandle,
    calendar_id: String,
    event_id: String,
    payload: serde_json::Value,
) -> Result<serde_json::Value, String> {
    let token = get_valid_token(&app).await?;
    let client = reqwest::Client::new();
    let encoded_cal: String = url::form_urlencoded::byte_serialize(calendar_id.as_bytes()).collect();
    let encoded_evt: String = url::form_urlencoded::byte_serialize(event_id.as_bytes()).collect();
    let endpoint = format!(
        "https://www.googleapis.com/calendar/v3/calendars/{encoded_cal}/events/{encoded_evt}"
    );

    let resp = client
        .patch(&endpoint)
        .bearer_auth(&token)
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("Failed to update event: {e}"))?;

    if !resp.status().is_success() {
        let text = resp.text().await.unwrap_or_default();
        return Err(format!("Failed to update event: {text}"));
    }

    resp.json::<serde_json::Value>()
        .await
        .map_err(|e| format!("Failed to parse updated event: {e}"))
}

#[tauri::command]
pub async fn delete_event(
    app: AppHandle,
    calendar_id: String,
    event_id: String,
) -> Result<(), String> {
    let token = get_valid_token(&app).await?;
    let client = reqwest::Client::new();
    let encoded_cal: String = url::form_urlencoded::byte_serialize(calendar_id.as_bytes()).collect();
    let encoded_evt: String = url::form_urlencoded::byte_serialize(event_id.as_bytes()).collect();
    let endpoint = format!(
        "https://www.googleapis.com/calendar/v3/calendars/{encoded_cal}/events/{encoded_evt}"
    );

    let resp = client
        .delete(&endpoint)
        .bearer_auth(&token)
        .send()
        .await
        .map_err(|e| format!("Failed to delete event: {e}"))?;

    if !resp.status().is_success() {
        let text = resp.text().await.unwrap_or_default();
        return Err(format!("Failed to delete event: {text}"));
    }

    Ok(())
}
