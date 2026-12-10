using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Flux.Host.Services;

namespace Flux.Host;

/// <summary>
/// The tray icon and its menu. The menu is drawn by this app, not by Windows, so
/// it uses the Flux surface, accent, icons and language. Player commands go to
/// the UI through the existing bridge, so the tray adds no playback code of its
/// own. A missing icon or a broken tray only logs a warning; the window keeps
/// working.
/// </summary>
public sealed class TrayIcon : IDisposable
{
    private readonly NotifyIcon _notifyIcon;
    private readonly MainWindow _window;
    private readonly ContextMenuStrip _menu;
    private readonly TrayMenuRenderer _renderer;
    private readonly ToolStripMenuItem _show;
    private readonly ToolStripMenuItem _playPause;
    private readonly ToolStripMenuItem _next;
    private readonly ToolStripMenuItem _previous;
    private readonly ToolStripMenuItem _mini;
    private readonly ToolStripMenuItem _quit;
    private readonly ToolStripMenuItem[] _rows;
    private readonly ToolStripSeparator[] _separators;
    private string _locale = "en";
    private string _accent = "#fa2d48";
    private float _scale = 1f;
    private bool _disposed;

    public TrayIcon(MainWindow window)
    {
        _window = window;

        var theme = TrayMenuTheme.Create(1f, ColorTranslator.FromHtml(_accent));
        _renderer = new TrayMenuRenderer(theme);

        _menu = new ContextMenuStrip
        {
            ShowImageMargin = false,
            ShowCheckMargin = false,
            DropShadowEnabled = true,
            LayoutStyle = ToolStripLayoutStyle.VerticalStackWithOverflow,
            Renderer = _renderer,
            BackColor = theme.Surface,
            ForeColor = theme.Text,
        };

        _show = CreateItem(TrayMenuIcon.Window, () => _window.ShowFromTray());
        _playPause = CreateItem(TrayMenuIcon.Play, () => _window.SendPlayerCommand("player:toggle"));
        _next = CreateItem(TrayMenuIcon.Next, () => _window.SendPlayerCommand("player:next"));
        _previous = CreateItem(TrayMenuIcon.Previous, () => _window.SendPlayerCommand("player:previous"));
        _mini = CreateItem(TrayMenuIcon.MiniPlayer, () => _window.ToggleMiniPlayer());
        _quit = CreateItem(TrayMenuIcon.Power, () => _window.Quit());

        _separators = new[] { new ToolStripSeparator(), new ToolStripSeparator(), new ToolStripSeparator() };
        foreach (var separator in _separators)
        {
            separator.AutoSize = false;
            separator.Margin = Padding.Empty;
        }

        _menu.Items.AddRange(new ToolStripItem[]
        {
            _show,
            _separators[0],
            _playPause,
            _next,
            _previous,
            _separators[1],
            _mini,
            _separators[2],
            _quit,
        });

        _rows = new[] { _show, _playPause, _next, _previous, _mini, _quit };

        // Labels, sizes and enabled states are set just before the menu shows, so
        // they always match the language, the scale and the current song.
        _menu.Opening += OnMenuOpening;
        _menu.Opened += (_, _) =>
        {
            // The first paint can run before the fixed row sizes are in place;
            // one full repaint draws every row.
            _menu.PerformLayout();
            _menu.Refresh();
            ApplyRegion();
        };

        _notifyIcon = new NotifyIcon
        {
            Text = "Flux",
            ContextMenuStrip = _menu,
            Visible = true,
            Icon = LoadIcon(),
        };
        _notifyIcon.DoubleClick += (_, _) => _window.ShowFromTray();

        HostLog.Info("Tray icon created.");
    }

    private ToolStripMenuItem CreateItem(TrayMenuIcon icon, Action action)
    {
        var item = new ToolStripMenuItem
        {
            Margin = Padding.Empty,
            Padding = Padding.Empty,
            Tag = icon,
            TextAlign = ContentAlignment.MiddleLeft,
        };
        item.Click += (_, _) => action();
        return item;
    }

    /// <summary>The UI reports its language and accent so the menu matches the app.</summary>
    public void ApplyAppearance(string? locale, string? accent)
    {
        if (!string.IsNullOrWhiteSpace(locale)) _locale = locale == "de" ? "de" : "en";
        if (TryReadAccent(accent, out var color)) _accent = accent!;
        HostLog.Info($"Tray menu appearance: language {_locale}, accent {_accent}.");
    }

    private void OnMenuOpening(object? sender, System.ComponentModel.CancelEventArgs e)
    {
        var scale = (float)Math.Clamp(_window.UiScale, 1.0, 3.0);
        var theme = TrayMenuTheme.Create(scale, ParseAccent());
        _renderer.SetTheme(theme);
        _scale = scale;
        _menu.BackColor = theme.Surface;
        _menu.ForeColor = theme.Text;

        var strings = StringsFor(_locale);
        _show.Text = strings.Show;
        _playPause.Text = _window.IsPlaying ? strings.Pause : strings.Play;
        _playPause.Tag = _window.IsPlaying ? TrayMenuIcon.Pause : TrayMenuIcon.Play;
        _next.Text = strings.Next;
        _previous.Text = strings.Previous;
        _mini.Text = _window.IsMiniPlayerOpen ? strings.MiniClose : strings.MiniOpen;
        _quit.Text = strings.Quit;

        _show.ShortcutKeyDisplayString = string.Empty;
        _playPause.ShortcutKeyDisplayString = strings.PlayKey;
        _next.ShortcutKeyDisplayString = strings.NextKey;
        _previous.ShortcutKeyDisplayString = strings.PreviousKey;
        _mini.ShortcutKeyDisplayString = strings.MiniKey;
        _quit.ShortcutKeyDisplayString = string.Empty;

        // Nothing to play or skip when the app has no song or queue.
        _playPause.Enabled = _window.HasTrack;
        _next.Enabled = _window.HasQueue;
        _previous.Enabled = _window.HasQueue;

        LayoutMenu(theme);
    }

    private void LayoutMenu(TrayMenuTheme theme)
    {
        var padding = theme.Scaled(4);
        var rowHeight = theme.Scaled(31);
        var separatorHeight = theme.Scaled(9);

        // Measure each row: icon column, label, gap, right-aligned shortcut, edge.
        // The widest row sets the width, so German labels fit at 125% and 150%.
        var contentWidth = theme.Scaled(206);
        foreach (var row in _rows)
        {
            var label = TextRenderer.MeasureText(
                row.Text ?? string.Empty,
                theme.Font,
                Size.Empty,
                TextFormatFlags.NoPadding | TextFormatFlags.NoPrefix).Width;
            var shortcut = row is ToolStripMenuItem menuRow
                && !string.IsNullOrEmpty(menuRow.ShortcutKeyDisplayString)
                ? TextRenderer.MeasureText(
                    menuRow.ShortcutKeyDisplayString,
                    theme.ShortcutFont,
                    Size.Empty,
                    TextFormatFlags.NoPadding | TextFormatFlags.NoPrefix).Width
                : 0;
            var needed = theme.Scaled(32) + label + theme.Scaled(10)
                + (shortcut > 0 ? theme.Scaled(12) + shortcut : 0);
            contentWidth = Math.Max(contentWidth, needed);
        }

        // One row size for all items; natural sizing gives the shortcut its own
        // column and would leave the label too little room at large scales.
        foreach (var row in _rows)
        {
            row.AutoSize = false;
            row.Margin = Padding.Empty;
            row.Padding = Padding.Empty;
            row.Size = new Size(contentWidth, rowHeight);
        }

        foreach (var separator in _separators)
        {
            separator.AutoSize = false;
            separator.Margin = Padding.Empty;
            separator.Size = new Size(contentWidth, separatorHeight);
        }

        _menu.Padding = new Padding(padding);
        _menu.AutoSize = false;
        _menu.Size = new Size(
            contentWidth + padding * 2,
            padding * 2 + _rows.Length * rowHeight + _separators.Length * separatorHeight);
    }

    /// <summary>The popup window is rectangular; a region gives the card its corners.</summary>
    private void ApplyRegion()
    {
        try
        {
            var radius = Math.Max(1, (int)Math.Round(10 * _scale));
            var handle = CreateRoundRectRgn(0, 0, _menu.Width + 1, _menu.Height + 1, radius * 2, radius * 2);
            if (handle == IntPtr.Zero) return;
            var previous = _menu.Region;
            _menu.Region = Region.FromHrgn(handle);
            DeleteObject(handle);
            previous?.Dispose();
        }
        catch (Exception exception)
        {
            HostLog.Warning($"Tray menu corners failed: {exception.Message}");
        }
    }

    private Color ParseAccent()
    {
        return TryReadAccent(_accent, out var color) ? color : ColorTranslator.FromHtml("#fa2d48");
    }

    private static bool TryReadAccent(string? value, out Color color)
    {
        color = ColorTranslator.FromHtml("#fa2d48");
        if (value is null || value.Length != 7 || value[0] != '#') return false;
        if (!int.TryParse(value[1..], System.Globalization.NumberStyles.HexNumber, null, out _)) return false;
        try
        {
            color = ColorTranslator.FromHtml(value);
            return true;
        }
        catch
        {
            return false;
        }
    }

    private static TrayStrings StringsFor(string locale) => locale == "de"
        ? new TrayStrings(
            "Flux anzeigen",
            "Abspielen",
            "Pause",
            "Nächster Titel",
            "Vorheriger Titel",
            "Mini-Player",
            "Mini-Player schließen",
            "Beenden",
            "Leertaste",
            "Strg+→",
            "Strg+←",
            "Strg+Umschalt+M")
        : new TrayStrings(
            "Show Flux",
            "Play",
            "Pause",
            "Next",
            "Previous",
            "Mini player",
            "Close mini player",
            "Quit",
            "Space",
            "Ctrl+→",
            "Ctrl+←",
            "Ctrl+Shift+M");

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

    private sealed record TrayStrings(
        string Show,
        string Play,
        string Pause,
        string Next,
        string Previous,
        string MiniOpen,
        string MiniClose,
        string Quit,
        string PlayKey,
        string NextKey,
        string PreviousKey,
        string MiniKey);

    [DllImport("gdi32.dll")]
    private static extern IntPtr CreateRoundRectRgn(int left, int top, int right, int bottom, int width, int height);

    [DllImport("gdi32.dll")]
    private static extern bool DeleteObject(IntPtr handle);
}
