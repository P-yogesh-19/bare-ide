@echo off
cd /d "e:\Bare- IDE\electron-app"
"..\node_modules\.bin\theia.cmd" start --plugins=local-dir:..\plugins
pause
