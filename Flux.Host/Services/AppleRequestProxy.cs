using System.IO;
using System.Net;
using System.Net.Http;
using Microsoft.Web.WebView2.Core;

namespace Flux.Host.Services;

/// <summary>
/// Apple's web-player developer token is bound to an apple.com origin
/// (root_https_origin), so the Music REST API answers 401 for app.flux requests.
/// This interceptor sends the request itself with an apple.com Origin and Referer,
/// then hands the response back to the page with CORS headers the app origin accepts.
/// </summary>
internal static class AppleRequestProxy
{
    private const string AppleOrigin = "https://music.apple.com";
    // JSON endpoints only. Media (audio) requests pass through untouched.
    private static readonly string[] ProxiedHosts =
    {
        "api.music.apple.com",
        "amp-api.music.apple.com",
        "play.itunes.apple.com",
        "universal-activity-service.itunes.apple.com",
    };

    private static readonly HttpClient Client = new(new SocketsHttpHandler
    {
        // Keep the body byte-identical: the browser decompresses it.
        AutomaticDecompression = DecompressionMethods.None,
        UseCookies = false,
        AllowAutoRedirect = false,
        PooledConnectionLifetime = TimeSpan.FromMinutes(5),
    })
    {
        Timeout = TimeSpan.FromSeconds(30),
    };

    public static void Install(CoreWebView2 core)
    {
        core.AddWebResourceRequestedFilter("https://api.music.apple.com/*", CoreWebView2WebResourceContext.All);
        core.AddWebResourceRequestedFilter("https://*.itunes.apple.com/*", CoreWebView2WebResourceContext.All);
        core.WebResourceRequested += OnWebResourceRequested;
        HostLog.Write("Apple request interceptor installed.");
    }

    private static async void OnWebResourceRequested(object? sender, CoreWebView2WebResourceRequestedEventArgs args)
    {
        try
        {
            // Audio streams are range requests that must reach Apple untouched.
            if (args.ResourceContext == CoreWebView2WebResourceContext.Media) return;

            if (!Uri.TryCreate(args.Request.Uri, UriKind.Absolute, out var uri)) return;
            if (!uri.Host.EndsWith("apple.com", StringComparison.OrdinalIgnoreCase)) return;

            if (sender is not CoreWebView2 core) return;

            var pageOrigin = args.Request.Headers.Contains("Origin")
                ? args.Request.Headers.GetHeader("Origin")
                : null;
            var isPreflight = args.Request.Method.Equals("OPTIONS", StringComparison.OrdinalIgnoreCase);

            // Answer the CORS preflight here. Apple echoes the (rewritten) apple.com
            // origin, which the app origin would reject, so it must not reach Apple.
            if (isPreflight)
            {
                if (IsProxied(uri)) CompletePreflight(core, args, pageOrigin);
                return;
            }

            // Header rewrite for every Apple host (API calls, media manifests).
            args.Request.Headers.SetHeader("Origin", AppleOrigin);
            args.Request.Headers.SetHeader("Referer", $"{AppleOrigin}/");

            if (!IsProxied(uri)) return;

            var deferral = args.GetDeferral();
            try
            {
                await ProxyAsync(core, args, uri, pageOrigin);
            }
            finally
            {
                deferral.Complete();
            }
        }
        catch (Exception exception)
        {
            HostLog.Write($"Apple interceptor failed: {exception.Message}");
        }
    }

    private static void CompletePreflight(
        CoreWebView2 core,
        CoreWebView2WebResourceRequestedEventArgs args,
        string? pageOrigin)
    {
        var allowOrigin = NormalizeOrigin(pageOrigin);
        var requestHeaders = args.Request.Headers.Contains("Access-Control-Request-Headers")
            ? args.Request.Headers.GetHeader("Access-Control-Request-Headers")
            : "*";

        var lines = new List<string>
        {
            $"Access-Control-Allow-Origin: {allowOrigin}",
            "Access-Control-Allow-Methods: GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS",
            $"Access-Control-Allow-Headers: {requestHeaders}",
            "Access-Control-Max-Age: 600",
        };
        if (allowOrigin != "*") lines.Add("Access-Control-Allow-Credentials: true");

        args.Response = core.Environment.CreateWebResourceResponse(
            new MemoryStream(),
            204,
            "No Content",
            string.Join("\r\n", lines));
    }

    private static bool IsProxied(Uri uri)
    {
        foreach (var host in ProxiedHosts)
        {
            if (uri.Host.Equals(host, StringComparison.OrdinalIgnoreCase)) return true;
        }

        return false;
    }

    private static async Task ProxyAsync(
        CoreWebView2 core,
        CoreWebView2WebResourceRequestedEventArgs args,
        Uri uri,
        string? pageOrigin)
    {
        using var message = new HttpRequestMessage(new HttpMethod(args.Request.Method), uri);

        if (args.Request.Content is not null)
        {
            using var buffer = new MemoryStream();
            await args.Request.Content.CopyToAsync(buffer);
            message.Content = new ByteArrayContent(buffer.ToArray());
        }

        foreach (var header in EnumerateRequestHeaders(args.Request))
        {
            if (IsSkippedRequestHeader(header.Key)) continue;

            if (!message.Headers.TryAddWithoutValidation(header.Key, header.Value))
            {
                message.Content?.Headers.TryAddWithoutValidation(header.Key, header.Value);
            }
        }

        message.Headers.TryAddWithoutValidation("Origin", AppleOrigin);
        message.Headers.TryAddWithoutValidation("Referer", $"{AppleOrigin}/");

        using var response = await Client.SendAsync(
            message,
            HttpCompletionOption.ResponseHeadersRead);
        var body = await response.Content.ReadAsByteArrayAsync();

        var allowOrigin = NormalizeOrigin(pageOrigin);
        var headers = BuildResponseHeaders(response, allowOrigin);

        args.Response = core.Environment.CreateWebResourceResponse(
            new MemoryStream(body),
            (int)response.StatusCode,
            response.ReasonPhrase ?? string.Empty,
            headers);

        HostLog.Write($"Proxied {args.Request.Method} {uri.PathAndQuery} -> {(int)response.StatusCode}");
    }

    private static IEnumerable<KeyValuePair<string, string>> EnumerateRequestHeaders(
        CoreWebView2WebResourceRequest request)
    {
        var iterator = request.Headers.GetIterator();
        while (iterator.HasCurrentHeader)
        {
            yield return iterator.Current;
            if (!iterator.MoveNext()) yield break;
        }
    }

    private static bool IsSkippedRequestHeader(string name) =>
        name.Equals("Origin", StringComparison.OrdinalIgnoreCase) ||
        name.Equals("Referer", StringComparison.OrdinalIgnoreCase) ||
        name.Equals("Host", StringComparison.OrdinalIgnoreCase) ||
        name.Equals("Content-Length", StringComparison.OrdinalIgnoreCase) ||
        name.Equals("Connection", StringComparison.OrdinalIgnoreCase) ||
        name.Equals("Transfer-Encoding", StringComparison.OrdinalIgnoreCase);

    private static string NormalizeOrigin(string? pageOrigin)
    {
        if (string.IsNullOrWhiteSpace(pageOrigin)) return "*";
        if (!Uri.TryCreate(pageOrigin, UriKind.Absolute, out var parsed)) return "*";
        if (parsed.Scheme is not ("http" or "https")) return "*";
        return parsed.GetLeftPart(UriPartial.Authority);
    }

    private static string BuildResponseHeaders(HttpResponseMessage response, string allowOrigin)
    {
        var lines = new List<string>();

        foreach (var header in response.Headers)
        {
            if (IsSkippedResponseHeader(header.Key)) continue;
            lines.Add($"{header.Key}: {string.Join(", ", header.Value)}");
        }

        foreach (var header in response.Content.Headers)
        {
            if (IsSkippedResponseHeader(header.Key)) continue;
            lines.Add($"{header.Key}: {string.Join(", ", header.Value)}");
        }

        lines.Add($"Access-Control-Allow-Origin: {allowOrigin}");
        lines.Add("Access-Control-Allow-Credentials: true");
        if (allowOrigin != "*") lines.Add("Vary: Origin");

        return string.Join("\r\n", lines);
    }

    private static bool IsSkippedResponseHeader(string name) =>
        name.Equals("Transfer-Encoding", StringComparison.OrdinalIgnoreCase) ||
        name.Equals("Content-Length", StringComparison.OrdinalIgnoreCase) ||
        name.Equals("Connection", StringComparison.OrdinalIgnoreCase) ||
        name.Equals("Access-Control-Allow-Origin", StringComparison.OrdinalIgnoreCase) ||
        name.Equals("Access-Control-Allow-Credentials", StringComparison.OrdinalIgnoreCase) ||
        name.Equals("Access-Control-Allow-Headers", StringComparison.OrdinalIgnoreCase) ||
        name.Equals("Access-Control-Allow-Methods", StringComparison.OrdinalIgnoreCase) ||
        name.Equals("Access-Control-Max-Age", StringComparison.OrdinalIgnoreCase);
}
