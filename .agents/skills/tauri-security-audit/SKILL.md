---
name: tauri-security-audit
description: >-
  Security audit runbook for Rust + Tauri desktop applications using OAuth 2.0
  and React/Vite. Checks dependency vulnerabilities, Tauri CSP and capabilities,
  OAuth PKCE & token storage, XSS/injection, and secret hygiene for work environments.
---

# Tauri Desktop Security Audit

Run this checklist before deploying or using the application in a corporate/work environment.

## 1. Dependency & Supply-Chain Audit
- Run `npm audit` to identify vulnerable JavaScript/build dependencies.
- Run `cargo audit` (if `cargo-audit` is installed) or inspect `src-tauri/Cargo.lock` for known RustSec advisories.
- Verify `package-lock.json` and `src-tauri/Cargo.lock` are committed for reproducible builds.

## 2. Tauri Configuration & Capabilities (`src-tauri/tauri.conf.json`, `src-tauri/capabilities/`)
- **Content Security Policy (CSP)**: Ensure `app.security.csp` is NOT `null`. Restrict `default-src`, `script-src`, `img-src`, and `connect-src` to `'self'` and required origins only.
- **Least-Privilege Capabilities**: Audit `src-tauri/capabilities/*.json` to ensure only necessary window/core permissions are granted (no broad shell, fs, or http wildcards).
- **Custom Protocol / External URLs**: Verify any `open_external_url` command strictly allows `https://` only.

## 3. OAuth 2.0 & Credential Hygiene (`src-tauri/src/google_calendar.rs`)
- **PKCE & State**: Confirm OAuth uses `S256` PKCE, cryptographic random `state`, and binds only to `127.0.0.1:0` (never `0.0.0.0`).
- **Local Callback HTML**: Ensure any query parameters rendered in the local callback HTML (e.g., `error`) are HTML-escaped to prevent reflected XSS.
- **Token & Secret Storage**: Check how `access_token`, `refresh_token`, and `client_secret` are persisted. For enterprise/work machines, prefer OS-backed encryption (Windows DPAPI / Credential Manager via `windows` or `keyring` crate) rather than plaintext JSON.
- **Git Hygiene**: Verify `.gitignore` excludes `.env*`, `session.json`, `settings.json`, `*.key`, `*.pem`, `node_modules/`, and `src-tauri/target/`.

## 4. Frontend XSS & Data Handling (`src/`)
- Search for `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `new Function` in `src/`.
- Verify external links (e.g., Google Meet `hangoutLink`) are validated before opening.

## 5. Remediation & Verification
- Fix any High/Critical findings, re-run `npm audit`, `npm run build`, and `cargo check --manifest-path src-tauri/Cargo.toml`, and summarize residual risks.
