using System.IO;
using System.Text;

namespace Flux.Host.Services;

/// <summary>
/// File log for the native host and the UI, in %LocalAppData%\Flux\logs.
///
/// One file per day, named flux-yyyy-MM-dd.log, appended. The newest 10 files
/// stay and older ones are deleted. Logging never throws, so a full disk or a
/// locked file cannot stop the app. Never pass tokens, cookies, Apple Music
/// session data or the user's library contents to this class.
/// </summary>
public static class HostLog
{
    private const int FilesToKeep = 10;

    private static readonly object Gate = new();

    private static readonly string LogFolder = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "Flux",
        "logs");

    // The last day whose folder was pruned in this process.
    private static string? _prunedDay;

    public static string DirectoryPath => LogFolder;

    public static string CurrentFilePath => Path.Combine(LogFolder, $"flux-{DateTimeOffset.Now:yyyy-MM-dd}.log");

    public static void Debug(string message) => Write("debug", message, null);

    public static void Info(string message) => Write("info", message, null);

    public static void Warning(string message) => Write("warning", message, null);

    public static void Error(string message, Exception? exception = null) =>
        Write("error", message, exception?.ToString());

    /// <summary>An error whose details are already text, such as a UI stack trace.</summary>
    public static void ErrorWithDetails(string message, string? details) =>
        Write("error", message, details);

    /// <summary>Kept for the existing call sites; a plain write is an info entry.</summary>
    public static void Write(string message) => Write("info", message, null);

    private static void Write(string level, string message, string? details)
    {
        try
        {
            var day = DateTimeOffset.Now.ToString("yyyy-MM-dd");
            var path = Path.Combine(LogFolder, $"flux-{day}.log");

            lock (Gate)
            {
                Directory.CreateDirectory(LogFolder);

                var entry = new StringBuilder()
                    .Append(DateTimeOffset.Now.ToString("yyyy-MM-dd HH:mm:ss.fff"))
                    .Append(" [")
                    .Append(level)
                    .Append("] ")
                    .Append(message);

                if (!string.IsNullOrWhiteSpace(details))
                {
                    entry.Append(Environment.NewLine).Append(details.TrimEnd());
                }

                entry.Append(Environment.NewLine);
                File.AppendAllText(path, entry.ToString());

                // Prune once per day and process, not on every line.
                if (_prunedDay != day)
                {
                    _prunedDay = day;
                    Prune();
                }
            }
        }
        catch
        {
            // Logging must never break the app.
        }
    }

    /// <summary>Deletes the oldest daily files so only the newest ones remain.</summary>
    private static void Prune()
    {
        try
        {
            var files = Directory.GetFiles(LogFolder, "flux-*.log");
            Array.Sort(files, StringComparer.OrdinalIgnoreCase);

            var extra = files.Length - FilesToKeep;
            for (var index = 0; index < extra; index += 1)
            {
                File.Delete(files[index]);
            }
        }
        catch
        {
            // A file that cannot be deleted stays; the next start tries again.
        }
    }
}
