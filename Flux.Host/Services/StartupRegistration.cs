using System.Diagnostics;
using System.IO;
using Microsoft.Win32;

namespace Flux.Host.Services;

/// <summary>
/// The "start with Windows" switch. It uses the per-user Run key only, so it
/// needs no administrator rights and adds no task or service.
/// </summary>
public static class StartupRegistration
{
    private const string RunKeyPath = @"Software\Microsoft\Windows\CurrentVersion\Run";
    private const string ValueName = "Flux";

    public static bool IsEnabled
    {
        get
        {
            try
            {
                using var key = Registry.CurrentUser.OpenSubKey(RunKeyPath, false);
                return key?.GetValue(ValueName) is string value && value.Length > 0;
            }
            catch (Exception exception)
            {
                HostLog.Warning($"Startup setting could not be read: {exception.Message}");
                return false;
            }
        }
    }

    /// <summary>Writes or removes the Run value. Answers with the real state.</summary>
    public static bool SetEnabled(bool enabled)
    {
        try
        {
            using var key = Registry.CurrentUser.OpenSubKey(RunKeyPath, true)
                ?? Registry.CurrentUser.CreateSubKey(RunKeyPath, true);

            if (enabled)
            {
                var exe = ExecutablePath();
                if (string.IsNullOrEmpty(exe))
                {
                    HostLog.Warning("Startup setting was not written: the exe path is unknown.");
                    return false;
                }

                key.SetValue(ValueName, $"\"{exe}\" --startup");
                HostLog.Info("Start with Windows enabled.");
            }
            else
            {
                key.DeleteValue(ValueName, false);
                HostLog.Info("Start with Windows disabled.");
            }

            return IsEnabled == enabled;
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Startup setting could not be changed: {exception.Message}");
            return IsEnabled;
        }
    }

    private static string? ExecutablePath()
    {
        try
        {
            return Environment.ProcessPath
                ?? Process.GetCurrentProcess().MainModule?.FileName
                ?? (Path.Combine(AppContext.BaseDirectory, "Flux.exe"));
        }
        catch
        {
            return null;
        }
    }
}
