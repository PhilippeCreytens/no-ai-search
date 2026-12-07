@echo off
setlocal EnableExtensions
title No AI Search installer
rem No AI Search installer for Windows: Google Chrome, Microsoft Edge and Firefox.
rem Browsers don't let any script install an extension entirely by itself, so
rem each browser needs one confirmation click; this script prints exactly what
rem to click. Running it again installs a newer version.

set "HERE=%~dp0"
set "SRC=%HERE%extension"
set "XPI=%HERE%no-ai-search.xpi"
set "DEST=%LOCALAPPDATA%\No AI Search\extension"
set "COPIED=0"
set "INSTALLED=0"

if not exist "%SRC%\manifest.json" (
  echo Can't find the "extension" folder next to this file.
  echo Unzip the whole download first, then run this file from the unzipped folder.
  goto :done
)

set "CHROME="
set "EDGE="
set "FIREFOX="
for %%P in ("%ProgramFiles%\Google\Chrome\Application\chrome.exe" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe") do if not defined CHROME if exist %%P set "CHROME=%%~P"
for %%P in ("%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe") do if not defined EDGE if exist %%P set "EDGE=%%~P"
for %%P in ("%ProgramFiles%\Mozilla Firefox\firefox.exe" "%ProgramFiles(x86)%\Mozilla Firefox\firefox.exe" "%LOCALAPPDATA%\Mozilla Firefox\firefox.exe") do if not defined FIREFOX if exist %%P set "FIREFOX=%%~P"

set /a COUNT=0
if defined CHROME set /a COUNT+=1
if defined EDGE set /a COUNT+=1
if defined FIREFOX set /a COUNT+=1

echo No AI Search installer
if %COUNT%==0 (
  echo No supported browser found. Install Google Chrome, Microsoft Edge or Firefox and run this again.
  goto :done
)
if %COUNT%==1 (
  if defined CHROME call :chrome
  if defined EDGE call :edge
  if defined FIREFOX call :firefox
  goto :finished
)

echo.
echo Which browser should it be installed in?
if defined CHROME echo   C = Google Chrome
if defined EDGE echo   E = Microsoft Edge
if defined FIREFOX echo   F = Firefox
echo   A = All of them
choice /c CEFA /n /m "Type a letter: "
rem 0 means the choice was cancelled (Ctrl+C).
if not errorlevel 1 goto :finished
if errorlevel 4 (
  if defined CHROME call :chrome
  if defined EDGE call :edge
  if defined FIREFOX call :firefox
  goto :finished
)
if errorlevel 3 (call :firefox & goto :finished)
if errorlevel 2 (call :edge & goto :finished)
call :chrome
goto :finished

:chrome
if not defined CHROME (echo Google Chrome isn't installed on this PC.& goto :eof)
call :copy_extension
if not "%COPIED%"=="1" goto :eof
echo.
echo === Google Chrome ===
echo Google Chrome is opening. Then:
echo   1. Type chrome://extensions in the address bar and press Enter.
echo   2. Turn on "Developer mode" (switch at the top right).
call :steps
start "" "%CHROME%"
set "INSTALLED=1"
goto :eof

:edge
if not defined EDGE (echo Microsoft Edge isn't installed on this PC.& goto :eof)
call :copy_extension
if not "%COPIED%"=="1" goto :eof
echo.
echo === Microsoft Edge ===
echo Microsoft Edge is opening. Then:
echo   1. Type edge://extensions in the address bar and press Enter.
echo   2. Turn on "Developer mode" (in the menu on the left, near the bottom).
call :steps
start "" "%EDGE%"
set "INSTALLED=1"
goto :eof

:steps
echo   3. Click "Load unpacked".
echo   4. Click in the "Folder:" box at the bottom of the window, press Ctrl+V to
echo      paste the folder path (it's on your clipboard), then click "Select Folder".
echo Already installed? Just click the reload icon on "No AI Search" instead.
goto :eof

:firefox
if not defined FIREFOX (echo Firefox isn't installed on this PC.& goto :eof)
echo.
echo === Firefox ===
if not exist "%XPI%" (echo This download doesn't include the Firefox version, so nothing was installed in Firefox.& goto :eof)
echo Firefox is opening and will ask to add "No AI Search". Click "Add".
start "" "%FIREFOX%" "%XPI%"
set "INSTALLED=1"
goto :eof

:copy_extension
if "%COPIED%"=="1" goto :eof
robocopy "%SRC%" "%DEST%" /MIR /NFL /NDL /NJH /NJS /NP >nul
if errorlevel 8 (
  echo Copying the files to "%DEST%" failed.
  goto :eof
)
rem PowerShell keeps non-English characters in the path intact; clip is the fallback.
powershell -NoProfile -Command "Set-Clipboard -Value $env:DEST" >nul 2>&1 || (<nul set /p "=%DEST%" | clip)
set "COPIED=1"
goto :eof

:finished
echo.
if "%INSTALLED%"=="1" (
  echo Once you've done the steps above, your Google, Bing and DuckDuckGo searches get " -ai", and Brave Search hides its AI summary.
) else (
  echo Nothing was installed.
)
:done
echo.
pause
