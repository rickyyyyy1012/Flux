using System.IO;
using System.Text.Json;

namespace Flux.Host.Services;

/// <summary>
/// Window behaviour that the native host needs before the UI loads, such as
/// whether the X button hides the window. It lives in
/// %LocalAppData%\Flux\window.json. A read or write failure falls back to the
/// defaults and never stops the app.
/// </summary>
public static class WindowPreferences
{
    private static readonly object Gate = new();

    private static readonly string FilePath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "Flux",
        "window.json");

    private static bool _loaded;

    // The window reads these values before the UI starts, so they load with the type.
    static WindowPreferences()
    {
        EnsureLoaded();
    }

    /// <summary>Hide the window in the tray when the user closes it. On by default.</summary>
    public static bool CloseToTray { get; private set; } = true;

    /// <summary>Start in the tray when Windows starts the app. On by default.</summary>
    public static bool StartMinimized { get; private set; } = true;

    private static void EnsureLoaded()
    {
        if (_loaded) return;
        _loaded = true;

        try
        {
            if (!File.Exists(FilePath)) return;
            var saved = JsonSerializer.Deserialize<SavedWindowPreferences>(File.ReadAllText(FilePath));
            if (saved is null) return;
            CloseToTray = saved.CloseToTray;
            StartMinimized = saved.StartMinimized;
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Window settings could not be read: {exception.Message}");
        }
    }

    public static void SetCloseToTray(bool enabled)
    {
        lock (Gate)
        {
            EnsureLoaded();
            CloseToTray = enabled;
            Save();
        }
    }

    public static void SetStartMinimized(bool enabled)
    {
        lock (Gate)
        {
            EnsureLoaded();
            StartMinimized = enabled;
            Save();
        }
    }

    private static void Save()
    {
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(FilePath) ?? ".");
            var json = JsonSerializer.Serialize(new SavedWindowPreferences(CloseToTray, StartMinimized));
            File.WriteAllText(FilePath, json);
        }
        catch (Exception exception)
        {
            // The running window keeps the new value; only the next start loses it.
            HostLog.Warning($"Window settings could not be saved: {exception.Message}");
        }
    }

    private sealed record SavedWindowPreferences(bool CloseToTray, bool StartMinimized);
}
