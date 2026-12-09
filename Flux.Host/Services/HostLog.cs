using System.IO;

namespace Flux.Host.Services;

/// <summary>
/// Minimal file log for the native host: %LocalAppData%\Flux\logs\host.log.
/// Never log tokens or session values.
/// </summary>
public static class HostLog
{
    private static readonly object Gate = new();

    private static readonly string LogDirectory = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "Flux",
        "logs");

    public static void Write(string message)
    {
        try
        {
            lock (Gate)
            {
                Directory.CreateDirectory(LogDirectory);
                var line = $"{DateTimeOffset.Now:yyyy-MM-dd HH:mm:ss.fff} {message}{Environment.NewLine}";
                File.AppendAllText(Path.Combine(LogDirectory, "host.log"), line);
            }
        }
        catch (Exception)
        {
            // Logging must never break the app.
        }
    }
}
