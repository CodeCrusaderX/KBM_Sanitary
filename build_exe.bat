@echo off
REM Build script for KBM_Sanitary using PyInstaller 3.x on Windows XP/7/10/11
pyinstaller --clean --noconfirm build_exe.spec
echo Build complete. Output is in dist\KBM_Sanitary.exe
pause
