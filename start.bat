@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo === Cafe Chain v2 ===
docker start cafedb >nul 2>&1
if not exist node_modules (
  echo Cai thu vien lan dau, doi mot chut...
  call npm install
)
echo Mo trinh duyet tai http://localhost:3000
start "" http://localhost:3000
call npm start
pause
