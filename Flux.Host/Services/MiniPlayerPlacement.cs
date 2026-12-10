using System.IO;
using System.Text.Json;

namespace Flux.Host.Services;

/// <summary>
/// Where the mini player was and how big it was, saved next to window.json in
/// %LocalAppData%\Flux. A missing or broken file only falls back to the default
/// spot, so the mini player always opens.
/// </summary>
public static class MiniPlayerPlacement
{
    private static readonly object Gate = new();

    private static readonly string FilePath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "Flux",
        "mini.json");

    public sealed record Snapshot(double Left, double Top, double Width, double Height, bool OnTop);

    /// <summary>The saved spot, or null when nothing usable is saved yet.</summary>
    public static Snapshot? Load()
    {
        try
        {
            if (!File.Exists(FilePath)) return null;
            var saved = JsonSerializer.Deserialize<Snapshot>(File.ReadAllText(FilePath));
            if (saved is null) return null;
            if (saved.Width <= 0 || saved.Height <= 0) return null;
            return saved;
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Mini player position could not be read: {exception.Message}");
            return null;
        }
    }

    public static void Save(Snapshot snapshot)
    {
        lock (Gate)
        {
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(FilePath) ?? ".");
                File.WriteAllText(FilePath, JsonSerializer.Serialize(snapshot));
            }
            catch (Exception exception)
            {
                // The window keeps the new spot; only the next start loses it.
                HostLog.Warning($"Mini player position could not be saved: {exception.Message}");
            }
        }
    }
}
