using System.ComponentModel;
using System.IO;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Media;
using Flux.Host.Interop;
using Flux.Host.Services;
using Microsoft.Web.WebView2.Core;

namespace Flux.Host;

public partial class MainWindow : Window
{
    private const string VirtualHostName = "app.flux";
    private const string DevServerUrl = "http://localhost:5173";
    private const int WmNcLButtonDown = 0x00A1;
    private const int WmGetMinMaxInfo = 0x0024;
    private const int MonitorDefaultToNearest = 0x00000002;
    private const int HtCaption = 0x0002;
    private const int WmHotKey = 0x0312;
    private const int MiniHotKeyId = 0x4D4D;
    private const uint ModControl = 0x0002;
    private const uint ModShift = 0x0004;
    private const uint ModNoRepeat = 0x4000;
    private const uint VkM = 0x4D;

    private readonly SessionStore _sessionStore = new();
    private readonly DeveloperTokenProvider _tokenProvider = new();
    private IpcBridge? _bridge;
    private SmtcService? _mediaSession;
    private CoreWebView2Environment? _environment;
    private MiniPlayerWindow? _mini;
    private string? _miniStateJson;
    private bool _miniPendingOpen;
    private bool _miniAlwaysOnTop = MiniPlayerPlacement.Load()?.OnTop ?? true;
    private bool _hotKeyRegistered;
    private bool _quitting;
    private string _trayLocale = "en";
    private string _trayAccent = "#fa2d48";
    private bool _hasTrack;
    private bool _isPlaying;
    private bool _hasQueue;

    /// <summary>The UI language and accent, passed on to the tray menu.</summary>
    public event EventHandler<TrayAppearance>? TrayAppearanceChanged;

    /// <summary>Set before Show() when the app starts in the tray.</summary>
    public bool StartHidden { get; set; }

    public MainWindow()
    {
        InitializeComponent();
        Loaded += OnLoadedAsync;
        Closing += OnClosing;
        Closed += OnClosed;

        try
        {
            var iconPath = Path.Combine(AppContext.BaseDirectory, "flux.ico");
            if (File.Exists(iconPath))
            {
                Icon = new System.Windows.Media.Imaging.BitmapImage(new Uri(iconPath));
            }
        }
        catch
        {
            // A missing icon must never stop the window from opening.
        }
    }

    /// <summary>
    /// A borderless WindowChrome maximise covers the whole monitor, so the player
    /// bar disappears under the taskbar. Answer WM_GETMINMAXINFO with the desktop
    /// work area instead, which stops the window above the taskbar.
    /// </summary>
    protected override void OnSourceInitialized(EventArgs e)
    {
        base.OnSourceInitialized(e);
        var handle = new WindowInteropHelper(this).Handle;
        HwndSource.FromHwnd(handle)?.AddHook(WindowProc);

        // A global hotkey, so Ctrl+Shift+M still toggles the mini player when
        // the main window is hidden in the tray or another app has focus.
        try
        {
            _hotKeyRegistered = RegisterHotKey(
                handle,
                MiniHotKeyId,
                ModControl | ModShift | ModNoRepeat,
                VkM);
            if (!_hotKeyRegistered)
            {
                HostLog.Warning("Ctrl+Shift+M is already in use; the mini player shortcut is off.");
            }
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Mini player shortcut could not be registered: {exception.Message}");
        }
    }

    private IntPtr WindowProc(IntPtr hwnd, int message, IntPtr wParam, IntPtr lParam, ref bool handled)
    {
        if (message == WmGetMinMaxInfo)
        {
            ApplyWorkArea(hwnd, lParam);
        }
        else if (message == WmHotKey && wParam.ToInt32() == MiniHotKeyId)
        {
            handled = true;
            ToggleMiniPlayer();
        }

        return IntPtr.Zero;
    }

    private static void ApplyWorkArea(IntPtr hwnd, IntPtr lParam)
    {
        var monitor = MonitorFromWindow(hwnd, MonitorDefaultToNearest);
        if (monitor == IntPtr.Zero) return;

        var info = new MonitorInfo { Size = Marshal.SizeOf<MonitorInfo>() };
        if (!GetMonitorInfo(monitor, ref info)) return;

        var work = info.WorkArea;
        var full = info.MonitorArea;
        var minMax = Marshal.PtrToStructure<MinMaxInfo>(lParam);

        // Position and size are relative to the monitor, not the desktop.
        minMax.MaxPosition.X = work.Left - full.Left;
        minMax.MaxPosition.Y = work.Top - full.Top;
        minMax.MaxSize.X = work.Right - work.Left;
        minMax.MaxSize.Y = work.Bottom - work.Top;
        minMax.MaxTrackSize.X = minMax.MaxSize.X;
        minMax.MaxTrackSize.Y = minMax.MaxSize.Y;

        Marshal.StructureToPtr(minMax, lParam, false);
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct NativePoint
    {
        public int X;
        public int Y;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct NativeRect
    {
        public int Left;
        public int Top;
        public int Right;
        public int Bottom;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MinMaxInfo
    {
        public NativePoint Reserved;
        public NativePoint MaxSize;
        public NativePoint MaxPosition;
        public NativePoint MinTrackSize;
        public NativePoint MaxTrackSize;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct MonitorInfo
    {
        public int Size;
        public NativeRect MonitorArea;
        public NativeRect WorkArea;
        public uint Flags;
    }

#if DEBUG
    private static bool IsDevelopment => true;
#else
    private static bool IsDevelopment => false;
#endif

    private async void OnLoadedAsync(object sender, RoutedEventArgs e)
    {
        try
        {
            HostLog.Write("Window loaded, starting WebView2.");
            await InitializeWebViewAsync();
        }
        catch (Exception exception)
        {
            HostLog.Error("WebView2 start failed.", exception);
            MessageBox.Show(
                this,
                $"Flux could not start the WebView2 runtime.\n\n{exception.Message}",
                "Flux",
                MessageBoxButton.OK,
                MessageBoxImage.Error);
            Close();
        }
    }

    /// <summary>
    /// Closing hides the window in the tray when the setting is on. Only Quit
    /// sets _quitting, so a real exit still closes the window and the app.
    /// </summary>
    private void OnClosing(object? sender, CancelEventArgs e)
    {
        if (_quitting || !WindowPreferences.CloseToTray) return;

        e.Cancel = true;
        HideToTray();
    }

    private void OnClosed(object? sender, EventArgs e)
    {
        // The app is going away, so the mini player must not bring the window back.
        _quitting = true;

        if (_hotKeyRegistered)
        {
            try
            {
                UnregisterHotKey(new WindowInteropHelper(this).Handle, MiniHotKeyId);
            }
            catch (Exception exception)
            {
                HostLog.Warning($"Mini player shortcut could not be removed: {exception.Message}");
            }
        }

        try
        {
            _mini?.Close();
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Mini player close failed: {exception.Message}");
        }

        try
        {
            WebView.Dispose();
        }
        catch (Exception exception)
        {
            HostLog.Warning($"WebView2 dispose failed: {exception.Message}");
        }
    }

    /// <summary>Hides the window but keeps the app, the WebView and playback alive.</summary>
    public void HideToTray()
    {
        if (!IsVisible) return;

        ShowInTaskbar = false;
        Hide();
        HostLog.Info("Window hidden in the tray.");
        _bridge?.NotifyHiddenToTray();
    }

    /// <summary>Tray Show, a double-click or a second launch brings the window back.</summary>
    public void ShowFromTray()
    {
        ShowInTaskbar = true;
        Opacity = 1;

        if (!IsVisible) Show();
        if (WindowState == WindowState.Minimized) WindowState = WindowState.Normal;

        Activate();
        var handle = new WindowInteropHelper(this).Handle;
        if (handle != IntPtr.Zero) SetForegroundWindow(handle);
    }

    /// <summary>Quit from the tray menu. Closes the window and ends the process.</summary>
    public void Quit()
    {
        _quitting = true;
        HostLog.Info("Quit requested from the tray.");

        try
        {
            _mini?.Close();
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Mini player close failed during quit: {exception.Message}");
        }

        try
        {
            Close();
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Window close failed during quit: {exception.Message}");
        }

        Application.Current.Shutdown();
    }

    /// <summary>Sends a tray player command through the existing bridge.</summary>
    public void SendPlayerCommand(string type)
    {
        HostLog.Info($"Tray command: {type}");
        _bridge?.SendCommand(type);
    }

    /// <summary>True while the thin player window is open.</summary>
    public bool IsMiniPlayerOpen => _mini is not null;

    /// <summary>The current language and accent, read by the tray menu.</summary>
    public string TrayLocale => _trayLocale;

    public string TrayAccent => _trayAccent;

    /// <summary>Player state for the tray labels and disabled rows.</summary>
    public bool HasTrack => _hasTrack;

    public bool IsPlaying => _isPlaying;

    public bool HasQueue => _hasQueue;

    /// <summary>The real scale of the window, so the tray menu grows with it.</summary>
    public double UiScale
    {
        get
        {
            try
            {
                return VisualTreeHelper.GetDpi(this).DpiScaleX;
            }
            catch
            {
                return 1.0;
            }
        }
    }

    /// <summary>Called by the bridge when the UI language or accent changes.</summary>
    public void SetTrayAppearance(string? locale, string? accent)
    {
        if (!string.IsNullOrWhiteSpace(locale)) _trayLocale = locale == "de" ? "de" : "en";
        if (!string.IsNullOrWhiteSpace(accent)) _trayAccent = accent;
        TrayAppearanceChanged?.Invoke(this, new TrayAppearance(_trayLocale, _trayAccent));
    }

    /// <summary>Tray row and Ctrl+Shift+M: show the mini player, or close it.</summary>
    public void ToggleMiniPlayer()
    {
        if (_mini is not null)
        {
            _mini.Close();
            return;
        }

        OpenMiniPlayer();
    }

    /// <summary>
    /// Opens the thin player a little above the other windows. The main window
    /// hides without the tray hint, so closing the mini player can bring it back.
    /// </summary>
    public void OpenMiniPlayer()
    {
        if (_mini is not null) return;

        if (_environment is null)
        {
            _miniPendingOpen = true;
            HostLog.Info("Mini player will open when the UI is ready.");
            return;
        }

        try
        {
            var mini = new MiniPlayerWindow(this, _environment, _miniAlwaysOnTop);
            _mini = mini;
            // The mini window opened later than the last player update, so hand
            // it the state kept from the main UI before it paints.
            mini.SetState(_miniStateJson);
            mini.Show();
            HostLog.Info("Mini player opened.");

            if (IsVisible)
            {
                ShowInTaskbar = false;
                Hide();
                HostLog.Info("Main window hidden for the mini player.");
            }
        }
        catch (Exception exception)
        {
            _mini = null;
            HostLog.Warning($"Mini player could not open: {exception.Message}");
        }
    }

    /// <summary>Closing the mini player always returns to the main window.</summary>
    public void OnMiniPlayerClosed()
    {
        _mini = null;
        HostLog.Info("Mini player closed.");
        if (_quitting) return;
        ShowFromTray();
    }

    /// <summary>A click on the mini title or art shows the main window again.</summary>
    public void OpenMainFromMiniPlayer()
    {
        ShowFromTray();
        _bridge?.SendCommand("player:showMain");
    }

    /// <summary>Latest player state from the main UI, kept for the mini player.</summary>
    public void PublishMiniState(JsonElement? payload)
    {
        try
        {
            if (payload is { ValueKind: JsonValueKind.Object } body)
            {
                _hasTrack = body.TryGetProperty("title", out var title)
                    && title.ValueKind == JsonValueKind.String
                    && !string.IsNullOrWhiteSpace(title.GetString());
                _isPlaying = body.TryGetProperty("isPlaying", out var playing)
                    && playing.ValueKind == JsonValueKind.True;
                _hasQueue = body.TryGetProperty("hasQueue", out var queue)
                    && queue.ValueKind == JsonValueKind.True;
                _miniStateJson = body.GetRawText();
            }
            else
            {
                _hasTrack = false;
                _isPlaying = false;
                _hasQueue = false;
                _miniStateJson = null;
            }
            _mini?.SetState(_miniStateJson);
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Mini player state failed: {exception.Message}");
        }
    }

    /// <summary>Settings › Window and startup: the mini player stays on top.</summary>
    public void SetMiniAlwaysOnTop(bool enabled)
    {
        _miniAlwaysOnTop = enabled;
        _mini?.SetOnTop(enabled);
        HostLog.Info($"Mini player stays on top: {enabled}.");
    }

    /// <summary>Play, pause, skip and seek from the mini player, as normal player commands.</summary>
    public void HandleMiniCommand(JsonElement? payload)
    {
        if (payload is not { ValueKind: JsonValueKind.Object } body) return;
        var action = body.TryGetProperty("action", out var actionElement)
            && actionElement.ValueKind == JsonValueKind.String
            ? actionElement.GetString()
            : null;

        switch (action)
        {
            case "toggle":
                _bridge?.SendCommand("player:toggle");
                break;
            case "next":
                _bridge?.SendCommand("player:next");
                break;
            case "previous":
                _bridge?.SendCommand("player:previous");
                break;
            case "seek":
                if (body.TryGetProperty("positionMs", out var position)
                    && position.TryGetDouble(out var milliseconds))
                {
                    _bridge?.SendCommand("player:seek", new
                    {
                        positionMs = (long)Math.Max(0, milliseconds),
                    });
                }
                break;
            default:
                return;
        }

        HostLog.Info($"Mini player command: {action}");
    }

    private async Task InitializeWebViewAsync()
    {
        // Keep the browser profile beside the session file, outside the install folder.
        var baseDirectory = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "Flux");
        var userDataFolder = Path.Combine(baseDirectory, "WebView2");
        Directory.CreateDirectory(userDataFolder);

        var options = new CoreWebView2EnvironmentOptions
        {
            // Keep audio playing across track changes and drive DRM playback unattended.
            AdditionalBrowserArguments = BrowserArguments(),
            Language = "en-US",
        };

        var environment = await CoreWebView2Environment.CreateAsync(null, userDataFolder, options);
        await WebView.EnsureCoreWebView2Async(environment);
        _environment = environment;

        if (_miniPendingOpen)
        {
            _miniPendingOpen = false;
            OpenMiniPlayer();
        }

        WebView.DefaultBackgroundColor = System.Drawing.Color.FromArgb(255, 9, 10, 15);
        WebView.ZoomFactor = 1.0;

        if (StartHidden)
        {
            StartHidden = false;
            ShowInTaskbar = false;
            Hide();
        }

        var core = WebView.CoreWebView2;
        core.Settings.IsStatusBarEnabled = false;
        core.Settings.IsZoomControlEnabled = false;
        core.Settings.IsSwipeNavigationEnabled = false;
        core.Settings.AreDevToolsEnabled = IsDevelopment;
        core.Settings.AreDefaultContextMenusEnabled = IsDevelopment;
        core.Settings.IsPasswordAutosaveEnabled = false;
        core.Settings.IsGeneralAutofillEnabled = false;
        core.Settings.AreHostObjectsAllowed = false;
        // Public APIs such as LRCLIB ask clients to name themselves.
        core.Settings.UserAgent =
            $"{core.Settings.UserAgent} Flux/{typeof(MainWindow).Assembly.GetName().Version?.ToString(3) ?? "1.1.0"}";

        core.PermissionRequested += OnPermissionRequested;
        core.NewWindowRequested += OnNewWindowRequested;
        core.NavigationCompleted += (_, args) =>
        {
            HostLog.Write($"Navigation completed: success={args.IsSuccess} url={core.Source} error={args.WebErrorStatus}");
            _bridge?.NotifyReady();
        };
        core.ProcessFailed += (_, args) =>
            HostLog.Warning($"WebView2 process failed: {args.ProcessFailedKind}");

        // Apple's scraped token is bound to an apple.com origin; answer the API from
        // this host so the page origin no longer matters.
        AppleRequestProxy.Install(core);

        _bridge = new IpcBridge(core, _sessionStore, _tokenProvider, this);
        Closed += (_, _) =>
        {
            _mediaSession?.Dispose();
            _bridge?.Dispose();
        };

        // The media controls are a bonus: a missing WinRT session must not stop the app.
        try
        {
            _mediaSession = new SmtcService(_bridge);
            _bridge.MediaSession = _mediaSession;
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Windows media controls are unavailable: {exception.Message}");
        }

        // Warm the developer token in the background; the bridge pushes it when ready.
        _ = _tokenProvider.GetAsync();

        if (IsDevelopment)
        {
            HostLog.Write($"Loading dev server {DevServerUrl}");
            core.Navigate(DevServerUrl);
            return;
        }

        var distFolder = Path.Combine(AppContext.BaseDirectory, "dist");
        if (!Directory.Exists(distFolder))
        {
            core.NavigateToString(
                "<html><body style='background:#090A0F;color:#f4f5f8;font:14px Segoe UI,sans-serif;display:grid;place-items:center;height:100vh;margin:0'>" +
                "<div><h1 style='font-weight:600'>Flux</h1><p>Run <code>npm run build</code> in flux-ui to create the web bundle.</p></div>" +
                "</body></html>");
            return;
        }

        core.SetVirtualHostNameToFolderMapping(
            VirtualHostName,
            distFolder,
            CoreWebView2HostResourceAccessKind.Allow);
        HostLog.Write($"Loading bundled UI from {distFolder}");
        core.Navigate($"https://{VirtualHostName}/index.html");
    }

    private static string BrowserArguments()
    {
        var arguments =
            "--autoplay-policy=no-user-gesture-required " +
            "--enable-features=msWebView2EnableMediaFoundationVideoCapture " +
            // The host owns the Windows media session. Without this the WebView
            // registers a second one and the media keys go to the wrong place.
            "--disable-features=MediaSessionService,HardwareMediaKeyHandling";

        // Opt-in DevTools protocol endpoint, used to inspect the real window during testing.
        var port = Environment.GetEnvironmentVariable("FLUX_DEVTOOLS_PORT");
        if (int.TryParse(port, out var parsed) && parsed > 0 && parsed < 65536)
        {
            arguments += $" --remote-debugging-port={parsed} --remote-allow-origins=*";
        }

        return arguments;
    }

    /// <summary>
    /// Grants PlayReady DRM (ProtectedMediaIdentifier) and autoplay requests so Apple
    /// Music can start full-length, encrypted playback without a permission prompt.
    /// </summary>
    private void OnPermissionRequested(object? sender, CoreWebView2PermissionRequestedEventArgs e)
    {
        var kind = e.PermissionKind.ToString();
        if (kind is "ProtectedMediaIdentifier" or "Autoplay" or "MediaKeySystem")
        {
            HostLog.Write($"Permission granted: {kind} for {e.Uri}");
            e.State = CoreWebView2PermissionState.Allow;
            e.Handled = true;
        }
        else
        {
            HostLog.Write($"Permission requested (not granted): {kind} for {e.Uri}");
        }
    }

    /// <summary>
    /// Apple ships its sign-in flow in a popup. Let WebView2 open it natively so the
    /// authorize() promise can resolve in the main page.
    /// </summary>
    private static void OnNewWindowRequested(object? sender, CoreWebView2NewWindowRequestedEventArgs e)
    {
        HostLog.Write($"New window requested: {e.Uri}");
        e.Handled = false;
    }

    public void BeginDrag()
    {
        var handle = new WindowInteropHelper(this).Handle;
        if (handle == IntPtr.Zero) return;
        ReleaseCapture();
        SendMessage(handle, WmNcLButtonDown, (IntPtr)HtCaption, IntPtr.Zero);
    }

    public void ToggleMaximize()
    {
        WindowState = WindowState == WindowState.Maximized ? WindowState.Normal : WindowState.Maximized;
    }

    [DllImport("user32.dll")]
    private static extern bool ReleaseCapture();

    [DllImport("user32.dll")]
    private static extern IntPtr MonitorFromWindow(IntPtr hwnd, int flags);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern bool GetMonitorInfo(IntPtr monitor, ref MonitorInfo info);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr SendMessage(IntPtr hWnd, int msg, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool RegisterHotKey(IntPtr hWnd, int id, uint modifiers, uint key);

    [DllImport("user32.dll")]
    private static extern bool UnregisterHotKey(IntPtr hWnd, int id);
}

/// <summary>One report from the UI: its language and accent colour.</summary>
public sealed record TrayAppearance(string Locale, string Accent);
