using System.IO;
using System.Security.Cryptography;
using System.Text.Json;

namespace Flux.Host.Services;

public sealed record SessionSnapshot(string? MusicUserToken, string? Storefront, DateTimeOffset? SavedAt);

/// <summary>
/// Persists the Apple Music user token in %LocalAppData%\Flux\session.json.
/// The payload is encrypted with DPAPI (current user) so the token is unreadable
/// by other accounts on the machine.
/// </summary>
public sealed class SessionStore
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        WriteIndented = false,
    };

    private readonly string _directory;
    private readonly string _filePath;

    public SessionStore()
    {
        _directory = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "Flux");
        _filePath = Path.Combine(_directory, "session.json");
    }

    public string FilePath => _filePath;

    public SessionSnapshot? Load()
    {
        try
        {
            if (!File.Exists(_filePath)) return null;
            var envelope = JsonSerializer.Deserialize<SessionEnvelope>(File.ReadAllText(_filePath), JsonOptions);
            if (string.IsNullOrWhiteSpace(envelope?.Data)) return null;

            var encrypted = Convert.FromBase64String(envelope.Data);
            var clear = ProtectedData.Unprotect(encrypted, null, DataProtectionScope.CurrentUser);
            return JsonSerializer.Deserialize<SessionSnapshot>(clear, JsonOptions);
        }
        catch (Exception)
        {
            // A corrupt or foreign-user file must never block launch.
            return null;
        }
    }

    public SessionSnapshot Save(string musicUserToken, string? storefront)
    {
        Directory.CreateDirectory(_directory);

        var snapshot = new SessionSnapshot(musicUserToken, storefront, DateTimeOffset.UtcNow);
        var clear = JsonSerializer.SerializeToUtf8Bytes(snapshot, JsonOptions);
        var encrypted = ProtectedData.Protect(clear, null, DataProtectionScope.CurrentUser);

        var envelope = new SessionEnvelope(1, Convert.ToBase64String(encrypted));
        var tempPath = _filePath + ".tmp";
        File.WriteAllText(tempPath, JsonSerializer.Serialize(envelope, JsonOptions));
        File.Move(tempPath, _filePath, overwrite: true);
        return snapshot;
    }

    public void Clear()
    {
        try
        {
            if (File.Exists(_filePath)) File.Delete(_filePath);
        }
        catch (IOException)
        {
            // Ignore: a locked file is retried on the next save.
        }
    }

    private sealed record SessionEnvelope(int Version, string Data);
}
