@echo off
setlocal
cd /d "%~dp0"

if not exist "data\archive.db" (
    echo [EROARE] data\archive.db nu exista. Porneste aplicatia macar o data.
    pause
    exit /b 1
)

if not exist "backups" mkdir backups

for /f "tokens=2 delims==" %%a in ('"wmic os get localdatetime /value"') do set dt=%%a
set ts=%dt:~0,4%-%dt:~4,2%-%dt:~6,2%_%dt:~8,2%-%dt:~10,2%-%dt:~12,2%

set target=backups\archive-%ts%.db
copy /Y "data\archive.db" "%target%" >nul
if errorlevel 1 (
    echo [EROARE] Backup-ul a esuat.
    pause
    exit /b 1
)

echo Backup creat: %target%
endlocal
