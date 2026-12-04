@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

title PixelOps - Oficina Pixel-Art de Agentes IA

echo ==============================================
echo   PixelOps - Iniciando oficina pixel-art IA
echo ==============================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] No se encontro Node.js en esta PC.
  echo Descargalo e instalalo desde: https://nodejs.org/
  echo.
  pause
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  echo [ERROR] No se encontro npm en esta PC.
  echo Reinstala Node.js desde: https://nodejs.org/
  echo.
  pause
  exit /b 1
)

echo [1/3] Verificando e instalando dependencias...
call npm install
if errorlevel 1 (
  echo.
  echo [ERROR] Fallo la instalacion de dependencias.
  pause
  exit /b 1
)

if not exist ".next\BUILD_ID" (
  echo.
  echo [2/3] Compilando version de produccion...
  call npm run build
  if errorlevel 1 (
    echo.
    echo [ERROR] Fallo la compilacion del proyecto.
    pause
    exit /b 1
  )
) else (
  echo [2/3] Build de produccion listo.
)

echo.
echo [3/3] Levantando servidor en http://localhost:3000
echo       (Presiona Ctrl + C para detenerlo)
echo.

start "" /b cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3000"
call npm run start

echo.
pause
