using System.Diagnostics;
using System.IO;
using System.Text.Json;
using Flux.Host.Services;
using Microsoft.Web.WebView2.Core;

namespace Flux.Host.Interop;

/// <summary>
/// JSON message bridge between the Vue UI (PostWebMessageAsJson / window.chrome.webview)
/// and the native host. Message shape: { "type": string, "payload": object }.
/// </summary>
public sealed class IpcBridge : IDisposable
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private readonly CoreWebView2 _core;
    private readonly SessionStore _sessions;
    private readonly DeveloperTokenProvider _tokens;
    private readonly MainWindow _window;
    private readonly DiscordPresenceService _discord = new();
    private readonly UpdateService _updates = new();
    private readonly ListenBrainzService _listenBrainz;

    /// <summary>Set by the window after WebView2 starts; null when SMTC is unavailable.</summary>
    public SmtcService? MediaSession { get; set; }

    public IpcBridge(
        CoreWebView2 core,
        SessionStore sessions,
        DeveloperTokenProvider tokens,
        MainWindow window)
    {
        _core = core;
        _sessions = sessions;
        _tokens = tokens;
        _window = window;
        _listenBrainz = new ListenBrainzService(this);
        _core.WebMessageReceived += OnWebMessageReceived;
    }

    private void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        HostMessage? message;
        try
        {
            message = JsonSerializer.Deserialize<HostMessage>(e.WebMessageAsJson, JsonOptions);
        }
        catch (JsonException)
        {
            return;
        }

        if (string.IsNullOrEmpty(message?.Type)) return;

        HostLog.Write($"IPC <- {message.Type}");

        switch (message.Type)
        {
            case "session:restore":
                Send("session:restored", _sessions.Load());
                break;

            case "session:save":
                HandleSave(message.Payload);
                break;

            case "session:clear":
                _sessions.Clear();
                ClearAppleCookies();
                HostLog.Write("Session cleared (token, storefront and Apple cookies).");
                Send("session:cleared", new { ok = true });
                break;

            case "auth:token":
                _ = SendDeveloperTokenAsync(force: false);
                break;

            case "auth:refreshToken":
                _ = SendDeveloperTokenAsync(force: true);
                break;

            case "window:drag":
                _window.BeginDrag();
                break;

            case "window:minimize":
                _window.WindowState = System.Windows.WindowState.Minimized;
                break;

            case "window:maximize":
                _window.ToggleMaximize();
                break;

            case "window:close":
                _window.Close();
                break;

            case "window:settings":
                Send("window:settings", BuildWindowSettings());
                break;

            case "window:set":
                HandleWindowSetting(message.Payload);
                break;

            case "ui:appearance":
                _window.SetTrayAppearance(new TrayAppearance(
                    ReadString(message.Payload, "locale", 8),
                    ReadString(message.Payload, "accent", 9),
                    ReadString(message.Payload, "surface", 9),
                    ReadString(message.Payload, "text", 9),
                    ReadString(message.Payload, "muted", 9),
                    ReadString(message.Payload, "dim", 9)));
                break;

            case "mini:toggle":
                _window.ToggleMiniPlayer();
                break;

            case "mini:onTop":
                _window.SetMiniAlwaysOnTop(ReadEnabled(message.Payload));
                break;

            case "mini:state":
                _window.PublishMiniState(message.Payload);
                break;

            case "app:info":
                Send("app:info", new
                {
                    mode = Mode,
                    version = Version,
                    app = AppVersion,
                    dotnet = Environment.Version.ToString(),
                    webview2 = WebViewVersion(),
                    os = Environment.OSVersion.VersionString,
                    logPath = HostLog.DirectoryPath,
                });
                break;

            case "log:error":
                HandleUiError(message.Payload);
                break;

            case "log:debug":
                HandleDebugLog(message.Payload);
                break;

            case "logs:open":
                OpenLogFolder();
                break;

            case "logs:diagnostics":
                Send("logs:diagnostics", BuildDiagnostics());
                break;

            case "clipboard:write":
                CopyToClipboard(message.Payload);
                break;

            case "smtc.update":
                MediaSession?.Update(message.Payload);
                break;

            case "smtc.enabled":
                MediaSession?.SetEnabled(ReadEnabled(message.Payload));
                break;

            case "auth:signInFailed":
                HostLog.Warning($"Sign-in failed: {ReadString(message.Payload, "reason", 200)}");
                break;

            case "discord:update":
                HandleDiscordUpdate(message.Payload);
                break;

            case "discord:pause":
                _discord.Pause();
                break;

            case "discord:clear":
                _discord.Clear();
                break;

            case "discord:toggle":
                _discord.SetEnabled(ReadEnabled(message.Payload));
                break;

            case "update:check":
                _ = HandleUpdateCheckAsync(ReadBool(message.Payload, "manual"));
                break;

            case "update:download":
                _ = HandleUpdateDownloadAsync();
                break;

            case "update:install":
                HandleUpdateInstall();
                break;

            case "listenbrainz:request":
                _ = _listenBrainz.RequestAsync(ReadString(message.Payload, "id", 80), message.Payload);
                break;
        }
    }

    /// <summary>
    /// Reads the release feed in the background. The UI decides what to show;
    /// a failed check is quiet unless the user asked for it.
    /// </summary>
    private async Task HandleUpdateCheckAsync(bool manual)
    {
        var (candidate, error) = await _updates.CheckAsync();

        if (error is not null)
        {
            Send("update:error", new { manual, message = error });
            return;
        }

        if (candidate is null)
        {
            Send("update:none", new { manual, version = Version });
            return;
        }

        Send("update:available", new
        {
            manual,
            version = candidate.Version,
            tag = candidate.Tag,
            name = candidate.Name,
            size = candidate.Size,
        });
    }

    /// <summary>Streams the installer and reports a calm, coarse progress value.</summary>
    private async Task HandleUpdateDownloadAsync()
    {
        var candidate = _updates.LastCandidate;
        if (candidate is null)
        {
            Send("update:downloadFailed", new { message = "No update is ready to download." });
            return;
        }

        var (path, error) = await _updates.DownloadAsync(candidate, (received, total) =>
        {
            var percent = total > 0 ? Math.Round(received * 100.0 / total, 1) : 0;
            Send("update:progress", new { received, total, percent });
        });

        if (path is null || error is not null)
        {
            Send("update:downloadFailed", new { message = error ?? "The download failed." });
            return;
        }

        Send("update:downloaded", new { version = candidate.Version });
    }

    /// <summary>Starts the installer, then quits so it can replace the files.</summary>
    private void HandleUpdateInstall()
    {
        var (started, error) = _updates.Install();
        if (!started)
        {
            Send("update:installFailed", new { message = error ?? "The installer could not start." });
            return;
        }

        Send("update:installing", null);
        _window.Quit();
    }

    private void HandleDiscordUpdate(JsonElement? payload)
    {
        if (payload is not { ValueKind: JsonValueKind.Object } body) return;
        try
        {
            var presence = body.Deserialize<DiscordPresencePayload>(JsonOptions);
            if (presence is not null) _discord.Update(presence);
        }
        catch (JsonException exception)
        {
            HostLog.Warning($"Discord payload rejected: {exception.Message}");
        }
    }

    /// <summary>
    /// A UI error that the Vue error handler caught. The report holds the message,
    /// the stack, the route and the app version. It never holds account data.
    /// </summary>
    private static void HandleUiError(JsonElement? payload)
    {
        if (payload is not { ValueKind: JsonValueKind.Object } body) return;

        var message = ReadString(body, "message", 400).ReplaceLineEndings(" ");
        var stack = ReadString(body, "stack", 8000);
        var route = ReadString(body, "route", 200);
        var version = ReadString(body, "version", 40);
        var kind = ReadString(body, "kind", 40);

        if (string.IsNullOrWhiteSpace(message)) message = "Unknown UI error";
        HostLog.ErrorWithDetails(
            $"UI error ({kind}) at {route} on Flux {version}: {message}",
            stack);
    }

    /// <summary>A diagnostic line from the UI. Never a user-facing error.</summary>
    private static void HandleDebugLog(JsonElement? payload)
    {
        if (payload is not { ValueKind: JsonValueKind.Object } body) return;
        var message = ReadString(body, "message", 800).ReplaceLineEndings(" ");
        if (string.IsNullOrWhiteSpace(message)) return;
        HostLog.Debug(message);
    }

    /// <summary>Opens the log folder in File Explorer.</summary>
    private static void OpenLogFolder()
    {
        try
        {
            Directory.CreateDirectory(HostLog.DirectoryPath);
            Process.Start(new ProcessStartInfo
            {
                FileName = "explorer.exe",
                Arguments = $"\"{HostLog.DirectoryPath}\"",
                UseShellExecute = true,
            });
            HostLog.Info("Log folder opened.");
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Could not open the log folder: {exception.Message}");
        }
    }

    /// <summary>
    /// Copies the diagnostics text. The native clipboard works even when the
    /// WebView does not have focus, which the browser clipboard API needs.
    /// </summary>
    private void CopyToClipboard(JsonElement? payload)
    {
        var text = ReadString(payload, "text", 20000);
        if (text.Length == 0)
        {
            Send("clipboard:written", new { ok = false });
            return;
        }

        try
        {
            System.Windows.Clipboard.SetText(text);
            Send("clipboard:written", new { ok = true });
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Clipboard write failed: {exception.Message}");
            Send("clipboard:written", new { ok = false });
        }
    }

    /// <summary>Version, OS, log path and the last error and warning lines.</summary>
    private static object BuildDiagnostics()
    {
        var lines = new List<string>();
        try
        {
            var path = HostLog.CurrentFilePath;
            if (File.Exists(path))
            {
                foreach (var line in File.ReadLines(path))
                {
                    if (line.Contains("[error]", StringComparison.OrdinalIgnoreCase)
                        || line.Contains("[warning]", StringComparison.OrdinalIgnoreCase))
                    {
                        lines.Add(line);
                    }
                }

                if (lines.Count > 20) lines = lines.GetRange(lines.Count - 20, 20);
            }
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Diagnostics read failed: {exception.Message}");
        }

        return new
        {
            version = AppVersion,
            os = Environment.OSVersion.VersionString,
            logPath = HostLog.DirectoryPath,
            logFile = HostLog.CurrentFilePath,
            lines,
        };
    }

    /// <summary>The three real states: two saved host values and the live Run key.</summary>
    private static object BuildWindowSettings() => new
    {
        closeToTray = WindowPreferences.CloseToTray,
        startMinimized = WindowPreferences.StartMinimized,
        startWithWindows = StartupRegistration.IsEnabled,
    };

    /// <summary>Applies one switch and answers with the real state after the change.</summary>
    private void HandleWindowSetting(JsonElement? payload)
    {
        if (payload is not { ValueKind: JsonValueKind.Object }) return;

        var key = ReadString(payload, "key", 40);
        var enabled = ReadBool(payload, "enabled");

        switch (key)
        {
            case "closeToTray":
                WindowPreferences.SetCloseToTray(enabled);
                break;
            case "startMinimized":
                WindowPreferences.SetStartMinimized(enabled);
                break;
            case "startWithWindows":
                StartupRegistration.SetEnabled(enabled);
                break;
            default:
                return;
        }

        HostLog.Info($"Window setting {key} set to {enabled}.");
        Send("window:settings", BuildWindowSettings());
    }

    private static bool ReadBool(JsonElement? payload, string name)
    {
        if (payload is not { ValueKind: JsonValueKind.Object } body) return false;
        return body.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.True;
    }

    private static string ReadString(JsonElement? payload, string name, int maxLength)
    {
        if (payload is not { ValueKind: JsonValueKind.Object } body) return string.Empty;
        if (!body.TryGetProperty(name, out var value) || value.ValueKind != JsonValueKind.String)
        {
            return string.Empty;
        }

        var text = value.GetString() ?? string.Empty;
        return text.Length > maxLength ? text[..maxLength] : text;
    }

    private static bool ReadEnabled(JsonElement? payload)
    {
        if (payload is not { ValueKind: JsonValueKind.Object } body) return false;
        return body.TryGetProperty("enabled", out var enabled)
            && enabled.ValueKind == JsonValueKind.True;
    }

    private string WebViewVersion()
    {
        try
        {
            return _core.Environment.BrowserVersionString;
        }
        catch
        {
            return "unknown";
        }
    }

    public void Dispose() => _discord.Dispose();

    private void HandleSave(JsonElement? payload)
    {
        if (payload is not { ValueKind: JsonValueKind.Object } body)
        {
            Send("session:saved", new { ok = false, savedAt = (string?)null });
            return;
        }

        var token = body.TryGetProperty("musicUserToken", out var tokenElement)
            ? tokenElement.GetString()
            : null;
        var storefront = body.TryGetProperty("storefront", out var storefrontElement)
            ? storefrontElement.GetString()
            : null;

        if (string.IsNullOrWhiteSpace(token))
        {
            Send("session:saved", new { ok = false, savedAt = (string?)null });
            return;
        }

        try
        {
            var snapshot = _sessions.Save(token, storefront);
            HostLog.Info($"Sign-in succeeded, session saved (storefront {storefront ?? "none"})");
            Send("session:saved", new { ok = true, savedAt = snapshot.SavedAt });
        }
        catch (IOException exception)
        {
            HostLog.Error("Session write failed.", exception);
            Send("session:saved", new { ok = false, savedAt = (string?)null });
        }
    }

    public void NotifyReady()
    {
        Send("host:ready", new { mode = Mode, version = Version });
        _ = SendDeveloperTokenAsync(force: false);
    }
    /// <summary>
    /// Resolves the MusicKit developer token (cached after the first fetch) and pushes it
    /// to the UI, so musickit.ts can configure itself without an .env file.
    /// </summary>
    private async Task SendDeveloperTokenAsync(bool force)
    {
        try
        {
            var result = await _tokens.GetAsync(force);
            HostLog.Write(
                result.Token is null
                    ? $"Developer token failed: {result.Error}"
                    : $"Developer token ready (expires {result.ExpiresAt:O})");
            Send("developerToken", new
            {
                token = result.Token,
                expiresAt = result.ExpiresAt,
                error = result.Error,
            });
        }
        catch (Exception exception)
        {
            HostLog.Error("Developer token error.", exception);
            Send("developerToken", new
            {
                token = (string?)null,
                expiresAt = (DateTimeOffset?)null,
                error = exception.Message,
            });
        }
    }

    /// <summary>
    /// Removes Apple sign-in cookies too. Without this, WebView2 can reuse the old
    /// account session, which breaks a sign-in from a different country.
    /// </summary>
    private void ClearAppleCookies()
    {
        try
        {
            _core.CookieManager.DeleteAllCookies();
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Cookie clear failed: {exception.Message}");
        }
    }

    /// <summary>The tray or the media pop-up asks the UI to play, pause or change the song.</summary>
    public void SendCommand(string type, object? payload = null) => Send(type, payload);

    /// <summary>Tells the UI that the window went to the tray, for the one-time hint.</summary>
    public void NotifyHiddenToTray() => Send("window:hiddenToTray", null);

    private void Send(string type, object? payload)
    {
        // Downloads report progress on a worker thread; WebView2 wants the UI thread.
        var dispatcher = System.Windows.Application.Current?.Dispatcher;
        if (dispatcher is not null && !dispatcher.CheckAccess())
        {
            dispatcher.BeginInvoke(() => Send(type, payload));
            return;
        }

        try
        {
            _core.PostWebMessageAsJson(JsonSerializer.Serialize(new { type, payload }, JsonOptions));
        }
        catch (Exception exception) when (exception is ObjectDisposedException or InvalidOperationException)
        {
            // The window closed before the reply was sent.
        }
    }

    private static string Mode => ModeName;

#if DEBUG
    private const string ModeName = "debug";
#else
    private const string ModeName = "release";
#endif

    private static string Version =>
        typeof(IpcBridge).Assembly.GetName().Version?.ToString(3) ?? "1.0.0";

    private const string AppVersion = "1.1.0";

    private sealed record HostMessage(string? Type, JsonElement? Payload);
}
