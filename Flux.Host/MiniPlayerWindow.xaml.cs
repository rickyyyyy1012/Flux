using System.IO;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Windows;
using System.Windows.Interop;
using Flux.Host.Services;
using Microsoft.Web.WebView2.Core;

namespace Flux.Host;

/// <summary>
/// The thin always-on-top player. It is a second WebView2 that shows the same
/// state as the main window: the main UI sends the state over the bridge, and
/// every button here is sent back as a normal player command. It has no taskbar
/// button, no Alt+Tab entry and does not take focus when it opens.
/// </summary>
public partial class MiniPlayerWindow : Window
{
    private const string UiHostName = "app.flux";
    private const string DevServerUrl = "http://localhost:5173";
    private const int GwlExStyle = -20;
    private const int WsExToolWindow = 0x00000080;
    private const int WsExAppWindow = 0x00040000;
    private const int WmNcLButtonDown = 0x00A1;
    private const int HtCaption = 0x0002;
    private const int SwpNoSize = 0x0001;
    private const int SwpNoMove = 0x0002;
    private const int SwpNoActivate = 0x0010;
    private static readonly IntPtr HwndTopmost = new(-1);
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private static readonly IntPtr HwndNoTopmost = new(-2);

    private readonly MainWindow _main;
    private readonly CoreWebView2Environment _environment;
    private string? _stateJson;
    private bool _ready;
    private bool _closing;

    public MiniPlayerWindow(MainWindow main, CoreWebView2Environment environment, bool onTop)
    {
        InitializeComponent();

        _main = main;
        _environment = environment;

        var placement = RestorePlacement();
        Left = placement.Left;
        Top = placement.Top;
        Width = placement.Width;
        Height = placement.Height;
        Topmost = onTop;

        Loaded += OnLoadedAsync;
        Closing += OnClosing;
        Closed += OnClosed;
    }

    /// <summary>Removes the title bar entry and the taskbar button.</summary>
    protected override void OnSourceInitialized(EventArgs e)
    {
        base.OnSourceInitialized(e);

        try
        {
            var handle = new WindowInteropHelper(this).Handle;
            var style = GetWindowLongPtr(handle, GwlExStyle).ToInt64();
            style = (style | WsExToolWindow) & ~WsExAppWindow;
            SetWindowLongPtr(handle, GwlExStyle, new IntPtr(style));
            PlaceAbove(handle);
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Mini player window style failed: {exception.Message}");
        }
    }

    private async void OnLoadedAsync(object sender, RoutedEventArgs e)
    {
        try
        {
            await WebView.EnsureCoreWebView2Async(_environment);
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Mini player WebView2 could not start: {exception.Message}");
            Close();
            return;
        }

        try
        {
            var core = WebView.CoreWebView2;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.Settings.IsSwipeNavigationEnabled = false;
            core.Settings.AreDevToolsEnabled = IsDevelopment;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.IsPasswordAutosaveEnabled = false;
            core.Settings.IsGeneralAutofillEnabled = false;
            core.WebMessageReceived += OnWebMessageReceived;
            core.NavigationCompleted += (_, args) =>
            {
                _ready = args.IsSuccess;
                if (!args.IsSuccess)
                {
                    HostLog.Warning($"Mini player navigation failed: {args.WebErrorStatus}");
                    return;
                }

                SendState();
            };

            if (IsDevelopment)
            {
                core.Navigate($"{DevServerUrl}/mini.html");
                return;
            }

            var distFolder = Path.Combine(AppContext.BaseDirectory, "dist");
            if (!Directory.Exists(distFolder))
            {
                HostLog.Warning("Mini player could not start: the web bundle is missing.");
                Close();
                return;
            }

            core.SetVirtualHostNameToFolderMapping(
                UiHostName,
                distFolder,
                CoreWebView2HostResourceAccessKind.Allow);
            core.Navigate($"https://{UiHostName}/mini.html");
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Mini player page could not load: {exception.Message}");
            Close();
        }
    }

    private void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        MiniMessage? message;
        try
        {
            message = JsonSerializer.Deserialize<MiniMessage>(e.WebMessageAsJson, JsonOptions);
        }
        catch (JsonException)
        {
            return;
        }

        if (string.IsNullOrEmpty(message?.Type)) return;

        try
        {
            switch (message.Type)
            {
                case "mini:ready":
                    SendState();
                    break;
                case "mini:command":
                    _main.HandleMiniCommand(message.Payload);
                    break;
                case "mini:drag":
                    BeginDrag();
                    break;
                case "mini:close":
                    Close();
                    break;
                case "mini:openMain":
                    _main.OpenMainFromMiniPlayer();
                    break;
            }
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Mini player message failed: {exception.Message}");
        }
    }

    /// <summary>The main UI is the source of truth, so only the host caches the state.</summary>
    public void SetState(string? stateJson)
    {
        _stateJson = stateJson;
        SendState();
    }

    public void SetOnTop(bool onTop)
    {
        try
        {
            Topmost = onTop;
            PlaceAbove(new WindowInteropHelper(this).Handle);
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Mini player top-most change failed: {exception.Message}");
        }
    }

    private void SendState()
    {
        if (!_ready || _closing) return;
        TryPost("mini:state", _stateJson);
    }

    private void TryPost(string type, string? payloadJson)
    {
        try
        {
            WebView.CoreWebView2?.PostWebMessageAsJson(
                $"{{\"type\":\"{type}\",\"payload\":{payloadJson ?? "null"}}}");
        }
        catch (Exception exception) when (exception is InvalidOperationException or ObjectDisposedException)
        {
            // The mini window closed before the state could be sent.
        }
    }

    private void BeginDrag()
    {
        var handle = new WindowInteropHelper(this).Handle;
        if (handle == IntPtr.Zero) return;

        ReleaseCapture();
        SendMessage(handle, WmNcLButtonDown, new IntPtr(HtCaption), IntPtr.Zero);
    }

    private void PlaceAbove(IntPtr handle)
    {
        if (handle == IntPtr.Zero) return;

        SetWindowPos(
            handle,
            Topmost ? HwndTopmost : HwndNoTopmost,
            0,
            0,
            0,
            0,
            SwpNoMove | SwpNoSize | SwpNoActivate);
    }

    private void OnClosing(object? sender, System.ComponentModel.CancelEventArgs e)
    {
        _closing = true;
        SavePlacement();
    }

    private void OnClosed(object? sender, EventArgs e)
    {
        try
        {
            WebView.Dispose();
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Mini player WebView2 dispose failed: {exception.Message}");
        }

        _main.OnMiniPlayerClosed();
    }

    private void SavePlacement()
    {
        try
        {
            var bounds = RestoreBounds;
            if (bounds.Width <= 0 || bounds.Height <= 0) return;
            MiniPlayerPlacement.Save(new MiniPlayerPlacement.Snapshot(
                bounds.Left,
                bounds.Top,
                bounds.Width,
                bounds.Height,
                Topmost));
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Mini player position read failed: {exception.Message}");
        }
    }

    private static Rect RestorePlacement()
    {
        const double defaultWidth = 380;
        const double defaultHeight = 128;
        const double margin = 24;

        var fallback = new Rect(
            SystemParameters.WorkArea.Right - defaultWidth - margin,
            SystemParameters.WorkArea.Bottom - defaultHeight - margin,
            defaultWidth,
            defaultHeight);

        var saved = MiniPlayerPlacement.Load();
        if (saved is null) return fallback;

        var rect = new Rect(saved.Left, saved.Top, saved.Width, saved.Height);
        // Fully outside every screen means the display layout changed: start fresh.
        if (rect.Right < SystemParameters.VirtualScreenLeft + 40
            || rect.Left > SystemParameters.VirtualScreenLeft + SystemParameters.VirtualScreenWidth - 40
            || rect.Bottom < SystemParameters.VirtualScreenTop + 40
            || rect.Top > SystemParameters.VirtualScreenTop + SystemParameters.VirtualScreenHeight - 40)
        {
            return fallback;
        }

        // Keep the whole window on the visible desktop when a monitor was removed.
        var left = Math.Min(
            Math.Max(rect.Left, SystemParameters.VirtualScreenLeft),
            SystemParameters.VirtualScreenLeft + SystemParameters.VirtualScreenWidth - rect.Width);
        var top = Math.Min(
            Math.Max(rect.Top, SystemParameters.VirtualScreenTop),
            SystemParameters.VirtualScreenTop + SystemParameters.VirtualScreenHeight - rect.Height);

        return new Rect(left, top, rect.Width, rect.Height);
    }

    private static bool IsDevelopment
    {
#if DEBUG
        get => true;
#else
        get => false;
#endif
    }

    private sealed record MiniMessage(string? Type, JsonElement? Payload);

    [DllImport("user32.dll")]
    private static extern bool ReleaseCapture();

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr SendMessage(IntPtr hWnd, int msg, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll")]
    private static extern bool SetWindowPos(
        IntPtr hWnd,
        IntPtr insertAfter,
        int x,
        int y,
        int width,
        int height,
        uint flags);

    [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")]
    private static extern IntPtr GetWindowLongPtr(IntPtr hWnd, int index);

    [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")]
    private static extern IntPtr SetWindowLongPtr(IntPtr hWnd, int index, IntPtr value);
}
