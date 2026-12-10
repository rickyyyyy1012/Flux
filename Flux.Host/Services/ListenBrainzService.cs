using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Flux.Host.Interop;

namespace Flux.Host.Services;

/// <summary>
/// Sends the two ListenBrainz requests the UI needs, with the user token in an
/// Authorization header. The token and the listen payload never reach the log:
/// only the path and the HTTP status are written.
/// </summary>
public sealed class ListenBrainzService
{
    private const int MaxBodyLength = 20_000;

    private static readonly HashSet<string> AllowedPaths = new(StringComparer.Ordinal)
    {
        "/1/validate-token",
        "/1/submit-listens",
    };

    private static readonly HttpClient Client = new() { Timeout = TimeSpan.FromSeconds(20) };

    private readonly IpcBridge _bridge;

    public ListenBrainzService(IpcBridge bridge) => _bridge = bridge;

    public async Task RequestAsync(string id, JsonElement? payload)
    {
        var path = ReadString(payload, "path", 60);
        var server = ReadString(payload, "server", 300);
        var token = ReadString(payload, "token", 500);
        var body = ReadString(payload, "body", 100_000);

        if (!AllowedPaths.Contains(path) || token.Length == 0
            || !Uri.TryCreate(server, UriKind.Absolute, out var baseUri)
            || (baseUri.Scheme != Uri.UriSchemeHttps && baseUri.Scheme != Uri.UriSchemeHttp))
        {
            _bridge.SendCommand("listenbrainz:result", new { id, ok = false, status = 0, body = "" });
            return;
        }

        var url = baseUri.ToString().TrimEnd('/') + path;

        try
        {
            using var request = new HttpRequestMessage(
                path == "/1/validate-token" ? HttpMethod.Get : HttpMethod.Post,
                url);
            // ListenBrainz expects the "Token" scheme, not "Bearer".
            request.Headers.Authorization = new AuthenticationHeaderValue("Token", token);
            request.Headers.Accept.ParseAdd("application/json");

            if (path == "/1/submit-listens")
            {
                request.Content = new StringContent(body, Encoding.UTF8, "application/json");
            }

            using var response = await Client.SendAsync(request);
            var text = await response.Content.ReadAsStringAsync();
            if (text.Length > MaxBodyLength) text = text[..MaxBodyLength];

            HostLog.Info($"ListenBrainz call {path}: HTTP {(int)response.StatusCode}.");
            _bridge.SendCommand("listenbrainz:result", new
            {
                id,
                ok = response.IsSuccessStatusCode,
                status = (int)response.StatusCode,
                body = text,
            });
        }
        catch (Exception exception)
        {
            HostLog.Warning($"ListenBrainz call {path} failed: {exception.Message}");
            _bridge.SendCommand("listenbrainz:result", new { id, ok = false, status = 0, body = "" });
        }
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
}
