@echo off
setlocal
title Arhiva Note

echo ============================================
echo   Arhiva Note - pornire aplicatie
echo ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [EROARE] Node.js nu este instalat.
    echo Descarca-l de la https://nodejs.org/ si reincearca.
    pause
    exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
    echo [EROARE] npm nu este disponibil in PATH.
    pause
    exit /b 1
)

cd /d "%~dp0"

if not exist "backend\node_modules" (
    echo [1/4] Instalez dependentele backend...
    pushd backend
    call npm install
    if errorlevel 1 ( echo [EROARE] npm install backend a esuat. & pause & popd & exit /b 1 )
    popd
) else (
    echo [1/4] Dependente backend deja instalate.
)

if not exist "frontend\node_modules" (
    echo [2/4] Instalez dependentele frontend...
    pushd frontend
    call npm install
    if errorlevel 1 ( echo [EROARE] npm install frontend a esuat. & pause & popd & exit /b 1 )
    popd
) else (
    echo [2/4] Dependente frontend deja instalate.
)

if not exist "data" mkdir data
if not exist "backups" mkdir backups

echo [3/4] Pornesc backend (port 5174)...
start "Arhiva Note - Backend" cmd /k "cd /d %~dp0backend && npm run dev"

echo [4/4] Pornesc frontend (port 5173)...
start "Arhiva Note - Frontend" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo Astept ca serverele sa porneasca...
timeout /t 6 /nobreak >nul

start "" "http://localhost:5173"

echo.
echo ============================================
echo   Aplicatia ruleaza la http://localhost:5173
echo   Inchide ferestrele de consola pentru oprire.
echo ============================================
endlocal
