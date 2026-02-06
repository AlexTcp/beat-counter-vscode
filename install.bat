@echo off
echo Installing Beat Counter extension...

set EXTENSION_DIR=%USERPROFILE%\.vscode\extensions\beat-counter

if exist "%EXTENSION_DIR%" (
    echo Removing existing installation...
    rmdir /s /q "%EXTENSION_DIR%"
)

echo Creating extension directory...
mkdir "%EXTENSION_DIR%"
mkdir "%EXTENSION_DIR%\out"
mkdir "%EXTENSION_DIR%\media"

echo Copying files...
copy package.json "%EXTENSION_DIR%\"
xcopy /s /y out\* "%EXTENSION_DIR%\out\"
xcopy /s /y media\* "%EXTENSION_DIR%\media\"

echo.
echo Installation complete!
echo.
echo IMPORTANT: Close ALL VS Code windows and reopen VS Code.
echo.
echo The Beat Counter icon (music bars) will appear in the left activity bar.
echo.
pause
