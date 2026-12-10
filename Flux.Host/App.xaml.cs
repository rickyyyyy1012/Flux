using System.Windows;
using System.Windows.Threading;
using Flux.Host.Services;

namespace Flux.Host;

public partial class App : Application
{
    private int _dispatcherFailures;

    protected override void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);

        DispatcherUnhandledException += OnDispatcherUnhandled;
        AppDomain.CurrentDomain.UnhandledException += OnDomainUnhandled;
        TaskScheduler.UnobservedTaskException += OnUnobservedTask;

        HostLog.Info(
            $"Flux started, version {Version}, {Environment.OSVersion.VersionString}, .NET {Environment.Version}");
    }

    protected override void OnExit(ExitEventArgs e)
    {
        HostLog.Info($"Flux exited (code {e.ApplicationExitCode}).");
        base.OnExit(e);
    }

    private static string Version =>
        typeof(App).Assembly.GetName().Version?.ToString(3) ?? "1.0.0";

    /// <summary>
    /// A failure on the UI thread. Keep the window alive instead of closing with
    /// the Windows crash dialog; repeated failures still get their own entries.
    /// </summary>
    private void OnDispatcherUnhandled(object sender, DispatcherUnhandledExceptionEventArgs e)
    {
        _dispatcherFailures += 1;
        HostLog.Error($"Unhandled UI thread exception (number {_dispatcherFailures}).", e.Exception);
        e.Handled = true;
    }

    /// <summary>
    /// A failure outside the UI thread. The runtime is about to end the process,
    /// so log it and leave cleanly without the crash dialog.
    /// </summary>
    private static void OnDomainUnhandled(object? sender, UnhandledExceptionEventArgs e)
    {
        var exception = e.ExceptionObject as Exception;
        HostLog.Error(
            e.IsTerminating ? "Fatal unhandled exception." : "Unhandled exception.",
            exception);
        if (e.IsTerminating) Environment.Exit(1);
    }

    /// <summary>A failed background task is reported, not raised again.</summary>
    private static void OnUnobservedTask(object? sender, UnobservedTaskExceptionEventArgs e)
    {
        e.SetObserved();
        HostLog.Error("Unobserved background task exception.", e.Exception);
    }
}
