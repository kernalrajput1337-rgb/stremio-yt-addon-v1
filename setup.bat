@echo off
setlocal EnableDelayedExpansion
chcp 65001 >nul 2>&1
title YouTube → Stremio Addon — Setup

echo.
echo  ============================================================
echo   YouTube -^> Stremio Addon — Setup
echo  ============================================================
echo.

REM --- Check for bun ---
where bun >nul 2>&1
if !errorlevel! neq 0 (
    echo  [!] bun not found. Installing bun...
    echo.
    powershell -Command "irm bun.sh/install.ps1 | iex"
    if !errorlevel! neq 0 (
        echo.
        echo  [X] Failed to install bun automatically.
        echo      Please install it manually from https://bun.sh
        echo      Then re-run setup.bat
        echo.
        pause
        exit /b 1
    )
    REM Refresh PATH for this session
    set "PATH=%USERPROFILE%\.bun;%PATH%"
    echo  [v] bun installed
    echo.
)

echo  [1/4] Installing dependencies...
echo     bun install
echo.
call bun install
if !errorlevel! neq 0 (
    echo.
    echo  [X] Dependency install failed.
    pause
    exit /b 1
)
echo.

echo  [2/4] Creating .env file if missing...
if not exist ".env" (
    copy ".env.example" ".env" >nul
    echo  [v] .env created from .env.example
) else (
    echo  [v] .env already exists
)
echo.

echo  [3/4] Generating Prisma client...
echo     bunx prisma generate
echo.
call bunx prisma generate
if !errorlevel! neq 0 (
    echo.
    echo  [X] Prisma generate failed.
    pause
    exit /b 1
)
echo.

echo  [4/4] Creating database...
echo     bunx prisma db push
echo.
call bunx prisma db push
if !errorlevel! neq 0 (
    echo.
    echo  [X] Database setup failed.
    pause
    exit /b 1
)
echo.

echo  ============================================================
echo   Setup complete!
echo  ============================================================
echo.
echo   Next: run start.bat to launch the addon.
echo.
echo   Then open http://localhost:3000 in your browser
echo   to configure channels and add to Stremio.
echo.
pause
