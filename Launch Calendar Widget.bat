@echo off
setlocal
set "EXE=%~dp0src-tauri\target\release\neumorphic-gcal-widget.exe"

if exist "%EXE%" (
    start "" "%EXE%"
    exit /b 0
)

echo Release executable not found. Building Tauri desktop widget...
cd /d "%~dp0"
call npx tauri build --no-bundle
if exist "%EXE%" (
    start "" "%EXE%"
) else (
    echo Build failed. Starting dev mode instead...
    call npm run tauri dev
)
