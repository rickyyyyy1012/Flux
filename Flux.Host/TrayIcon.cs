using System.Drawing;
using System.IO;
using System.Windows.Forms;
using Flux.Host.Services;

namespace Flux.Host;

/// <summary>
/// The tray icon and its small menu. Player commands go to the UI through the
/// existing bridge, so the tray adds no playback code of its own. A missing icon
/// or a broken tray only logs a warning; the window keeps working.
/// </summary>
public sealed class TrayIcon : IDisposable
{
    private readonly NotifyIcon _notifyIcon;
    private readonly MainWindow _window;
    private bool _disposed;

    public TrayIcon(MainWindow window)
    {
        _window = window;

        var menu = new ContextMenuStrip
        {
            ShowImageMargin = false,
            ShowCheckMargin = false,
        };

        var show = new ToolStripMenuItem("Show Flux");
        show.Font = new Font(show.Font, System.Drawing.FontStyle.Bold);
        show.Click += (_, _) => _window.ShowFromTray();
        menu.Items.Add(show);
        menu.Items.Add(new ToolStripSeparator());

        var playPause = new ToolStripMenuItem("Play / Pause");
        playPause.Click += (_, _) => _window.SendPlayerCommand("player:toggle");
        menu.Items.Add(playPause);

        var next = new ToolStripMenuItem("Next");
        next.Click += (_, _) => _window.SendPlayerCommand("player:next");
        menu.Items.Add(next);

        var previous = new ToolStripMenuItem("Previous");
        previous.Click += (_, _) => _window.SendPlayerCommand("player:previous");
        menu.Items.Add(previous);
        menu.Items.Add(new ToolStripSeparator());

        var mini = new ToolStripMenuItem("Mini player");
        mini.Click += (_, _) => _window.ToggleMiniPlayer();
        menu.Items.Add(mini);

        // The label always shows what the click will do.
        menu.Opening += (_, _) =>
            mini.Text = _window.IsMiniPlayerOpen ? "Close mini player" : "Mini player";
        menu.Items.Add(new ToolStripSeparator());

        var quit = new ToolStripMenuItem("Quit");
        quit.Click += (_, _) => _window.Quit();
        menu.Items.Add(quit);

        _notifyIcon = new NotifyIcon
        {
            Text = "Flux",
            ContextMenuStrip = menu,
            Visible = true,
            Icon = LoadIcon(),
        };
        _notifyIcon.DoubleClick += (_, _) => _window.ShowFromTray();

        HostLog.Info("Tray icon created.");
    }

    private static Icon LoadIcon()
    {
        try
        {
            var path = Path.Combine(AppContext.BaseDirectory, "flux.ico");
            if (File.Exists(path)) return new Icon(path);
            HostLog.Warning("Tray icon file flux.ico was not found; the default icon is used.");
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Tray icon could not be loaded: {exception.Message}");
        }

        return SystemIcons.Application;
    }

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;

        try
        {
            _notifyIcon.Visible = false;
            _notifyIcon.ContextMenuStrip?.Dispose();
            _notifyIcon.Dispose();
            HostLog.Info("Tray icon removed.");
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Tray icon could not be removed: {exception.Message}");
        }
    }
}
