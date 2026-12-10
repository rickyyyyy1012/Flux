# Changelog

All notable changes to Flux. This is the first update since v1.0.0.

## Unreleased

- The project now has an MIT licence.
- Third-party notices now cover the packages that ship with Flux.

## 1.1.0 — 2026-12-10

### Playback and player

- Gapless playback: the next song starts from the same player queue, with no reload.
- Optional soft crossfade from 2 to 12 seconds. One player cannot overlap two songs, so the current song fades out before the next one fades in.
- The whole playlist is queued at once, so the next song is already buffered.
- Shuffle reorders the queue before it is sent to the player.
- Queue changes are serialised, so fast double-clicks never break playback.
- Play, pause, next, previous, seek and volume from the player bar.
- Media keys and the Windows media card can control Flux.
- A small mini player stays on top of other windows. Press `Ctrl+Shift+M` to show or hide it.
- The player bar has likes, lyrics and the queue.
- The now playing title and row highlight follow the player, not the click.

### Library and browsing

- Search the Apple Music catalogue for songs and playlists. `Ctrl+K` opens the search box from any page.
- Filter the open playlist by title, artist or album, and sort by title, artist, album or duration.
- Long playlists use a virtual list, so scrolling stays smooth with hundreds of songs.
- Like any song and open **Liked Songs** from the sidebar.
- Real cover art in the player bar, playlist headers, cards and track rows.
- Cover art resolution setting: standard 200 px or high-res 500 px.
- Playlist tracks are cached by ID, so a replay never fetches them again.
- Playlist descriptions now show apostrophes and other characters correctly.

### Playlists and queue

- Create, rename and delete your own playlists from the sidebar.
- Add songs to a playlist, remove them, and reorder the queue.
- Open the queue panel to see what plays next, play a song next or add it to the queue.
- Local playlist edits are saved on this computer only.

### Lyrics

- Synced lyrics from LRCLIB in a side panel, with the current line highlighted.
- A full-screen lyrics view with large artwork and a calm, readable layout.
- Press `Esc` to close the lyrics panel or the full-screen view.

### Listening stats

- A **Your listening** page with your listening time, top artists and top songs.
- Play counts and times stay on this computer. They are never sent anywhere.
- Clear the listening history from Settings when you want a fresh start.

### Design, themes and motion

- Eight themes: Obsidian, Midnight, OLED Black, Nordic Frost, Amethyst, Emerald, Amber Vinyl and Rose Quartz.
- An accent colour picker changes buttons, the playing row, the progress bar and focus rings.
- The compact account row shows **Signed in** and **Apple Account · IN** without an avatar.
- An explicit **E** badge on E-rated songs, without changing the row height.
- Dynamic hero glow sampled from the real cover art.
- App-wide motion: page and card entrances, spring toggles, an animated equalizer and artwork crossfades.
- A **Reduced Motion** setting calms the page, card and list animations.
- Overflow menus open one at a time and close with `Esc` or a click outside.
- English and German. The language changes at once, including the tray menu.

### Tray, windows and startup

- A dark tray menu that follows the app theme and display scaling.
- Show Flux, play or pause, skip, open the mini player and quit from the tray.
- **Close to tray**: the X button hides Flux instead of quitting.
- **Start Flux when Windows starts**, with an optional **Start minimised** setting. No admin rights are needed.
- A custom title bar and a maximized window that fits above the taskbar.
- Keyboard shortcuts for play/pause, seeking, volume, next and previous, mute, `Ctrl+K`, the mini player and `Esc`.
- A welcome guide on first run, and a **Help** page with the same shortcuts and tips.

### Integrations and updates

- **ListenBrainz** scrobbling: a now-playing event and one listen for each track. Queued listens are sent when the connection returns.
- **Discord Rich Presence**: song title, artist, album cover and a live progress bar.
- **Auto-update**: Flux checks GitHub Releases at startup and every six hours. It shows a quiet toast, downloads the installer and offers **Install and restart**.
- **Error log and privacy panel** in Settings: open the log folder, copy diagnostics, and turn anonymous error reports on or off.
- Logs stay on this computer.

### Performance

- Virtual rows and deferred filtering keep long playlists responsive.
- Playback updates redraw less of the window.
- Cached playlist tracks make replays instant.
- Fewer background listeners and lighter transitions across the app.

### Known issues

- **Explicit (E-rated) songs do not play for some Apple accounts.** The app stops and shows a clear message, and offers the clean version when Apple has one. The cause is not yet confirmed, so this is parked for a later fix.
- A saved ListenBrainz token can be replaced but not removed.
- The Windows media card label was not visually confirmed.
