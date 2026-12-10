using System.Runtime.InteropServices;
using System.Threading;
using System.Windows;
using System.Windows.Threading;
using Flux.Host.Services;

namespace Flux.Host;

public partial class App : Application
{
    /// <summary>
    /// The identity Windows uses to tie the process, the Start-menu shortcut and
    /// the media card together. The installer writes the same id on its shortcuts.
    /// </summary>
    public const string AppUserModelId = "Flux.Music.Player";

    private const string MutexName = @"Local\Flux.Desktop.SingleInstance";
    private const string ShowSignalName = @"Local\Flux.Desktop.ShowWindow";

    private int _dispatcherFailures;
    private Mutex? _singleInstance;
    private EventWaitHandle? _showSignal;
    private TrayIcon? _tray;

    protected override void OnStartup(StartupEventArgs e)
    {
        // First, before any window exists, so the taskbar and the media card
        // never see an unnamed process.
        TrySetAppUserModelId();

        base.OnStartup(e);

        DispatcherUnhandledException += OnDispatcherUnhandled;
        AppDomain.CurrentDomain.UnhandledException += OnDomainUnhandled;
        TaskScheduler.UnobservedTaskException += OnUnobservedTask;

        // A second copy brings the first window forward and then stops.
        if (!ClaimSingleInstance()) return;

        var startedFromRunKey = e.Args.Any(
            argument => argument.Equals("--startup", StringComparison.OrdinalIgnoreCase));
        var startHidden = startedFromRunKey && WindowPreferences.StartMinimized;

        var window = new MainWindow { StartHidden = startHidden };
        MainWindow = window;

        if (startHidden)
        {
            // Invisible but alive, so the WebView and the tray player commands work.
            window.Opacity = 0;
            window.ShowInTaskbar = false;
        }

        TryCreateTray(window);
        window.Show();

        HostLog.Info(
            $"Flux started, version {Version}, {Environment.OSVersion.VersionString}, .NET {Environment.Version}" +
            (startedFromRunKey ? ", from the Windows startup key" : string.Empty) +
            (startHidden ? ", hidden in the tray" : string.Empty));
    }

    protected override void OnExit(ExitEventArgs e)
    {
        _tray?.Dispose();
        _showSignal?.Dispose();

        if (_singleInstance is not null)
        {
            try
            {
                _singleInstance.ReleaseMutex();
            }
            catch
            {
                // The process did not own the mutex; nothing to release.
            }
            _singleInstance.Dispose();
        }

        HostLog.Info($"Flux exited (code {e.ApplicationExitCode}).");
        base.OnExit(e);
    }

    private void TryCreateTray(MainWindow window)
    {
        try
        {
            _tray = new TrayIcon(window);
            _tray.ApplyAppearance(window.TrayLocale, window.TrayAccent);
            window.TrayAppearanceChanged += (_, appearance) =>
                _tray?.ApplyAppearance(appearance.Locale, appearance.Accent);
        }
        catch (Exception exception)
        {
            // The window still works without a tray icon.
            HostLog.Warning($"Tray icon could not be created: {exception.Message}");
        }
    }

    /// <summary>
    /// The first copy owns the mutex and listens for the show signal. A second
    /// copy sets the signal, then shuts itself down.
    /// </summary>
    private bool ClaimSingleInstance()
    {
        try
        {
            _showSignal = new EventWaitHandle(false, EventResetMode.AutoReset, ShowSignalName);
            _singleInstance = new Mutex(true, MutexName, out var isFirst);

            if (!isFirst)
            {
                HostLog.Info("Flux is already running; asking the open window to come forward.");
                try
                {
                    _showSignal.Set();
                }
                catch (Exception exception)
                {
                    HostLog.Warning($"Could not signal the running window: {exception.Message}");
                }

                Shutdown();
                return false;
            }

            var thread = new Thread(WaitForShowSignal)
            {
                IsBackground = true,
                Name = "Flux show signal",
            };
            thread.Start();
            return true;
        }
        catch (Exception exception)
        {
            // A broken signal must never stop the app from opening.
            HostLog.Warning($"Single instance check failed: {exception.Message}");
            return true;
        }
    }

    private void WaitForShowSignal()
    {
        var signal = _showSignal;
        if (signal is null) return;

        while (true)
        {
            try
            {
                signal.WaitOne();
                Dispatcher.Invoke(() => (MainWindow as MainWindow)?.ShowFromTray());
            }
            catch
            {
                // The app is closing.
                return;
            }
        }
    }

    private static void TrySetAppUserModelId()
    {
        try
        {
            SetCurrentProcessExplicitAppUserModelID(AppUserModelId);
            HostLog.Info($"AppUserModelID set to {AppUserModelId}.");
        }
        catch (Exception exception)
        {
            // The app still runs; Windows just keeps its generic label.
            HostLog.Warning($"AppUserModelID could not be set: {exception.Message}");
        }
    }

    private static string Version =>
        typeof(App).Assembly.GetName().Version?.ToString(3) ?? "1.1.0";

    [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)]
    private static extern void SetCurrentProcessExplicitAppUserModelID(string appId);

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
