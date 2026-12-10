# Flux

Flux is a desktop client for Apple Music on Windows. It plays your real Apple Music library in a fast, dark window with a custom title bar and smooth animations.

**Version 1.1.0**

The app has two parts: a small native host written in C# (.NET 8 + WPF + WebView2) and a web interface built with Vue 3 and Vite. The host owns the window, the encrypted session, the tray icon, the mini player, the media keys and the network bridge. The interface talks to Apple Music through MusicKit JS.

![Flux logo](flux-ui/public/flux-mark.svg)

## Features

**Playback and player**
- Full-length, DRM-protected Apple Music playback through WebView2.
- Gapless playback: the next song starts from the same player queue, with no reload.
- Optional soft crossfade from 2 to 12 seconds. One player cannot overlap two songs, so the current song fades out before the next one fades in.
- The whole playlist is queued at once, so the next song is already buffered.
- Shuffle reorders the queue before it is sent to the player.
- Queue changes are serialised, so fast double-clicks never break playback.
- Play, pause, next, previous, seek and volume from the player bar.
- The player bar has likes, lyrics and the queue.
- Media keys and the Windows media card can control Flux.
- A small mini player stays on top of other windows. Press `Ctrl+Shift+M` to show or hide it.

**Library and browsing**
- Search the Apple Music catalogue for songs and playlists. `Ctrl+K` opens the search box from any page.
- Filter the open playlist by title, artist or album, and sort by title, artist, album or duration.
- Long playlists use a virtual list, so scrolling stays smooth with hundreds of songs.
- Like any song and open **Liked Songs** from the sidebar.
- Real cover art in the player bar, playlist headers, cards and track rows.
- Cover art resolution setting: standard 200 px or high-res 500 px.
- Playlist tracks are cached by ID, so a replay never fetches them again.
- The compact account row shows **Signed in** and **Apple Account · your region**.
- An explicit **E** badge on E-rated songs, without changing the row height.

**Playlists and queue**
- Create, rename and delete your own playlists from the sidebar.
- Add songs to a playlist, remove them, and drag the queue into a new order.
- Open the queue panel to see what plays next, play a song next or add it to the queue.
- Your own playlists and local edits are saved on this computer only.

**Lyrics**
- Synced lyrics from LRCLIB in a side panel, with the current line highlighted.
- A full-screen lyrics view with large artwork and a calm, readable layout.
- Press `Esc` to close the lyrics panel or the full-screen view.

**Listening stats**
- A **Your listening** page with your listening time, top artists and top songs.
- Play counts and times stay on this computer. They are never sent anywhere.
- Clear the listening history from Settings when you want a fresh start.

**Design and settings**
- Eight themes: Obsidian, Midnight, OLED Black, Nordic Frost, Amethyst, Emerald, Amber Vinyl and Rose Quartz.
- An accent colour picker changes buttons, the playing row, the progress bar and focus rings.
- Dynamic hero glow sampled from the real cover art with an HTML canvas.
- App-wide motion: page and card entrances, spring toggles, an animated equalizer and artwork crossfades.
- A **Reduced Motion** setting calms the page, card and list animations.
- Overflow menus open one at a time and close with `Esc` or a click outside.
- English and German. The language changes at once, including the tray menu.
- A welcome guide on first run, and a **Help** page with shortcuts and tips.
- Settings for cover resolution, autoplay, gapless playback, crossfade, Discord and updates.
- Custom title bar; a maximized window fits inside the desktop work area, above the taskbar.

**Tray, windows and startup**
- A dark tray menu that follows the app theme and display scaling.
- Show Flux, play or pause, skip, open the mini player and quit from the tray.
- **Close to tray**: the X button hides Flux instead of quitting.
- **Start Flux when Windows starts**, with an optional **Start minimised** setting. No admin rights are needed.
- Keyboard shortcuts for play/pause, seeking, volume, next and previous, mute, `Ctrl+K`, the mini player and `Esc`.

**Integrations and updates**
- **ListenBrainz** scrobbling: a now-playing event and one listen for each track. Queued listens are sent when the connection returns.
- **Discord Rich Presence**: song title, artist, album cover and a live progress bar.
- **Auto-update**: Flux checks GitHub Releases at startup and every six hours. It shows a quiet toast, downloads the installer and offers **Install and restart**.
- **Error log and privacy panel** in Settings: open the log folder, copy diagnostics, and turn anonymous error reports on or off.
- Logs stay on this computer.

## Screenshots

![Home and now playing](docs/screenshots/home.png)

*Home, with the compact **Signed in / Apple Account · IN** row and the current song.*

![Playlist with explicit badges](docs/screenshots/playlist.png)

*gym playlist: the explicit **E** badge and the playing row.*

![Settings and themes](docs/screenshots/settings.png)

*Settings: themes and accent colour.*

| Tray menu | Mini player |
| --- | --- |
| ![Tray menu](docs/screenshots/tray-menu.png) | ![Mini player](docs/screenshots/mini-player.png) |

*The dark tray menu follows the app theme. The mini player stays on top of other windows.*

## Install from the installer

You do not need .NET, Node.js or a developer account to install Flux.

1. Download `FluxSetup-1.1.0.exe` from the [Releases](https://github.com/rickyyyyy1012/Flux/releases) page.
2. Double-click the file and follow the wizard.
3. Start Flux from the Start menu or the desktop shortcut.

The installer is per user and needs no administrator rights. It installs to `%LocalAppData%\Programs\Flux`, adds a Start menu shortcut, an optional desktop shortcut and an entry in Settings → Apps. The shortcuts and the app share the AppUserModelID `Flux.Music.Player`, so Windows ties them to one app identity.

The installer is **not code signed yet**, so Windows SmartScreen may show a warning. Click **More info**, then **Run anyway**.

After that, Flux can update itself: when a newer release exists, use the toast, or Settings → About → **Check for updates**. The downloaded installer stays in `%LocalAppData%\Flux\updates`.

**Uninstall**

Open Settings → Apps → Installed apps, find Flux and choose Uninstall. It removes all installed files and shortcuts without asking questions.

To uninstall silently:

```powershell
& "$env:LOCALAPPDATA\Programs\Flux\unins000.exe" /VERYSILENT /SUPPRESSMSGBOXES
```

Your account data stays in `%LocalAppData%\Flux` (saved session, logs, listening history and the WebView2 profile) so a reinstall keeps you signed in. Delete that folder to remove all local data.

## Build from source

You need these tools:

- Windows 10 version 1809 or newer, or Windows 11 (x64).
- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0).
- [Node.js](https://nodejs.org/) 20.19 or newer, with npm.
- WebView2 Runtime. It ships with Windows 11 and current Windows 10. If it is missing, install the [Evergreen WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/).
- Optional: [Inno Setup 6](https://jrsoftware.org/isdl.php) to build the installer. `winget install JRSoftware.InnoSetup` also works.
- An Apple Music subscription to play full tracks.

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

If you have never built a .NET app: install the .NET 8 SDK and Node.js, then run the commands in order. The first build takes a few minutes because it downloads packages. Later builds are faster.

### One-command rebuild

The rebuild script pulls a branch, installs packages when they are missing, builds the UI and the host, closes a running Flux and starts the new build:

```powershell
# Rebuild and run main
powershell -ExecutionPolicy Bypass -File scripts\update-and-run.ps1 -Branch main
```

The script defaults to the `improvements` branch during development. Use `-Branch main` for the release build. It prints the log file path at the end. A failed build stops the script before the running app is closed.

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

The build script finds Inno Setup in `%LocalAppData%\Programs\Inno Setup 6`, `C:\Program Files (x86)\Inno Setup 6` or `C:\Program Files\Inno Setup 6`. If Inno Setup is missing, install it with `winget install JRSoftware.InnoSetup`.

To try the update check against a local feed without a release, set `FLUX_UPDATE_FEED` before you start the app:

```powershell
$env:FLUX_UPDATE_FEED = 'http://127.0.0.1:8787/latest'
.\Flux.Host\bin\Release\net8.0-windows10.0.19041.0\Flux.exe
```

Installer definition: `installer\Flux.iss`. Build script: `installer\build-installer.ps1`.

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for everything in 1.1.0, including the tray menu, lyrics, listening stats, themes, keyboard shortcuts and performance work.

## Known issues

- **Explicit (E-rated) songs do not play for some Apple accounts.** The app stops and shows a clear message, and offers the clean version when Apple has one. The cause is not yet confirmed, so this is parked for a later fix.
- A saved ListenBrainz token can be replaced but not removed.
- The Windows media card label was not visually confirmed.

## Tech stack

| Layer | Technology |
| --- | --- |
| Desktop host | C# on .NET 8, WPF, WebView2 |
| Session storage | DPAPI (`ProtectedData`) |
| Discord | `DiscordRichPresence` (Lachee) over IPC |
| Interface | Vue 3, TypeScript, Vite 8, Pinia |
| Components and icons | Quasar styles, Lucide icons |
| Music | Apple MusicKit JS v3 |
| Lyrics | LRCLIB |
| Scrobbling | ListenBrainz |
| Updates | GitHub Releases |
| Installer | Inno Setup 6, self-contained .NET publish |

## Requirements

- Windows 10 version 1809 or newer, or Windows 11 (x64).
- WebView2 Runtime. It ships with Windows 11 and current Windows 10.
- An Apple Music subscription to play full tracks.
- For source builds: the .NET 8 SDK, Node.js 20.19 or newer, and npm.
- Optional: Inno Setup 6 to build the installer.

## Project layout

```
Flux.Host/                 .NET 8 WPF host
  Services/                Apple proxy, token, session, Discord, ListenBrainz, updates
  Interop/                 WebView2 message bridge
  TrayIcon.cs              Tray menu, labels and window actions
  MiniPlayerWindow.xaml    Thin player window
  MainWindow.xaml(.cs)     Window, WebView2 setup, snapping
flux-ui/                   Vue 3 interface
  src/components/          Player bar, hero, track list, lyrics, queue, toggles
  src/views/               Home, Library, Playlist, Search, Liked, Listening, Help, Settings
  src/stores/              Pinia stores: auth, library, player, settings, listening
  src/services/            MusicKit, Apple API, IPC, Discord, ListenBrainz, LRCLIB, updates
  src/i18n/                English and German strings
  src/styles/              Theme tokens and base styles
installer/                 Inno Setup definition and build script
docs/screenshots/          README screenshots
```

## Licence

Flux is released under the MIT licence. See [LICENSE](LICENSE) for the full text.

Third-party libraries and services keep their own licences and terms. See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) for the notices of the packages that ship with Flux.

## Notes

- Apple's web player token can change when Apple updates `music.apple.com`. If sign-in or playback stops working after an Apple update, the token extraction in `Flux.Host/Services/DeveloperTokenProvider.cs` may need an update.
- Flux is a personal project and is not affiliated with, endorsed by or supported by Apple.
- Apple Music and the Apple logo are trademarks of Apple Inc.
