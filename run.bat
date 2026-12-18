@echo off
setlocal
title Reframe
pushd "%~dp0"
if errorlevel 1 exit /b 1

powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\run-local.ps1" %*
if errorlevel 1 goto :failed

popd
exit /b 0

:failed
echo.
echo Reframe could not start. Check the error above.
pause
popd
exit /b 1
