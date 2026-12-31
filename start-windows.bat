@echo off
chcp 65001 >nul
cd /d "%~dp0"
where python >nul 2>nul
if %errorlevel%==0 (
  start "" http://localhost:4173
  python -m http.server 4173 --bind 127.0.0.1
  goto :eof
)
where py >nul 2>nul
if %errorlevel%==0 (
  start "" http://localhost:4173
  py -m http.server 4173 --bind 127.0.0.1
  goto :eof
)
start "" "%~dp0index.html"
echo.
echo تم فتح الموقع مباشرة. لتفعيل قراءة ملفات PDF.js بالكامل يُنصح بتثبيت Python أو إضافة Live Server في VS Code.
pause
