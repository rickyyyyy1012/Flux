/**
 * German texts.
 *
 * Each line is `'English text': 'German text'`. The English text is the key the
 * components pass to `t()`, so it must match the app text exactly. Curly parts
 * like `{name}` are filled in by the caller, for example
 * `t('Created “{name}”', { name: 'Focus' })`.
 *
 * To add another language: copy this file, translate the right side, and add it
 * to `DICTIONARIES` in `index.ts`.
 */
export const de: Record<string, string> = {
  // App shell and sidebar
  Home: 'Start',
  Search: 'Suchen',
  Library: 'Mediathek',
  'Liked Songs': 'Lieblingssongs',
  'Your listening': 'Dein Hörverlauf',
  Settings: 'Einstellungen',
  Help: 'Hilfe',
  Playlists: 'Playlists',
  'New playlist': 'Neue Playlist',
  'New playlist name': 'Name der neuen Playlist',
  'Playlist name': 'Playlist-Name',
  'Loading…': 'Wird geladen…',
  'No playlists yet': 'Noch keine Playlists',
  'Sign in to see playlists': 'Melde dich an, um Playlists zu sehen',
  'Sign in to Apple Music': 'Bei Apple Music anmelden',
  'Opening Apple Music…': 'Apple Music wird geöffnet…',
  'Sign Out': 'Abmelden',
  'Sign out': 'Abmelden',
  More: 'Mehr',
  Cancel: 'Abbrechen',
  Save: 'Speichern',
  Back: 'Zurück',
  Next: 'Weiter',
  Skip: 'Überspringen',
  Done: 'Fertig',
  'Primary': 'Hauptnavigation',
  'More for {name}': 'Mehr zu {name}',
  'Created “{name}”': '„{name}“ erstellt',
  'Renamed to “{name}”': 'Umbenannt in „{name}“',
  'Deleted “{name}”': '„{name}“ gelöscht',
  'Cancel rename': 'Umbenennen abbrechen',
  'Save name': 'Namen speichern',

  // Player bar and queue
  'Nothing playing': 'Nichts läuft',
  'Pick a playlist to start': 'Wähle eine Playlist zum Starten',
  'Could not play this track': 'Dieser Titel kann nicht abgespielt werden',
  'Dismiss playback error': 'Fehler schließen',
  'Previous track': 'Vorheriger Titel',
  'Next track': 'Nächster Titel',
  Queue: 'Warteschlange',
  'Queue, {count} songs waiting': 'Warteschlange, {count} Songs warten',
  Play: 'Abspielen',
  Pause: 'Pause',
  Mute: 'Stumm',
  Unmute: 'Ton an',
  'Track progress': 'Titel-Fortschritt',
  Volume: 'Lautstärke',
  'Like song': 'Titel mögen',
  'Remove like': 'Gefällt mir entfernen',
  'Next up': 'Als Nächstes',
  'Now playing': 'Läuft jetzt',
  'Nothing playing.': 'Nichts in Wiedergabe.',
  'Close the queue': 'Warteschlange schließen',
  'Move {title} up': '{title} nach oben',
  'Move {title} down': '{title} nach unten',
  'Remove {title} from the queue': '{title} aus der Warteschlange entfernen',

  // Track list and toolbar
  Title: 'Titel',
  Album: 'Album',
  Duration: 'Dauer',
  'Add to playlist': 'Zur Playlist hinzufügen',
  'Play {title} by {artist}': '{title} von {artist} abspielen',
  'More for {title}': 'Mehr zu {title}',
  'Play next · {title}': 'Als Nächstes · {title}',
  'Added to queue': 'Zur Warteschlange hinzugefügt',
  'Added to “{name}”': 'Zu „{name}“ hinzugefügt',
  'Removed from “{name}”': 'Aus „{name}“ entfernt',
  Sort: 'Sortieren',
  'Filter tracks': 'Titel filtern',
  'Clear the filter': 'Filter löschen',
  'Filter by title, artist or album': 'Nach Titel, Künstler oder Album filtern',
  'Sorted A to Z': 'Von A bis Z sortiert',
  'Sorted Z to A': 'Von Z bis A sortiert',
  'Sorted A to Z. Switch to Z to A.': 'Von A bis Z sortiert. Wechsel zu Z bis A.',
  'Sorted Z to A. Switch to A to Z.': 'Von Z bis A sortiert. Wechsel zu A bis Z.',
  Shuffle: 'Zufallswiedergabe',
  'Play All': 'Alle abspielen',

  // Search box (Ctrl+K)
  'Search Flux': 'Flux durchsuchen',
  'Search songs, artists, albums, playlists…': 'Titel, Künstler, Alben, Playlists suchen…',
  'Search songs, artists, albums, playlists and actions':
    'Titel, Künstler, Alben, Playlists und Aktionen suchen',
  Results: 'Ergebnisse',
  'No matches for “{query}”.': 'Keine Treffer für „{query}“.',
  Actions: 'Aktionen',
  Songs: 'Titel',
  Artists: 'Künstler',
  Albums: 'Alben',
  'Go to Settings': 'Zu den Einstellungen',
  'Open Settings': 'Einstellungen öffnen',
  'Go to Help': 'Zur Hilfe',
  'Sign in, shortcuts, data and fixes': 'Anmeldung, Tastenkürzel, Daten und Hilfe',
  'Go to Your listening': 'Zum Hörverlauf',
  'Plays, top artists and albums': 'Wiedergaben, Top-Künstler und Alben',
  'Toggle theme': 'Design wechseln',
  'Switch to the next palette': 'Zur nächsten Farbpalette wechseln',
  'Sign in to play a song': 'Melde dich an, um einen Titel zu spielen',
  'Playing “{title}”': '„{title}“ läuft',
  '{name} theme': 'Design {name}',
  '1 result': '1 Treffer',
  '{count} results': '{count} Treffer',

  // Home
  'Loading your library…': 'Deine Mediathek wird geladen…',
  'Recently added': 'Zuletzt hinzugefügt',
  'More from your library': 'Mehr aus deiner Mediathek',
  'Good night': 'Gute Nacht',
  'Good morning': 'Guten Morgen',
  'Good afternoon': 'Guten Tag',
  'Good evening': 'Guten Abend',
  'Your library is one sign-in away': 'Deine Mediathek ist nur eine Anmeldung entfernt',
  'Sign in to load your library.': 'Melde dich an, um deine Mediathek zu laden.',
  'Flux reads your playlists straight from Apple Music. Sign in once and the session is saved.':
    'Flux liest deine Playlists direkt aus Apple Music. Melde dich einmal an, dann bleibt die Sitzung gespeichert.',
  'Signed in. Your library is being prepared.':
    'Angemeldet. Deine Mediathek wird vorbereitet.',
  'No playlists were found in this Apple Music account yet.':
    'In diesem Apple-Music-Konto gibt es noch keine Playlists.',
  'Your library could not load': 'Deine Mediathek konnte nicht geladen werden',
  'Your Apple Music library, ready to play.':
    'Deine Apple-Music-Mediathek, bereit zum Abspielen.',

  // Search page
  'Find your next listen': 'Finde deinen nächsten Titel',
  'Browse your library': 'Durchsuche deine Mediathek',
  'Songs, playlists': 'Titel, Playlists',
  'Search Apple Music': 'Apple Music durchsuchen',
  'Clear search': 'Suche löschen',
  'Searching…': 'Suche läuft…',
  'Top results': 'Top-Treffer',
  'No matches for “{query}”': 'Keine Treffer für „{query}“',

  // Library and liked songs
  Collection: 'Sammlung',
  'Sign in to load your Apple Music playlists':
    'Melde dich an, um deine Apple-Music-Playlists zu laden',
  'Your Apple Music playlists appear here after you sign in.':
    'Deine Apple-Music-Playlists erscheinen hier nach der Anmeldung.',
  'Create a playlist in Apple Music, then reopen Flux.':
    'Erstelle eine Playlist in Apple Music und öffne Flux dann neu.',
  'No liked songs yet': 'Noch keine Lieblingssongs',
  'Songs you like appear here. Press the heart on a song.':
    'Titel, die du magst, erscheinen hier. Drücke das Herz an einem Titel.',

  // Listening page
  Listening: 'Hörverlauf',
  'Time listened per day.': 'Hörzeit pro Tag.',
  'Top albums': 'Top-Alben',
  'Top artists': 'Top-Künstler',
  'Top songs': 'Top-Titel',
  'Time range': 'Zeitraum',
  'This week': 'Diese Woche',
  'This month': 'Dieser Monat',
  'Last 7 days': 'Letzte 7 Tage',
  'Last 30 days': 'Letzte 30 Tage',
  'All time': 'Gesamter Zeitraum',
  'Listening time': 'Hörzeit',
  'Longest day': 'Längster Tag',
  'Different artists': 'Verschiedene Künstler',
  'Nothing counted yet': 'Noch nichts gezählt',
  'No plays this week yet': 'Diese Woche noch keine Wiedergaben',
  'No plays this month yet': 'Diesen Monat noch keine Wiedergaben',

  // Playlist page
  Playlist: 'Playlist',
  'Back to Home': 'Zurück zum Start',
  'Playlist not found': 'Playlist nicht gefunden',
  'Saved on this device only': 'Nur auf diesem Gerät gespeichert',
  'Sign in to load this playlist.': 'Melde dich an, um diese Playlist zu laden.',
  'This playlist has no tracks.': 'Diese Playlist hat keine Titel.',
  'Playlist options': 'Playlist-Optionen',
  'It goes from this app only. This cannot be undone.':
    'Er wird nur aus dieser App entfernt. Das kann nicht rückgängig gemacht werden.',

  // Settings
  Preferences: 'Einstellungen',
  'Themes, playback behaviour and your Apple Music session.':
    'Designs, Wiedergabe und deine Apple-Music-Sitzung.',
  'Appearance & Themes': 'Aussehen & Designs',
  'Pick a palette. The window repaints as soon as you choose.':
    'Wähle eine Palette. Das Fenster ändert sich sofort.',
  'Accent colour': 'Akzentfarbe',
  'Buttons, the playing row, the progress bar and focus rings use this colour.':
    'Schaltflächen, die laufende Zeile, der Fortschrittsbalken und Fokusringe nutzen diese Farbe.',
  'Playback & Audio': 'Wiedergabe & Audio',
  'Small changes that alter how playback behaves.':
    'Kleine Änderungen am Verhalten der Wiedergabe.',
  'Dynamic Hero Glow': 'Dynamischer Titelkopf-Glanz',
  'Sample the real cover art and tint the playlist header with it.':
    'Das Cover wird ausgelesen und tönt den Playlist-Kopf.',
  'Reduced Motion': 'Weniger Bewegung',
  'Calm the page, card and list animations.':
    'Beruhigt die Animationen von Seite, Karten und Listen.',
  'Autoplay Similar Tracks': 'Ähnliche Titel automatisch spielen',
  'When a queue ends, keep playing from the same album.':
    'Wenn die Warteschlange endet, läuft dasselbe Album weiter.',
  'Gapless playback': 'Lückenlose Wiedergabe',
  'The next song starts straight from the music queue, with no reload.':
    'Der nächste Titel startet direkt aus der Warteschlange, ohne Neuladen.',
  Crossfade: 'Überblenden',
  'Fades the current song out and the next one in. One player cannot play two songs at once.':
    'Blendet den laufenden Titel aus und den nächsten ein. Ein Player kann nicht zwei Titel gleichzeitig spielen.',
  Off: 'Aus',
  'Flux {version} is available': 'Flux {version} ist verfügbar',
  'Update ready': 'Update bereit',
  'A new version is ready. You can download it now or later.':
    'Eine neue Version ist bereit. Du kannst sie jetzt herunterladen oder später.',
  'The installer is downloaded. Install it now to restart with the new version.':
    'Der Installer ist heruntergeladen. Installiere ihn jetzt, um mit der neuen Version neu zu starten.',
  Download: 'Herunterladen',
  Later: 'Später',
  'Downloading update…': 'Update wird heruntergeladen …',
  'Install and restart': 'Installieren und neu starten',
  'Installing update…': 'Update wird installiert …',
  'The download failed. Try again.': 'Der Download ist fehlgeschlagen. Versuche es erneut.',
  'The installer could not start.': 'Der Installer konnte nicht gestartet werden.',
  'Flux {version} is ready to download.': 'Flux {version} steht zum Herunterladen bereit.',
  'Flux is up to date.': 'Flux ist aktuell.',
  'Could not check for updates.': 'Updates konnten nicht geprüft werden.',
  'Check for updates': 'Nach Updates suchen',
  'Check for updates automatically': 'Automatisch nach Updates suchen',
  'Looks for a new version at startup and every six hours.':
    'Sucht beim Start und alle sechs Stunden nach einer neuen Version.',
  'Current version': 'Aktuelle Version',
  'Checking…': 'Wird geprüft …',
  Scrobbling: 'Scrobbling',
  'Send the tracks you play to ListenBrainz.':
    'Sende die Titel, die du hörst, an ListenBrainz.',
  'User token': 'Benutzer-Token',
  'Copy it from your ListenBrainz profile settings. It stays on this device.':
    'Kopiere ihn aus den Einstellungen deines ListenBrainz-Profils. Er bleibt auf diesem Gerät.',
  Replace: 'Ersetzen',
  'Paste your token': 'Token einfügen',
  Server: 'Server',
  'The public ListenBrainz API. Change it only for your own server.':
    'Die öffentliche ListenBrainz-API. Ändere sie nur für einen eigenen Server.',
  Connection: 'Verbindung',
  'Test connection': 'Verbindung testen',
  'Scrobble to ListenBrainz': 'An ListenBrainz scrobbeln',
  'Send a now playing event and one listen for each track you play.':
    'Sendet ein Jetzt-läuft-Ereignis und einen Hörbeitrag für jeden gespielten Titel.',
  '{count} listens are waiting to be sent.': '{count} Hörbeiträge warten auf das Senden.',
  'Connected as {name}': 'Verbunden als {name}',
  'No token yet.': 'Noch kein Token.',
  'Token saved. Test the connection.': 'Token gespeichert. Teste die Verbindung.',
  'Checking the token…': 'Token wird geprüft …',
  'Add your ListenBrainz token first.': 'Füge zuerst deinen ListenBrainz-Token hinzu.',
  'The token was not accepted. Copy it again from your ListenBrainz settings.':
    'Der Token wurde nicht akzeptiert. Kopiere ihn erneut aus deinen ListenBrainz-Einstellungen.',
  'Could not reach ListenBrainz. Check the server address and your connection.':
    'ListenBrainz ist nicht erreichbar. Prüfe die Serveradresse und deine Verbindung.',
  'Discord Rich Presence': 'Discord Rich Presence',
  'Show the current track on your Discord profile. It uses the Discord app on this PC.':
    'Zeigt den laufenden Titel im Discord-Profil. Das nutzt die Discord-App auf diesem PC.',
  'Cover Art Resolution': 'Auflösung des Covers',
  'Higher resolution costs a little more bandwidth.':
    'Höhere Auflösung braucht etwas mehr Daten.',
  Standard: 'Standard',
  'High-Res': 'Hohe Auflösung',
  'Keyboard shortcuts': 'Tastenkürzel',
  'They work on any page. On a Mac, use Cmd in place of Ctrl.':
    'Sie wirken auf jeder Seite. Nutze auf dem Mac Cmd statt Ctrl.',
  'Getting started': 'Erste Schritte',
  'The welcome guide opens once on a new install. Watch it again here.':
    'Die Willkommens-Tour erscheint einmal bei einer neuen Installation. Hier kannst du sie erneut ansehen.',
  'Show the welcome guide again': 'Willkommens-Tour erneut zeigen',
  'Window and startup': 'Fenster und Autostart',
  'How Flux closes and how it opens with Windows.':
    'Wie Flux schließt und wie es mit Windows öffnet.',
  'Close to tray': 'In den Infobereich schließen',
  'The X button hides Flux in the tray instead of quitting.':
    'Das X versteckt Flux im Infobereich, statt die App zu beenden.',
  'Start Flux when Windows starts': 'Flux beim Windows-Start öffnen',
  'Flux opens after you sign in to Windows. No admin rights are needed.':
    'Flux öffnet nach der Anmeldung bei Windows. Es sind keine Administratorrechte nötig.',
  'Start minimised': 'Minimiert starten',
  'Show in Windows media controls': 'In den Windows-Mediensteuerungen anzeigen',
  'Mini player': 'Mini-Player',
  'Mini player stays on top': 'Mini-Player bleibt im Vordergrund',
  'A small player that stays on top of other windows. Press Ctrl+Shift+M to show or hide it.':
    'Ein kleiner Player, der über anderen Fenstern bleibt. Mit Strg+Umschalt+M ein- und ausblenden.',
  'Show or hide the mini player': 'Mini-Player ein- oder ausblenden',
  'Close mini player': 'Mini-Player schließen',
  'Open Flux': 'Flux öffnen',
  'Off stops volume keys and the lock screen from controlling Flux.':
    'Aus bedeutet, dass Lautstärketasten und der Sperrbildschirm Flux nicht mehr steuern.',
  'Only used when Flux starts with Windows.': 'Gilt nur, wenn Flux mit Windows startet.',
  'Flux is still running in the tray': 'Flux läuft weiter im Infobereich',
  'Right-click the tray icon and choose Quit to close Flux.':
    'Rechtsklick auf das Symbol im Infobereich und „Beenden“ wählen, um Flux zu schließen.',
  'Dismiss tray hint': 'Hinweis schließen',
  'Library & Cache': 'Mediathek & Cache',
  'Cached tracks make replays instant. Clear them when your library changes.':
    'Zwischengespeicherte Titel starten sofort. Leere sie, wenn sich deine Mediathek ändert.',
  'Refresh Library & Clear Playlist Cache':
    'Mediathek neu laden & Playlist-Cache leeren',
  'Refreshing…': 'Wird neu geladen…',
  'Clear my listening history': 'Hörverlauf löschen',
  'Clear all listening history? This cannot be undone.':
    'Den ganzen Hörverlauf löschen? Das kann nicht rückgängig gemacht werden.',
  'Yes, clear history': 'Ja, Verlauf löschen',
  'Listening history cleared.': 'Hörverlauf gelöscht.',
  'Could not refresh the library. Try again.':
    'Die Mediathek konnte nicht neu geladen werden. Versuche es erneut.',
  'Library refreshed. {count} playlists loaded.':
    'Mediathek neu geladen. {count} Playlists geladen.',
  'Privacy and diagnostics': 'Datenschutz und Diagnose',
  'Find and report problems. Logs stay on this computer.':
    'Probleme finden und melden. Protokolle bleiben auf diesem Computer.',
  'Send anonymous error reports': 'Anonyme Fehlerberichte senden',
  'When off, no error report is sent to the host and no error notice appears. The local log still works.':
    'Wenn aus, geht kein Fehlerbericht an den Host und es erscheint kein Fehlerhinweis. Das lokale Protokoll funktioniert weiter.',
  'Log folder': 'Protokollordner',
  'Open log folder': 'Protokollordner öffnen',
  'Copy diagnostics': 'Diagnose kopieren',
  'Diagnostics copied.': 'Diagnose kopiert.',
  'Could not copy the diagnostics.': 'Die Diagnose konnte nicht kopiert werden.',
  'Account & Session': 'Konto & Sitzung',
  'The user token is stored encrypted on this computer.':
    'Das Nutzer-Token liegt verschlüsselt auf diesem Computer.',
  Storefront: 'Storefront',
  'Token status': 'Token-Status',
  'Signed in': 'Angemeldet',
  'Apple Account': 'Apple Account',
  'Signed in as': 'Angemeldet als',
  'Session active': 'Sitzung aktiv',
  'Session pending': 'Sitzung ausstehend',
  'Signed out': 'Abgemeldet',
  'About & System Versions': 'Über & Systemversionen',
  'What this build runs on.': 'Worauf dieser Build läuft.',
  'Apple Music desktop client': 'Apple-Music-Client für den Desktop',
  Language: 'Sprache',
  'Pick the language of the app. The change applies at once.':
    'Wähle die Sprache der App. Die Änderung wirkt sofort.',
  'Interface language': 'Sprache der Oberfläche',
  'App language': 'Sprache der App',
  custom: 'eigene Farbe',
  'Pick a custom accent colour': 'Eigene Akzentfarbe wählen',
  'Accent presets': 'Akzentfarben',
  'Custom accent hex': 'Eigene Akzentfarbe als Hex-Wert',
  'Use 3 or 6 hex digits, like #38BDF8.': 'Nutze 3 oder 6 Hex-Ziffern, zum Beispiel #38BDF8.',
  'Reset to theme default': 'Auf Design-Standard zurücksetzen',
  'Accent {name}': 'Akzent {name}',

  // Help page
  Guide: 'Anleitung',
  'Short answers. Open a question to read it.':
    'Kurze Antworten. Öffne eine Frage, um sie zu lesen.',
  Version: 'Version',
  'Report a problem': 'Problem melden',
  'Open the issues page': 'Issues-Seite öffnen',
  'Say what you did, what you expected and what happened. The Settings page shows the versions to include.':
    'Schreibe, was du getan hast, was du erwartet hast und was passiert ist. Die Einstellungen zeigen die Versionen dafür.',
  'How do I sign in?': 'Wie melde ich mich an?',
  'Press Sign in to Apple Music in the sidebar. An Apple page opens, and you approve Flux there. The sign-in stays on this computer. In the demo, signing in is not real.':
    'Drücke in der Seitenleiste auf „Bei Apple Music anmelden“. Eine Apple-Seite öffnet sich, dort bestätigst du Flux. Die Anmeldung bleibt auf diesem Computer. In der Demo ist die Anmeldung nicht echt.',
  'How do I change the theme or the accent colour?':
    'Wie ändere ich Design oder Akzentfarbe?',
  'Open Settings and pick a palette in Appearance & Themes. The accent colour sits under the palettes. Ctrl+K and "Toggle theme" also switch the palette.':
    'Öffne die Einstellungen und wähle unter „Aussehen & Designs“ eine Palette. Die Akzentfarbe steht unter den Paletten. Auch Ctrl+K mit „Design wechseln“ schaltet die Palette weiter.',
  'What are the keyboard shortcuts?': 'Welche Tastenkürzel gibt es?',
  'Space plays or pauses. ← and → move 5 seconds. Ctrl+→ and Ctrl+← change song. ↑ and ↓ change the volume. Ctrl+K opens the search box. Esc closes it. Settings lists every shortcut.':
    'Leertaste spielt oder pausiert. ← und → springen 5 Sekunden. Ctrl+→ und Ctrl+← wechseln den Titel. ↑ und ↓ ändern die Lautstärke. Ctrl+K öffnet die Suche. Esc schließt sie. Die Einstellungen listen alle Kürzel.',
  'Where are my listening history and likes saved?':
    'Wo werden Hörverlauf und Likes gespeichert?',
  'On this computer, in the app settings. Likes are a list that Flux keeps itself. Listening counts are kept the same way. Nothing of this goes into your Apple Music account.':
    'Auf diesem Computer, in den App-Einstellungen. Likes sind eine Liste, die Flux selbst führt. Wiedergabezahlen werden genauso gespeichert. Nichts davon geht in dein Apple-Music-Konto.',
  'Does the app send my data anywhere?': 'Sendet die App meine Daten irgendwohin?',
  'Flux sends your Apple Music token and library requests to Apple, and nothing else. There is no analytics. Discord Rich Presence is off until you turn it on, and then it shows the current song only.':
    'Flux sendet dein Apple-Music-Token und Mediathek-Anfragen an Apple, sonst nichts. Es gibt keine Analyse. Discord Rich Presence ist aus, bis du es einschaltest; dann zeigt es nur den laufenden Titel.',
  'How do I clear my data?': 'Wie lösche ich meine Daten?',
  'Settings › Your listening › Clear my listening history removes the counts. To remove likes, press the heart again on each song. Sign out removes the saved Apple Music session.':
    'Einstellungen › Dein Hörverlauf › Hörverlauf löschen entfernt die Zahlen. Um Likes zu entfernen, drücke bei jedem Titel erneut das Herz. Abmelden entfernt die gespeicherte Apple-Music-Sitzung.',
  'A song will not play. What do I do?': 'Ein Titel spielt nicht. Was kann ich tun?',
  'Check that you are signed in. Press play again. If the song still fails, open Settings and press Refresh Library & Clear Playlist Cache. A short notice above the player bar names the problem.':
    'Prüfe, ob du angemeldet bist. Drücke erneut auf Abspielen. Wenn der Titel weiter fehlschlägt, öffne die Einstellungen und drücke „Mediathek neu laden & Playlist-Cache leeren“. Ein kurzer Hinweis über der Player-Leiste nennt das Problem.',

  // Welcome guide
  'Welcome to Flux': 'Willkommen bei Flux',
  'Flux plays Apple Music on this computer. Sign in once to load your library and your playlists.':
    'Flux spielt Apple Music auf diesem Computer. Melde dich einmal an, um deine Mediathek und deine Playlists zu laden.',
  'This is the demo. It does not sign in to Apple Music for real.':
    'Dies ist die Demo. Sie meldet sich nicht wirklich bei Apple Music an.',
  'Signed in as {name}': 'Angemeldet als {name}',
  'Make it yours': 'Mach es zu deinem',
  'Pick a palette and an accent colour. You can change them any time.':
    'Wähle eine Palette und eine Akzentfarbe. Du kannst sie jederzeit ändern.',
  'Keys that save time': 'Tasten, die Zeit sparen',
  'These work on every page. On a Mac, use Cmd in place of Ctrl.':
    'Sie wirken auf jeder Seite. Nutze auf dem Mac Cmd statt Ctrl.',
  'Find your things': 'Finde deine Bereiche',
  'Four places you will use often.': 'Vier Bereiche, die du oft nutzt.',
  'In the sidebar, under Library.': 'In der Seitenleiste, unter Mediathek.',
  'In the player bar, beside the volume. It shows what plays next.':
    'In der Player-Leiste, neben der Lautstärke. Sie zeigt, was als Nächstes läuft.',
  'In the sidebar. It counts plays, artists and albums.':
    'In der Seitenleiste. Sie zählt Wiedergaben, Künstler und Alben.',
  'At the bottom of the sidebar. Short answers to common questions.':
    'Unten in der Seitenleiste. Kurze Antworten auf häufige Fragen.',
  'Play or pause': 'Abspielen oder pausieren',
  'Back or forward 5 seconds': '5 Sekunden zurück oder vor',
  'Next song': 'Nächster Titel',
  'Open the search box': 'Suche öffnen',
  'Back 5 seconds / forward 5 seconds': '5 Sekunden zurück / 5 Sekunden vor',
  'Back 30 seconds / forward 30 seconds': '30 Sekunden zurück / 30 Sekunden vor',
  'Volume up / down': 'Lautstärke erhöhen / senken',
  'Mute or unmute': 'Stumm schalten oder Ton an',
  'Close the search box or the queue': 'Suche oder Warteschlange schließen',
  'Welcome guide done': 'Tour beendet',
  'Welcome guide skipped': 'Tour übersprungen',
  'Dismiss': 'Schließen',

  // Toasts and errors from the app
  Paused: 'Pausiert',
  Playing: 'Wiedergabe läuft',
  Muted: 'Stumm',
  'Volume {percent}%': 'Lautstärke {percent}%',
  'Forward {seconds} s · {time}': '{seconds} s vor · {time}',
  'Back {seconds} s · {time}': '{seconds} s zurück · {time}',
  'Apple rejected this sign-in. Please try again.':
    'Apple hat diese Anmeldung abgelehnt. Versuche es erneut.',
  'Flux could not save the Apple Music session.':
    'Flux konnte die Apple-Music-Sitzung nicht speichern.',
  'MusicKit is unavailable.': 'MusicKit ist nicht verfügbar.',
  'Sign in was cancelled.': 'Die Anmeldung wurde abgebrochen.',
  'Your Apple Music session expired. Sign in again.':
    'Deine Apple-Music-Sitzung ist abgelaufen. Melde dich erneut an.',
  'Could not load this playlist.': 'Diese Playlist konnte nicht geladen werden.',
  'Could not load your library.': 'Deine Mediathek konnte nicht geladen werden.',
  'Search failed.': 'Die Suche ist fehlgeschlagen.',
  'Sign in to search Apple Music.': 'Melde dich an, um Apple Music zu durchsuchen.',
  'Playback failed.': 'Die Wiedergabe ist fehlgeschlagen.',
  'On this device': 'Auf diesem Gerät',
  'Unknown artist': 'Unbekannter Künstler',
  'Unknown track': 'Unbekannter Titel',
  'Unknown album': 'Unbekanntes Album',
  'Something went wrong': 'Etwas ist schiefgelaufen',
  Details: 'Details',
  'Dismiss error notice': 'Fehlerhinweis schließen',
  'Untitled playlist': 'Playlist ohne Namen',

  // Dates and durations
  '{minutes} min': '{minutes} Min.',
  '{hours} hr': '{hours} Std.',
  '{hours} hr {minutes} min': '{hours} Std. {minutes} Min.',
  'less than 1 min': 'weniger als 1 Min.',
  '0 min': '0 Min.',
  '{count} songs': '{count} Songs',
  '{count} plays': '{count} Wiedergaben',
  '1 play': '1 Wiedergabe',
  Plays: 'Wiedergaben',
  'tracks started': 'gestartete Titel',
  'nothing counted yet': 'noch nichts gezählt',
  '{current} of {total}': '{current} von {total}',
  '{shown} of {total} tracks': '{shown} von {total} Titeln',
  '{count} tracks': '{count} Titel',
  '{count} playlists': '{count} Playlists',
  '{count} playlists from Apple Music': '{count} Playlists aus Apple Music',
  '{count} liked song': '{count} Lieblingssong',
  '{count} liked songs': '{count} Lieblingssongs',
  '{name} theme · saved on this device': 'Design {name} · auf diesem Gerät gespeichert',
  'saved in Flux': 'in Flux gespeichert',
  'Did you know': 'Gewusst',
  Connected: 'Verbunden',
  Account: 'Konto',
  Loading: 'Wird geladen',
  'Loading tracks…': 'Titel werden geladen…',
  Rename: 'Umbenennen',
  Delete: 'Löschen',
  Close: 'Schließen',
  Minimize: 'Minimieren',
  Maximize: 'Maximieren',
  Clear: 'Leeren',
  Tracks: 'Titel',
  'Sort tracks': 'Titel sortieren',
  'Play next': 'Als Nächstes',
  'Delete “{name}”?': '„{name}“ löschen?',
  'Nothing queued. Play something, or use Play next on a song.':
    'Nichts in der Warteschlange. Spiele etwas oder nutze „Als Nächstes“ an einem Titel.',
  'Counted while tracks play, and saved on this computer only.':
    'Wird beim Abspielen gezählt und nur auf diesem Computer gespeichert.',
  'Start a track and your plays will show up here. Time counts only while the music plays, so a pause adds nothing.':
    'Starte einen Titel, dann erscheinen die Wiedergaben hier. Die Zeit zählt nur beim Abspielen, eine Pause fügt nichts hinzu.',
  'Play counts and times stay on this computer. They are never sent anywhere.':
    'Wiedergabezahlen und Zeiten bleiben auf diesem Computer. Sie werden nirgendwohin gesendet.',
  'Press the heart on a track row or in the player bar. Liked songs appear here.':
    'Drücke das Herz in einer Titelzeile oder in der Player-Leiste. Dann erscheinen die Songs hier.',
  'No liked songs match “{query}”.': 'Keine Lieblingssongs passen zu „{query}“.',
  'No tracks match “{query}”.': 'Keine Titel passen zu „{query}“.',
  'Sign in to search the catalogue and your own playlists.':
    'Melde dich an, um den Katalog und deine Playlists zu durchsuchen.',
  'Try a song, artist, album or playlist. Press':
    'Probiere einen Titel, Künstler, ein Album oder eine Playlist. Drücke',
  'to open this box from any page.': 'um dieses Feld auf jeder Seite zu öffnen.',
  'for “{query}”': 'für „{query}“',
  Run: 'Ausführen',
  Open: 'Öffnen',
  'Open {name}': '{name} öffnen',
  'Custom accent {hex}': 'Eigene Akzentfarbe {hex}',
  'Add to queue': 'Zur Warteschlange',
  'Add to playlist…': 'Zur Playlist hinzufügen…',
  'Remove from this playlist': 'Aus dieser Playlist entfernen',
  '{count} song waiting': 'Ein Song wartet',
  '{count} songs waiting': '{count} Songs warten',

  // Explicit songs
  Explicit: 'Explizit',
  'Explicit song': 'Expliziter Titel',
  'Explicit songs are blocked for this account. Allow them at music.apple.com → Settings → Parental Controls → Content Restrictions → Music → Explicit.':
    'Explizite Titel sind für dieses Konto gesperrt. Erlaube sie auf music.apple.com → Einstellungen → Kindersicherung → Inhaltsbeschränkungen → Musik → Explizit.',
  'Play the clean version instead': 'Stattdessen die saubere Version abspielen',

  // Lyrics
  Lyrics: 'Songtexte',
  'Full screen': 'Vollbild',
  'Exit full screen': 'Vollbild verlassen',
  'Close lyrics': 'Songtexte schließen',
  'Pick a song to see its lyrics': 'Wähle einen Titel, um den Songtext zu sehen',
  'Loading lyrics…': 'Songtext wird geladen…',
  'Lyrics not available for this song': 'Für diesen Titel gibt es keine Songtexte',
  'Flux shows lyrics that the music service sends for a song.':
    'Flux zeigt Songtexte, die der Musikdienst für einen Titel liefert.',
  'No lyrics for this song': 'Keine Songtexte für diesen Titel',
  'Lyrics come from LRCLIB, a free and open lyrics library.':
    'Die Songtexte kommen von LRCLIB, einer freien und offenen Songtext-Bibliothek.',
  'Click a line to play from there': 'Klicke eine Zeile, um von dort zu spielen',
  'Close the search box, the queue or the lyrics':
    'Suche, Warteschlange oder Songtexte schließen',
}
