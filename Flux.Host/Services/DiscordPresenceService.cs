using DiscordRPC;

namespace Flux.Host.Services;

/// <summary>Track data the renderer sends for a Rich Presence update.</summary>
public sealed record DiscordPresencePayload(
    string? Title,
    string? Artist,
    string? Album,
    string? ArtworkUrl,
    double PositionMs,
    double DurationMs);

/// <summary>
/// Optional Discord Rich Presence. It talks to the local Discord desktop client
/// over IPC, so the user only flips the Settings toggle and needs no setup.
/// Every call is defensive: Discord may be closed, restarting or unreachable.
/// </summary>
public sealed class DiscordPresenceService : IDisposable
{
    // Replace with the Flux application id from the Discord Developer Portal.
    // The application id is public, not a secret.
    private const string DiscordClientId = "1580345916731297876";

    private const int PauseClearDelayMs = 2_500;
    private const int MaxTextLength = 128;
    private const string SmallImageKey = "flux_logo";

    private readonly object _gate = new();
    private readonly Timer _pauseTimer;
    private DiscordRpcClient? _client;
    private bool _enabled;
    private bool _disposed;

    public DiscordPresenceService()
    {
        _pauseTimer = new Timer(_ => ClearPresence(), null, Timeout.Infinite, Timeout.Infinite);
    }

    /// <summary>Settings toggle. Off disposes the IPC connection completely.</summary>
    public void SetEnabled(bool enabled)
    {
        lock (_gate)
        {
            if (_disposed || _enabled == enabled) return;
            _enabled = enabled;

            if (!enabled)
            {
                CancelPause();
                DisposeClient();
                HostLog.Write("Discord RPC disabled.");
                return;
            }

            EnsureClient();
        }
    }

    /// <summary>Broadcasts the current track, its cover and the live progress bar.</summary>
    public void Update(DiscordPresencePayload payload)
    {
        lock (_gate)
        {
            if (!_enabled || _disposed) return;

            // A track change arrives within the pause window, so keep the presence.
            CancelPause();

            var client = EnsureClient();
            if (client is null) return;

            var now = DateTime.UtcNow;
            var position = Math.Max(0, payload.PositionMs) / 1000d;
            var duration = Math.Max(0, payload.DurationMs) / 1000d;

            var title = string.IsNullOrWhiteSpace(payload.Title) ? "Flux" : payload.Title;
            var artist = string.IsNullOrWhiteSpace(payload.Artist) ? "Apple Music" : payload.Artist;
            var album = string.IsNullOrWhiteSpace(payload.Album) ? title : payload.Album;

            var presence = new RichPresence
            {
                Type = ActivityType.Listening,
                // The member list shows the song title instead of the app name.
                StatusDisplay = StatusDisplayType.Details,
                Details = Truncate(title),
                State = Truncate(artist),
                // Discord draws the progress bar from these two instants.
                Timestamps = new Timestamps(now.AddSeconds(-position))
                {
                    End = duration > 0
                        ? now.AddSeconds(Math.Max(1, duration - position))
                        : null,
                },
                Assets = new Assets
                {
                    // Album cover only: no small badge on the artwork corner.
                    LargeImageKey = ImageKey(payload.ArtworkUrl),
                    LargeImageText = Truncate(album),
                },
            };

            try
            {
                client.SetPresence(presence);
            }
            catch (Exception exception)
            {
                HostLog.Write($"Discord presence update failed: {exception.Message}");
                DisposeClient();
            }
        }
    }

    /// <summary>
    /// Playback paused: wait 2.5s before clearing, so a track skip or a playlist
    /// switch never flashes the presence away.
    /// </summary>
    public void Pause()
    {
        lock (_gate)
        {
            if (!_enabled || _disposed) return;
            _pauseTimer.Change(PauseClearDelayMs, Timeout.Infinite);
        }
    }

    /// <summary>Clears the activity but keeps the IPC connection for the next song.</summary>
    public void Clear()
    {
        lock (_gate)
        {
            CancelPause();
            ClearPresence();
        }
    }

    private void ClearPresence()
    {
        var client = _client;
        if (client is null) return;
        try
        {
            client.ClearPresence();
        }
        catch (Exception exception)
        {
            HostLog.Write($"Discord presence clear failed: {exception.Message}");
        }
    }

    private void CancelPause()
    {
        _pauseTimer.Change(Timeout.Infinite, Timeout.Infinite);
    }

    private DiscordRpcClient? EnsureClient()
    {
        if (_client is { IsInitialized: true }) return _client;

        try
        {
            if (_client is null)
            {
                _client = new DiscordRpcClient(DiscordClientId);
                _client.OnError += (_, args) => HostLog.Write($"Discord RPC error: {args}");
            }

            if (!_client.Initialize())
            {
                HostLog.Write("Discord RPC: no local Discord client responded.");
                return null;
            }

            HostLog.Write("Discord RPC connected.");
            return _client;
        }
        catch (Exception exception)
        {
            HostLog.Write($"Discord RPC could not connect: {exception.Message}");
            DisposeClient();
            return null;
        }
    }

    private void DisposeClient()
    {
        var client = _client;
        _client = null;
        if (client is null) return;

        try
        {
            if (client.IsInitialized) client.ClearPresence();
        }
        catch
        {
            // Discord may already be gone.
        }

        try
        {
            client.Dispose();
        }
        catch
        {
            // Nothing left to release.
        }
    }

    /// <summary>Discord rejects asset keys over 256 characters.</summary>
    private static string ImageKey(string? artworkUrl)
    {
        if (string.IsNullOrWhiteSpace(artworkUrl)) return SmallImageKey;
        var clean = artworkUrl.Trim();
        // A truncated URL would not load, so fall back to the Flux mark instead.
        return clean.Length <= 256 ? clean : SmallImageKey;
    }

    private static string Truncate(string value) =>
        value.Length <= MaxTextLength ? value : value[..MaxTextLength];

    public void Dispose()
    {
        lock (_gate)
        {
            if (_disposed) return;
            _disposed = true;
            CancelPause();
            DisposeClient();
            _pauseTimer.Dispose();
        }
    }
}
