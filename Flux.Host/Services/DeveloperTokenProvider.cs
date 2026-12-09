using System.Net;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Flux.Host.Services;

public sealed record DeveloperTokenResult(string? Token, DateTimeOffset? ExpiresAt, string? Error);

/// <summary>
/// Fetches the MusicKit developer token that the Apple Music web player embeds in its
/// JavaScript bundle. The token is cached in memory until shortly before it expires.
/// </summary>
public sealed class DeveloperTokenProvider
{
    private const string MusicUrl = "https://music.apple.com/";
    private const string BrowserUserAgent =
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
        "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

    private static readonly TimeSpan CacheMargin = TimeSpan.FromMinutes(5);

    // Matches <script src="..."> and <link rel="modulepreload" href="..."> bundle URLs.
    private static readonly Regex ScriptPattern = new(
        @"(?:src|href)\s*=\s*[""'](?<src>[^""']+\.js(?:\?[^""']*)?)[""']",
        RegexOptions.Compiled | RegexOptions.IgnoreCase);

    // Header and payload of an Apple Music JWT both start with "eyJ".
    private static readonly Regex TokenPattern = new(
        @"eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}",
        RegexOptions.Compiled);

    private readonly HttpClient _http;
    private readonly SemaphoreSlim _gate = new(1, 1);

    private string? _token;
    private DateTimeOffset? _expiresAt;

    public DeveloperTokenProvider()
    {
        var handler = new HttpClientHandler
        {
            AutomaticDecompression = DecompressionMethods.All,
        };

        _http = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(25) };
        _http.DefaultRequestHeaders.TryAddWithoutValidation("User-Agent", BrowserUserAgent);
        _http.DefaultRequestHeaders.TryAddWithoutValidation(
            "Accept",
            "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
        _http.DefaultRequestHeaders.TryAddWithoutValidation("Accept-Language", "en-US,en;q=0.9");
    }

    public async Task<DeveloperTokenResult> GetAsync(bool force = false, CancellationToken cancellationToken = default)
    {
        await _gate.WaitAsync(cancellationToken);
        try
        {
            if (!force && IsFresh())
            {
                return new DeveloperTokenResult(_token, _expiresAt, null);
            }

            using var homeResponse = await _http.GetAsync(MusicUrl, cancellationToken);
            if (!homeResponse.IsSuccessStatusCode)
            {
                return Fail($"music.apple.com returned {(int)homeResponse.StatusCode}.");
            }

            var html = await homeResponse.Content.ReadAsStringAsync(cancellationToken);

            var inline = TokenPattern.Match(html);
            if (inline.Success)
            {
                return Store(inline.Value);
            }

            foreach (var bundle in ResolveBundleUrls(html))
            {
                cancellationToken.ThrowIfCancellationRequested();
                try
                {
                    var script = await _http.GetStringAsync(bundle, cancellationToken);
                    var match = TokenPattern.Match(script);
                    if (match.Success)
                    {
                        return Store(match.Value);
                    }
                }
                catch (HttpRequestException)
                {
                    // Try the next bundle.
                }
            }

            return Fail("No developer token was found in the music.apple.com assets.");
        }
        catch (HttpRequestException exception)
        {
            return Fail($"Could not reach music.apple.com: {exception.Message}");
        }
        catch (TaskCanceledException)
        {
            return Fail("The developer token request timed out.");
        }
        finally
        {
            _gate.Release();
        }
    }

    private IEnumerable<string> ResolveBundleUrls(string html)
    {
        var baseUri = new Uri(MusicUrl);
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var found = new List<string>();

        foreach (Match match in ScriptPattern.Matches(html))
        {
            var src = match.Groups["src"].Value;
            if (!Uri.TryCreate(baseUri, src, out var absolute)) continue;
            if (!seen.Add(absolute.ToString())) continue;
            found.Add(absolute.ToString());
        }

        // The player bundle is served from /assets/index*.js; try those first.
        return found
            .OrderByDescending(url => url.Contains("/assets/index", StringComparison.OrdinalIgnoreCase))
            .ThenByDescending(url => url.Contains("assets", StringComparison.OrdinalIgnoreCase));
    }

    private DeveloperTokenResult Store(string token)
    {
        _token = token;
        _expiresAt = ReadExpiry(token);
        return new DeveloperTokenResult(_token, _expiresAt, null);
    }

    private bool IsFresh()
    {
        if (string.IsNullOrEmpty(_token)) return false;
        if (_expiresAt is null) return true;
        return _expiresAt.Value - CacheMargin > DateTimeOffset.UtcNow;
    }

    private static DateTimeOffset? ReadExpiry(string token)
    {
        try
        {
            var payload = token.Split('.')[1];
            var json = Encoding.UTF8.GetString(Convert.FromBase64String(PadBase64(payload)));
            using var document = JsonDocument.Parse(json);
            if (!document.RootElement.TryGetProperty("exp", out var exp)) return null;
            if (!exp.TryGetInt64(out var seconds)) return null;
            return DateTimeOffset.FromUnixTimeSeconds(seconds);
        }
        catch (Exception)
        {
            return null;
        }
    }

    private static string PadBase64(string value)
    {
        var normalized = value.Replace('-', '+').Replace('_', '/');
        return normalized.PadRight(normalized.Length + ((4 - normalized.Length % 4) % 4), '=');
    }

    private static DeveloperTokenResult Fail(string message) => new(null, null, message);
}
