using System.Diagnostics;
using System.IO;
using System.Net.Http;
using System.Text.Json;

namespace Flux.Host.Services;

/// <summary>A release that is newer than the running app, with its installer.</summary>
public sealed record UpdateCandidate(
    string Version,
    string Tag,
    string Name,
    string InstallerUrl,
    long Size);

/// <summary>
/// Reads the latest GitHub release and downloads its installer. Nothing here
/// runs on its own: the UI asks for a check, a download or an install. Every
/// failure is logged and returned as a quiet result, never thrown at the app.
/// </summary>
public sealed class UpdateService
{
    private const string DefaultFeed =
        "https://api.github.com/repos/rickyyyyy1012/Flux/releases/latest";

    /// <summary>Set FLUX_UPDATE_FEED to point the check at a test feed.</summary>
    public const string FeedEnvironmentVariable = "FLUX_UPDATE_FEED";

    private static readonly HttpClient Client = CreateClient();

    private readonly SemaphoreSlim _checkGate = new(1, 1);
    private readonly SemaphoreSlim _downloadGate = new(1, 1);

    private UpdateCandidate? _lastCandidate;
    private string? _downloadedPath;

    public UpdateService()
    {
        var configured = Environment.GetEnvironmentVariable(FeedEnvironmentVariable);
        FeedUrl = string.IsNullOrWhiteSpace(configured) ? DefaultFeed : configured.Trim();
        Directory.CreateDirectory(UpdatesFolder);
    }

    public string FeedUrl { get; }

    /// <summary>The release the last successful check found, for the download.</summary>
    public UpdateCandidate? LastCandidate => _lastCandidate;

    public static string UpdatesFolder => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "Flux",
        "updates");

    public static string RunningVersion =>
        typeof(UpdateService).Assembly.GetName().Version?.ToString(3) ?? "1.1.0";

    /// <summary>
    /// Reads the feed and answers with a newer release. A null candidate with a
    /// null error means the app is already current.
    /// </summary>
    public async Task<(UpdateCandidate? Candidate, string? Error)> CheckAsync()
    {
        await _checkGate.WaitAsync();
        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Get, FeedUrl);
            request.Headers.UserAgent.ParseAdd($"Flux-Updater/{RunningVersion}");
            request.Headers.Accept.ParseAdd("application/vnd.github+json");

            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(20));
            using var response = await Client.SendAsync(
                request,
                HttpCompletionOption.ResponseHeadersRead,
                timeout.Token);

            if (!response.IsSuccessStatusCode)
            {
                HostLog.Warning($"Update check failed: feed answered {(int)response.StatusCode}.");
                return (null, "The update feed answered with an error.");
            }

            var json = await response.Content.ReadAsStringAsync(timeout.Token);
            using var document = JsonDocument.Parse(json);
            var root = document.RootElement;

            var tag = root.TryGetProperty("tag_name", out var tagElement)
                && tagElement.ValueKind == JsonValueKind.String
                ? tagElement.GetString()
                : null;
            var name = root.TryGetProperty("name", out var nameElement)
                && nameElement.ValueKind == JsonValueKind.String
                ? nameElement.GetString()
                : null;

            var remote = ParseVersion(tag);
            if (remote is null)
            {
                HostLog.Warning($"Update check skipped: tag '{tag}' is not a version.");
                return (null, null);
            }

            var current = ParseVersion(RunningVersion) ?? new Version(1, 1, 0, 0);
            if (remote <= current)
            {
                HostLog.Info($"Update check: Flux {RunningVersion} is current (feed tag {tag}).");
                return (null, null);
            }

            var asset = FindInstaller(root, out var assetError);
            if (asset is null)
            {
                HostLog.Warning($"Update {tag} has no installer: {assetError}");
                return (null, "This release has no installer.");
            }

            var candidate = new UpdateCandidate(
                remote.ToString(3),
                tag ?? remote.ToString(3),
                string.IsNullOrWhiteSpace(name) ? $"Flux {remote.ToString(3)}" : name!,
                asset.Value.Url,
                asset.Value.Size);

            _lastCandidate = candidate;
            HostLog.Info($"Update available: {candidate.Version} ({candidate.InstallerUrl}).");
            return (candidate, null);
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Update check failed: {exception.Message}");
            return (null, "The update feed could not be read.");
        }
        finally
        {
            _checkGate.Release();
        }
    }

    /// <summary>
    /// Streams the installer to %LocalAppData%\Flux\updates. The progress action
    /// runs on a worker thread; the caller marshals it to the UI thread.
    /// </summary>
    public async Task<(string? Path, string? Error)> DownloadAsync(
        UpdateCandidate candidate,
        Action<long, long> progress)
    {
        await _downloadGate.WaitAsync();
        try
        {
            Directory.CreateDirectory(UpdatesFolder);

            var fileName = SafeFileName(candidate.InstallerUrl, candidate.Version);
            var target = Path.Combine(UpdatesFolder, fileName);
            var partial = target + ".part";

            using var request = new HttpRequestMessage(HttpMethod.Get, candidate.InstallerUrl);
            request.Headers.UserAgent.ParseAdd($"Flux-Updater/{RunningVersion}");

            using var timeout = new CancellationTokenSource(TimeSpan.FromMinutes(10));
            using var response = await Client.SendAsync(
                request,
                HttpCompletionOption.ResponseHeadersRead,
                timeout.Token);
            response.EnsureSuccessStatusCode();

            var total = response.Content.Headers.ContentLength ?? candidate.Size;
            HostLog.Info($"Update download started: {candidate.Version} ({total} bytes).");

            await using (var source = await response.Content.ReadAsStreamAsync(timeout.Token))
            await using (var sink = new FileStream(
                partial,
                FileMode.Create,
                FileAccess.Write,
                FileShare.None,
                81920,
                useAsync: true))
            {
                var buffer = new byte[81920];
                long received = 0;
                long reported = 0;

                while (true)
                {
                    var read = await source.ReadAsync(buffer, timeout.Token);
                    if (read <= 0) break;

                    await sink.WriteAsync(buffer.AsMemory(0, read), timeout.Token);
                    received += read;

                    // A few updates a second is enough for a calm progress bar.
                    if (received - reported >= 262_144 || received == total)
                    {
                        reported = received;
                        progress(received, total);
                    }
                }
            }

            File.Move(partial, target, overwrite: true);
            _downloadedPath = target;
            HostLog.Info($"Update downloaded: {target} ({new FileInfo(target).Length} bytes).");
            return (target, null);
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Update download failed: {exception.Message}");
            return (null, "The download failed.");
        }
        finally
        {
            _downloadGate.Release();
        }
    }

    /// <summary>Starts the downloaded installer. The caller quits Flux afterwards.</summary>
    public (bool Started, string? Error) Install()
    {
        try
        {
            var path = _downloadedPath;
            if (string.IsNullOrWhiteSpace(path) || !File.Exists(path))
            {
                return (false, "The installer file is missing.");
            }

            if (!string.Equals(Path.GetExtension(path), ".exe", StringComparison.OrdinalIgnoreCase))
            {
                return (false, "The downloaded file is not an installer.");
            }

            Process.Start(new ProcessStartInfo
            {
                FileName = path,
                WorkingDirectory = UpdatesFolder,
                UseShellExecute = true,
            });

            HostLog.Info("Update installer started.");
            return (true, null);
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Update installer could not start: {exception.Message}");
            return (false, "The installer could not start.");
        }
    }

    private static (string Url, long Size)? FindInstaller(JsonElement root, out string error)
    {
        error = "no assets";
        if (!root.TryGetProperty("assets", out var assets) || assets.ValueKind != JsonValueKind.Array)
        {
            return null;
        }

        (string Url, long Size)? fallback = null;
        foreach (var asset in assets.EnumerateArray())
        {
            if (!asset.TryGetProperty("browser_download_url", out var urlElement)
                || urlElement.ValueKind != JsonValueKind.String)
            {
                continue;
            }

            var url = urlElement.GetString();
            if (string.IsNullOrWhiteSpace(url)) continue;
            if (!Uri.TryCreate(url, UriKind.Absolute, out var uri)) continue;
            if (uri.Scheme is not ("https" or "http")) continue;

            var name = asset.TryGetProperty("name", out var nameElement)
                && nameElement.ValueKind == JsonValueKind.String
                ? nameElement.GetString() ?? string.Empty
                : string.Empty;
            var size = asset.TryGetProperty("size", out var sizeElement)
                && sizeElement.TryGetInt64(out var bytes)
                ? bytes
                : 0;

            if (!name.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)) continue;

            if (name.Contains("Setup", StringComparison.OrdinalIgnoreCase)) return (url, size);
            fallback ??= (url, size);
        }

        error = "no .exe asset";
        return fallback;
    }

    private static string SafeFileName(string url, string version)
    {
        var name = Uri.TryCreate(url, UriKind.Absolute, out var uri)
            ? Path.GetFileName(uri.LocalPath)
            : string.Empty;

        if (string.IsNullOrWhiteSpace(name) || !name.EndsWith(".exe", StringComparison.OrdinalIgnoreCase))
        {
            name = $"FluxSetup-{version}.exe";
        }

        foreach (var bad in Path.GetInvalidFileNameChars())
        {
            name = name.Replace(bad, '_');
        }

        return name;
    }

    /// <summary>"v1.2.3" and "1.2.3-beta" both compare as 1.2.3.</summary>
    private static Version? ParseVersion(string? tag)
    {
        if (string.IsNullOrWhiteSpace(tag)) return null;

        var text = tag.Trim();
        if (text.StartsWith('v') || text.StartsWith('V')) text = text[1..];

        var cut = text.IndexOfAny(['-', '+']);
        if (cut >= 0) text = text[..cut];

        var parts = text.Split('.');
        if (parts.Length is < 2 or > 4) return null;

        var numbers = new int[4];
        for (var index = 0; index < parts.Length; index += 1)
        {
            if (!int.TryParse(parts[index], out var number) || number < 0) return null;
            numbers[index] = number;
        }

        return new Version(numbers[0], numbers[1], numbers[2], numbers[3]);
    }

    private static HttpClient CreateClient()
    {
        var client = new HttpClient { Timeout = Timeout.InfiniteTimeSpan };
        return client;
    }
}
