# Flux

Flux is a desktop client for Apple Music on Windows. It plays your real Apple Music library with a fast, dark interface, a custom borderless window and smooth animations.

The app has two parts: a small native host written in C# (.NET 8 + WPF + WebView2) and a web interface built with Vue 3 and Vite. The host owns the window, the encrypted session, the Discord connection and the network bridge. The interface talks to Apple Music through MusicKit JS.

![Flux logo](flux-ui/public/flux-mark.svg)

## Features

**Playback**
- Full-length, DRM-protected Apple Music playback through WebView2 (Widevine / PlayReady).
- The whole playlist is queued at once, so the next song is already buffered.
- Gapless playback: the next song starts from the same player queue, with no rebuild.
- Optional soft crossfade of 2 to 12 seconds (fade out, then fade in; one player cannot overlap two songs).
- Play, pause, next, previous, seek and volume from the bottom player bar.
- Shuffle reorders the queue before it is sent to the player.
- Queue changes are serialised, so fast double-clicks never break playback.
- The now playing title and row highlight always follow the player, not the click.

**Library and search**
- Your Apple Music playlists, loaded with pagination.
- Playlist tracks are cached by ID, so a replay never fetches them again.
- Catalogue search for songs and playlists in your storefront.
- Real cover art in the player bar, playlist headers, cards and track rows.
- Cover art resolution setting: standard 200 px or high-res 500 px.

**Account and session**
- Sign-in runs inside the app in Apple's own window.
- The MusicKit developer token is read from Apple's web player at start, so users do not need an Apple Developer account.
- The user token is saved with Windows DPAPI (encrypted for the current Windows user) in `%LocalAppData%\Flux\session.json`.
- Storefront (region) detection: Flux asks Apple for the account's real region (`in`, `gb`, `us`, `jp`, ...) and saves it with the session. No hardcoded `us`.
- Sign-out clears the token, the region, the playlist cache and Apple cookies.

**Design and settings**
- Eight themes: Obsidian, Midnight, OLED Black, Nordic Frost, Amethyst, Emerald, Amber Vinyl and Rose Quartz.
- Dynamic hero glow sampled from the real cover art with an HTML canvas.
- Settings page with spring toggles, cover resolution, reduced motion, autoplay and cache controls.
- Staggered card and track entrances, animated equalizer on the playing row, artwork crossfade.
- Custom title bar; a maximized window fits inside the desktop work area, above the taskbar.

**Updates**
- Checks GitHub Releases a few seconds after start and then every six hours. The check never blocks the window.
- Shows a quiet toast with **Download** and **Later**. A dismissed version stays quiet until a newer one appears.
- Downloads the installer to `%LocalAppData%\Flux\updates` with progress, then offers **Install and restart**.
- Settings → About shows the current version, a manual **Check for updates** button and the automatic check switch.

**Discord Rich Presence**
- Optional toggle in Settings. Connects to the local Discord desktop client over IPC.
- Shows the song title, artist, album cover and a live progress bar.
- The member list shows the song title; the profile shows Flux.
- Pausing clears the presence after a 2.5 s delay, so skips and playlist changes never flash it away.

## Screenshots

![Home and now playing](docs/screenshots/home.png)

*Home and now playing*

![Playlist view](docs/screenshots/playlist.png)

*Playlist view*

![Settings and themes](docs/screenshots/settings.png)

*Settings and themes*

![Mini player](docs/screenshots/mini-player.png)

*Mini player*

## Tech stack

| Layer | Technology |
| --- | --- |
| Desktop host | C# on .NET 8, WPF, WebView2 |
| Session storage | DPAPI (`ProtectedData`) |
| Discord | `DiscordRichPresence` (Lachee) over IPC |
| Interface | Vue 3, TypeScript, Vite 8, Pinia |
| Components and icons | Quasar styles, Lucide icons |
| Music | Apple MusicKit JS v3 |
| Installer | Inno Setup 6, self-contained .NET publish |

## Requirements

- Windows 10 version 1809 or newer, or Windows 11 (x64).
- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0).
- [Node.js](https://nodejs.org/) 20.19 or newer, with npm.
- WebView2 Runtime. It ships with Windows 11 and current Windows 10. If it is missing, install the [Evergreen WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/).
- An Apple Music subscription to play full tracks.
- Optional: [Inno Setup 6](https://jrsoftware.org/isdl.php) to build the installer. `winget install JRSoftware.InnoSetup` also works.

## Build from source

Clone the repository and build the interface first, then the host.

```powershell
git clone https://github.com/rickyyyyy1012/Flux.git
cd Flux

# 1. Build the web interface
cd flux-ui
npm install
npm run build
cd ..

# 2. Build the native host
dotnet build Flux.Host\Flux.Host.csproj -c Release
```

The UI build writes `flux-ui\dist`. The host build copies that folder next to the executable.

Run the app:

```powershell
.\Flux.Host\bin\Release\net8.0-windows10.0.19041.0\Flux.exe
```

### Update and run

One command pulls `improvements`, installs packages when they are missing, builds the UI and the host, closes a running Flux and starts the new build:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\update-and-run.ps1
```

It prints the log file path at the end. A failed build stops the script before the running app is closed.

### Run with live reload

A Debug build loads the Vite dev server instead of the built bundle.

```powershell
# Terminal 1
cd flux-ui
npm run dev

# Terminal 2
dotnet run --project Flux.Host
```

The dev server runs on `http://127.0.0.1:5173`.

## Build the installer

One command builds the UI, publishes a self-contained host and compiles the installer:

```powershell
powershell -ExecutionPolicy Bypass -File installer\build-installer.ps1
```

The result is `installer\output\FluxSetup-1.1.0.exe`.

The installer is per user and needs no administrator rights. It installs to `%LocalAppData%\Programs\Flux`, adds a Start menu shortcut, an optional desktop shortcut and an entry in Settings → Apps. The shortcuts and the app share the AppUserModelID `Flux.Music.Player`, so the Windows media card shows **Flux** instead of "Unknown app".

To try the update check against a local feed without a release, set `FLUX_UPDATE_FEED` before you start the app:

```powershell
$env:FLUX_UPDATE_FEED = 'http://127.0.0.1:8787/latest'
.\Flux.Host\bin\Release\net8.0-windows10.0.19041.0\Flux.exe
```

Installer definition: `installer\Flux.iss`. Build script: `installer\build-installer.ps1`.

## Install and uninstall

**Install from a release**

1. Download `FluxSetup-1.1.0.exe` from the [Releases](https://github.com/rickyyyyy1012/Flux/releases) page.
2. Double-click it and follow the wizard.
3. Start Flux from the Start menu or the desktop shortcut.

After that, Flux can update itself: when a newer release exists, use the toast, or Settings → About → **Check for updates**. The downloaded installer stays in `%LocalAppData%\Flux\updates`.

The installer is **not code signed yet**, so Windows SmartScreen may show a warning. Click **More info**, then **Run anyway**.

**Uninstall**

Open Settings → Apps → Installed apps, find Flux and choose Uninstall. It removes all installed files and shortcuts without asking questions.

To uninstall silently:

```powershell
& "$env:LOCALAPPDATA\Programs\Flux\unins000.exe" /VERYSILENT /SUPPRESSMSGBOXES
```

Your account data stays in `%LocalAppData%\Flux` (saved session, logs and the WebView2 profile) so a reinstall keeps you signed in. Delete that folder to remove all local data.

## Project layout

```
Flux.Host/                 .NET 8 WPF host
  Services/                Apple proxy, token, session, Discord presence
  Interop/                 WebView2 message bridge
  MainWindow.xaml(.cs)     Window, WebView2 setup, snapping
flux-ui/                   Vue 3 interface
  src/components/          Player bar, hero, track list, toggles
  src/views/               Home, Library, Playlist, Search, Settings
  src/stores/              Pinia stores: auth, library, player, settings
  src/services/            MusicKit, Apple API, IPC, Discord
  src/styles/              Theme tokens and base styles
installer/                 Inno Setup definition and build script
```

## Notes

- Apple's web player token can change when Apple updates `music.apple.com`. If sign-in or playback stops working after an Apple update, the token extraction in `Flux.Host/Services/DeveloperTokenProvider.cs` may need an update.
- Flux is a personal project and is not affiliated with, endorsed by or supported by Apple.
- Apple Music and the Apple logo are trademarks of Apple Inc.
