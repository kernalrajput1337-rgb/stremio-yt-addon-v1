@echo off
setlocal EnableDelayedExpansion
chcp 65001 >nul 2>&1
title YouTube → Stremio Addon — Running on port 3000

echo.
echo  ============================================================
echo   YouTube -^> Stremio Addon
echo  ============================================================
echo.

REM --- Check for bun ---
where bun >nul 2>&1
if !errorlevel! neq 0 (
    set "PATH=%USERPROFILE%\.bun;%PATH%"
)
where bun >nul 2>&1
if !errorlevel! neq 0 (
    echo  [X] bun not found. Run setup.bat first.
    pause
    exit /b 1
)

REM --- Check node_modules ---
if not exist "node_modules" (
    echo  [!] Dependencies not installed. Running setup first...
    echo.
    call bun install
    call bunx prisma generate
    call bunx prisma db push
    echo.
)

echo   Starting addon on http://localhost:3000
echo.
echo   - Config page:  http://localhost:3000
echo   - Manifest URL: http://localhost:3000/manifest.json
echo.
echo   Press Ctrl+C to stop the server.
echo  ============================================================
echo.

call bun run dev
pause
