using System.Text.Json;
using System.Windows;
using Flux.Host.Interop;
using Windows.Media;
using Windows.Media.Playback;
using Windows.Storage.Streams;

namespace Flux.Host.Services;

/// <summary>
/// Publishes the current song to the Windows media controls (the media pop-up
/// and the lock screen) through the System Media Transport Controls.
///
/// The UI is the source of truth: it sends every state change over the bridge.
/// A media key or a pop-up button comes back to the UI as a normal player
/// command, so there is only one playback path. Every WinRT call is guarded: a
/// missing session or a failed artwork download only logs a warning.
/// </summary>
public sealed class SmtcService : IDisposable
{
    private readonly MediaPlayer _player;
    private readonly SystemMediaTransportControls _controls;
    private readonly IpcBridge _bridge;

    private bool _enabled = true;
    private bool _hasTrack;
    private bool _disposed;

    // The last state, so switching the setting back on can publish at once.
    private string _title = string.Empty;
    private string _artist = string.Empty;
    private string _album = string.Empty;
    private string _artworkUrl = string.Empty;
    private bool _isPlaying;
    private long _positionMs;
    private long _durationMs;

    public SmtcService(IpcBridge bridge)
    {
        _bridge = bridge;

        _player = new MediaPlayer();
        // The command manager would consume the buttons itself. This app sends
        // every command to the UI, so it stays off.
        _player.CommandManager.IsEnabled = false;

        _controls = _player.SystemMediaTransportControls;
        _controls.IsEnabled = false;
        _controls.IsPlayEnabled = true;
        _controls.IsPauseEnabled = true;
        _controls.IsNextEnabled = true;
        _controls.IsPreviousEnabled = true;
        _controls.IsStopEnabled = true;
        // The app has no fast forward, rewind, shuffle or repeat buttons here.
        _controls.IsFastForwardEnabled = false;
        _controls.IsRewindEnabled = false;
        _controls.IsChannelUpEnabled = false;
        _controls.IsChannelDownEnabled = false;
        _controls.PlaybackStatus = MediaPlaybackStatus.Closed;
        _controls.DisplayUpdater.Type = MediaPlaybackType.Music;

        _controls.ButtonPressed += OnButtonPressed;
        _controls.PlaybackPositionChangeRequested += OnPositionChangeRequested;

        HostLog.Info("Windows media controls ready.");
    }

    /// <summary>Applies a state report from the UI. Called on the UI thread.</summary>
    public void Update(JsonElement? payload)
    {
        if (!_enabled || _disposed) return;
        if (payload is not { ValueKind: JsonValueKind.Object } body) return;

        try
        {
            _title = ReadString(body, "title", 300);
            _artist = ReadString(body, "artist", 300);
            _album = ReadString(body, "album", 300);
            _artworkUrl = ReadString(body, "artworkUrl", 1000);
            _isPlaying = ReadBool(body, "isPlaying");
            _positionMs = ReadLong(body, "positionMs");
            _durationMs = ReadLong(body, "durationMs");

            if (string.IsNullOrWhiteSpace(_title))
            {
                Clear();
                return;
            }

            Publish();
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Windows media controls update failed: {exception.Message}");
        }
    }

    /// <summary>Off clears the session; on publishes the last song again.</summary>
    public void SetEnabled(bool enabled)
    {
        if (_disposed) return;
        _enabled = enabled;

        try
        {
            if (!enabled)
            {
                _controls.IsEnabled = false;
                _controls.DisplayUpdater.ClearAll();
                _controls.PlaybackStatus = MediaPlaybackStatus.Stopped;
                HostLog.Info("Windows media controls off.");
                return;
            }

            HostLog.Info("Windows media controls on.");
            if (_hasTrack) Publish();
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Windows media controls could not change state: {exception.Message}");
        }
    }

    private void Publish()
    {
        _hasTrack = true;
        _controls.IsEnabled = true;

        var updater = _controls.DisplayUpdater;
        updater.Type = MediaPlaybackType.Music;
        updater.MusicProperties.Title = _title;
        updater.MusicProperties.Artist = string.IsNullOrWhiteSpace(_artist) ? "Flux" : _artist;
        updater.MusicProperties.AlbumTitle = _album;

        if (!string.IsNullOrWhiteSpace(_artworkUrl) && Uri.TryCreate(_artworkUrl, UriKind.Absolute, out var artUri))
        {
            try
            {
                updater.Thumbnail = RandomAccessStreamReference.CreateFromUri(artUri);
            }
            catch (Exception exception)
            {
                // A missing cover is not a reason to hide the song.
                updater.Thumbnail = null;
                HostLog.Warning($"Media artwork could not be loaded: {exception.Message}");
            }
        }
        else
        {
            updater.Thumbnail = null;
        }

        updater.Update();

        _controls.PlaybackStatus = _isPlaying
            ? MediaPlaybackStatus.Playing
            : MediaPlaybackStatus.Paused;

        var duration = TimeSpan.FromMilliseconds(Math.Max(0, _durationMs));
        var position = TimeSpan.FromMilliseconds(Math.Clamp(_positionMs, 0, Math.Max(0, _durationMs)));
        _controls.UpdateTimelineProperties(new SystemMediaTransportControlsTimelineProperties
        {
            StartTime = TimeSpan.Zero,
            MinSeekTime = TimeSpan.Zero,
            MaxSeekTime = duration,
            Position = position,
            EndTime = duration,
        });
    }

    private void Clear()
    {
        _hasTrack = false;
        _controls.IsEnabled = false;
        _controls.DisplayUpdater.ClearAll();
        _controls.PlaybackStatus = MediaPlaybackStatus.Stopped;
    }

    private void OnButtonPressed(
        SystemMediaTransportControls sender,
        SystemMediaTransportControlsButtonPressedEventArgs args)
    {
        try
        {
            switch (args.Button)
            {
                case SystemMediaTransportControlsButton.Play:
                case SystemMediaTransportControlsButton.Pause:
                    SendCommand("player:toggle");
                    break;
                case SystemMediaTransportControlsButton.Next:
                    SendCommand("player:next");
                    break;
                case SystemMediaTransportControlsButton.Previous:
                    SendCommand("player:previous");
                    break;
                case SystemMediaTransportControlsButton.Stop:
                    SendCommand("player:stop");
                    break;
                default:
                    // Buttons the app does not use stay disabled, so nothing is sent.
                    break;
            }
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Windows media button failed: {exception.Message}");
        }
    }

    private void OnPositionChangeRequested(
        SystemMediaTransportControls sender,
        PlaybackPositionChangeRequestedEventArgs args)
    {
        try
        {
            SendCommand("player:seek", new
            {
                positionMs = (long)args.RequestedPlaybackPosition.TotalMilliseconds,
            });
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Windows media seek failed: {exception.Message}");
        }
    }

    /// <summary>The WinRT events arrive on a worker thread; the bridge needs the UI thread.</summary>
    private void SendCommand(string type, object? payload = null)
    {
        var dispatcher = Application.Current?.Dispatcher;
        if (dispatcher is null) return;

        dispatcher.BeginInvoke(() =>
        {
            try
            {
                _bridge.SendCommand(type, payload);
            }
            catch (Exception exception)
            {
                HostLog.Warning($"Media command could not reach the UI: {exception.Message}");
            }
        });
    }

    private static string ReadString(JsonElement body, string name, int maxLength)
    {
        if (!body.TryGetProperty(name, out var value) || value.ValueKind != JsonValueKind.String)
        {
            return string.Empty;
        }

        var text = value.GetString() ?? string.Empty;
        return text.Length > maxLength ? text[..maxLength] : text;
    }

    private static bool ReadBool(JsonElement body, string name)
    {
        return body.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.True;
    }

    private static long ReadLong(JsonElement body, string name)
    {
        if (!body.TryGetProperty(name, out var value) || value.ValueKind != JsonValueKind.Number)
        {
            return 0;
        }

        return value.TryGetInt64(out var number) ? number : (long)value.GetDouble();
    }

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;

        try
        {
            _controls.ButtonPressed -= OnButtonPressed;
            _controls.PlaybackPositionChangeRequested -= OnPositionChangeRequested;
            _controls.IsEnabled = false;
            _controls.DisplayUpdater.ClearAll();
            _player.Dispose();
            HostLog.Info("Windows media controls closed.");
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Windows media controls could not close: {exception.Message}");
        }
    }
}
