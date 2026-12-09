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

            case "app:info":
                Send("app:info", new
                {
                    mode = Mode,
                    version = Version,
                    app = AppVersion,
                    dotnet = Environment.Version.ToString(),
                    webview2 = WebViewVersion(),
                    os = Environment.OSVersion.VersionString,
                });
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
        }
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
            HostLog.Write($"Discord payload rejected: {exception.Message}");
        }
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
            HostLog.Write($"Session saved (token length {token.Length}, storefront {storefront ?? "none"})");
            Send("session:saved", new { ok = true, savedAt = snapshot.SavedAt });
        }
        catch (IOException exception)
        {
            HostLog.Write($"Session write failed: {exception.Message}");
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
            HostLog.Write($"Developer token error: {exception.Message}");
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
            HostLog.Write($"Cookie clear failed: {exception.Message}");
        }
    }

    private void Send(string type, object? payload)
    {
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

    private const string AppVersion = "1.0.0";

    private sealed record HostMessage(string? Type, JsonElement? Payload);
}
