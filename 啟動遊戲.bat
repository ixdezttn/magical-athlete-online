@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title 胡鬧魔法運動員 Online - 本地伺服器

echo ========================================================
echo   🏃 胡鬧魔法運動員 (Magical Athlete Online) 一鍵啟動
echo ========================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [錯誤] 找不到 Node.js，請先安裝 Node.js ^(https://nodejs.org/^)！
    pause
    exit /b 1
)

if not exist "node_modules\" (
    echo [1/3] 首次執行，正在自動安裝遊戲相依套件...
    call npm install
    if errorlevel 1 (
        echo [錯誤] 套件安裝失敗，請檢查網路連線！
        pause
        exit /b 1
    )
)

echo [2/3] 檢查埠口 3000 狀態...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3000 " ^| findstr "LISTENING"') do (
    echo       偵測到舊的伺服器程序 ^(PID: %%a^)，正在自動重啟...
    taskkill /F /PID %%a >nul 2>nul
)

echo [3/3] 正在啟動本地遊戲伺服器並自動開啟瀏覽器...
echo       ^(關閉此視窗即可停止伺服器^)
echo.

start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 2; Start-Process 'http://localhost:3000'"

call npm run dev

if errorlevel 1 (
    echo.
    echo [錯誤] 伺服器異常停止！
    pause
)
