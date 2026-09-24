@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

if "%~1"=="" (
    echo Utilizare: restore.bat ^<fisier.db^>
    echo Exemplu:   restore.bat backups\archive-2026-01-01_10-00-00.db
    exit /b 1
)

if not exist "%~1" (
    echo [EROARE] Fisierul %~1 nu exista.
    pause
    exit /b 1
)

if not exist "data" mkdir data
if not exist "backups" mkdir backups

if exist "data\archive.db" (
    for /f "tokens=2 delims==" %%a in ('"wmic os get localdatetime /value"') do set dt=%%a
    set ts=!dt:~0,4!-!dt:~4,2!-!dt:~6,2!_!dt:~8,2!-!dt:~10,2!-!dt:~12,2!
    copy /Y "data\archive.db" "backups\pre-restore-!ts!.db" >nul
    echo Backup de siguranta creat: backups\pre-restore-!ts!.db
)

copy /Y "%~1" "data\archive.db" >nul
if errorlevel 1 (
    echo [EROARE] Restore-ul a esuat.
    pause
    exit /b 1
)

echo Restore reusit din %~1
endlocal
