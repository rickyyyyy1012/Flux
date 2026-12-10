; Flux installer definition (Inno Setup 6).
; Build with: powershell -ExecutionPolicy Bypass -File installer\build-installer.ps1
; The script builds the UI, publishes the host, then compiles this file.

#define MyAppName "Flux"
#define MyAppVersion "1.1.0"
; Must match App.AppUserModelId in Flux.Host, so Windows ties the shortcut,
; the running process and the media card to one app identity.
#define MyAppUserModelId "Flux.Music.Player"
#define MyAppPublisher "Flux"
#define MyAppExeName "Flux.exe"

[Setup]
; A stable id keeps upgrades and uninstalls tied to the same product.
AppId={{B7F3D9C2-4A1E-4E77-9C41-2F6E8A5B1D03}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
; The Windows SDK terms ask for a valid copyright notice on the program. Inno
; Setup writes this into the setup file's version info (Copyright field).
AppCopyright=Copyright (C) 2026 Ricardo Prisecaru
; Lowest privileges: installs for the current user, so there is no UAC prompt.
DefaultDirName={autopf}\Flux
DefaultGroupName=Flux
DisableProgramGroupPage=yes
DisableDirPage=auto
AllowNoIcons=yes
; The wizard shows the MIT licence on a licence page, so the user must pick
; "I accept the agreement" before Setup continues. Inno Setup reads only .txt
; or .rtf here, so build-installer.ps1 copies ..\LICENSE to license.txt first.
LicenseFile=license.txt
OutputDir=output
OutputBaseFilename=FluxSetup-{#MyAppVersion}
SetupIconFile=..\Flux.Host\flux.ico
UninstallDisplayIcon={app}\{#MyAppExeName}
UninstallDisplayName={#MyAppName}
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
CloseApplications=yes
RestartApplications=no
MinVersion=10.0.17763

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
; Self-contained publish: .NET runtime, host files and the dist UI bundle.
Source: "app\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
; The MIT licence must travel with every copy, and the third-party notices
; list the licences of the bundled packages. Both sit next to Flux.exe.
Source: "..\LICENSE"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\THIRD-PARTY-NOTICES.md"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\Flux"; Filename: "{app}\{#MyAppExeName}"; AppUserModelID: "{#MyAppUserModelId}"
Name: "{autodesktop}\Flux"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon; AppUserModelID: "{#MyAppUserModelId}"

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,Flux}"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
; Remove the whole install folder, including any file the app added there.
Type: filesandordirs; Name: "{app}"
