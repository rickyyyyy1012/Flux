using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Text;
using System.Windows.Forms;
using Flux.Host.Services;

namespace Flux.Host;

/// <summary>The small icon drawn on the left of a tray row.</summary>
internal enum TrayMenuIcon
{
    Window,
    Play,
    Pause,
    Next,
    Previous,
    MiniPlayer,
    Power,
}

/// <summary>
/// One set of colours, fonts and sizes for the tray menu. It is rebuilt when the
/// app palette or display scale changes, so the menu matches the active theme at
/// the current DPI.
/// </summary>
internal sealed class TrayMenuTheme : IDisposable
{
    public Color Surface { get; init; } = ColorTranslator.FromHtml("#161922");
    public Color Border { get; init; } = ColorTranslator.FromHtml("#31343c");
    public Color Text { get; init; } = ColorTranslator.FromHtml("#f4f5f8");
    public Color Muted { get; init; } = ColorTranslator.FromHtml("#8b91a1");
    public Color Dim { get; init; } = ColorTranslator.FromHtml("#5c6273");
    public Color Hover { get; init; } = ColorTranslator.FromHtml("#3a1c28");
    public Color Separator { get; init; } = ColorTranslator.FromHtml("#242732");
    public float Scale { get; init; } = 1f;

    public Font Font { get; init; } = SystemFonts.MenuFont ?? new Font("Segoe UI", 9f);
    public Font ShortcutFont { get; init; } =
        SystemFonts.MenuFont ?? new Font("Segoe UI", 9f);

    /// <summary>A new theme at one scale, with the palette from the app.</summary>
    public static TrayMenuTheme Create(float scale, TrayAppearance appearance)
    {
        scale = Math.Clamp(scale, 1f, 3f);
        var surface = Parse(appearance.Surface, "#161922");
        var accent = Parse(appearance.Accent, "#fa2d48");
        return new TrayMenuTheme
        {
            Scale = scale,
            Surface = surface,
            Border = Blend(surface, Color.White, 0.12f),
            Text = Parse(appearance.Text, "#f4f5f8"),
            Muted = Parse(appearance.Muted, "#8b91a1"),
            Dim = Parse(appearance.Dim, "#5c6273"),
            Hover = Blend(surface, accent, 0.16f),
            Separator = Blend(surface, Color.White, 0.08f),
            Font = new Font("Segoe UI", 12f * scale, FontStyle.Regular, GraphicsUnit.Pixel),
            ShortcutFont = new Font("Segoe UI", 11f * scale, FontStyle.Regular, GraphicsUnit.Pixel),
        };
    }

    private static Color Parse(string value, string fallback)
    {
        try
        {
            return ColorTranslator.FromHtml(value);
        }
        catch
        {
            return ColorTranslator.FromHtml(fallback);
        }
    }

    public int Scaled(float value) => Math.Max(1, (int)Math.Round(value * Scale));

    /// <summary>Mixes a colour over another, as the CSS colours do.</summary>
    public static Color Blend(Color back, Color front, float amount)
    {
        amount = Math.Clamp(amount, 0f, 1f);
        return Color.FromArgb(
            (int)Math.Round(back.R + (front.R - back.R) * amount),
            (int)Math.Round(back.G + (front.G - back.G) * amount),
            (int)Math.Round(back.B + (front.B - back.B) * amount));
    }

    public void Dispose()
    {
        Font.Dispose();
        ShortcutFont.Dispose();
    }
}

/// <summary>
/// Draws the tray menu in the Flux style: the active theme's card surface, thin
/// border, rounded rows, accent hover and line icons. The system still owns the
/// popup window, so there is no open or close animation.
/// </summary>
internal sealed class TrayMenuRenderer : ToolStripRenderer
{
    private TrayMenuTheme _theme;

    public TrayMenuRenderer(TrayMenuTheme theme)
    {
        _theme = theme;
    }

    public void Dispose() => _theme.Dispose();

    public void SetTheme(TrayMenuTheme theme)
    {
        var previous = _theme;
        _theme = theme;
        previous.Dispose();
    }

    protected override void OnRenderToolStripBackground(ToolStripRenderEventArgs e)
    {
        e.Graphics.Clear(_theme.Surface);
    }

    protected override void OnRenderToolStripBorder(ToolStripRenderEventArgs e)
    {
        var g = e.Graphics;
        var s = _theme.Scale;
        g.SmoothingMode = SmoothingMode.AntiAlias;
        using var path = RoundedRect(
            new RectangleF(0.5f, 0.5f, e.ToolStrip.Width - 1f, e.ToolStrip.Height - 1f),
            10f * s);
        using var pen = new Pen(_theme.Border, Math.Max(1f, s));
        g.DrawPath(pen, path);
    }

    protected override void OnRenderMenuItemBackground(ToolStripItemRenderEventArgs e)
    {
        var item = e.Item;
        // Disabled rows never light up.
        if (!item.Selected || !item.Enabled) return;

        var g = e.Graphics;
        var s = _theme.Scale;
        g.SmoothingMode = SmoothingMode.AntiAlias;

        // Item paint runs in the row's own coordinates, not the menu's.
        var bounds = new RectangleF(
            0f,
            1f * s,
            item.Width,
            item.Height - 2f * s);
        using var path = RoundedRect(bounds, 7f * s);
        using var brush = new SolidBrush(_theme.Hover);
        g.FillPath(brush, path);
    }

    protected override void OnRenderItemText(ToolStripItemTextRenderEventArgs e)
    {
        var item = e.Item;
        var g = e.Graphics;
        var s = _theme.Scale;

        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.TextRenderingHint = TextRenderingHint.ClearTypeGridFit;

        var enabled = item.Enabled;
        var selected = item.Selected && enabled;
        var textColor = enabled ? _theme.Text : _theme.Dim;
        var iconColor = enabled ? (selected ? _theme.Text : _theme.Muted) : _theme.Dim;

        var bounds = new Rectangle(Point.Empty, item.Size);
        var iconSize = 16f * s;
        var iconLeft = bounds.Left + 8f * s;
        var iconRect = new RectangleF(
            iconLeft,
            bounds.Top + (bounds.Height - iconSize) / 2f,
            iconSize,
            iconSize);

        if (item.Tag is TrayMenuIcon icon)
        {
            DrawIcon(g, icon, iconRect, iconColor);
        }

        var textLeft = bounds.Left + 32f * s;
        var textRight = bounds.Right - 10f * s;
        var shortcut = item is ToolStripMenuItem menuItem
            ? menuItem.ShortcutKeyDisplayString ?? string.Empty
            : string.Empty;

        if (shortcut.Length > 0)
        {
            var shortcutSize = TextRenderer.MeasureText(
                g,
                shortcut,
                _theme.ShortcutFont,
                Size.Empty,
                TextFormatFlags.NoPadding | TextFormatFlags.NoPrefix);
            var shortcutLeft = (int)Math.Round(textRight) - shortcutSize.Width;
            var shortcutRect = new Rectangle(
                shortcutLeft,
                bounds.Top,
                shortcutSize.Width,
                bounds.Height);
            TextRenderer.DrawText(
                g,
                shortcut,
                _theme.ShortcutFont,
                shortcutRect,
                enabled ? _theme.Muted : _theme.Dim,
                TextFormatFlags.Right | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPadding |
                TextFormatFlags.NoPrefix);
            textRight = shortcutLeft - 12f * s;
        }

        var textRect = Rectangle.FromLTRB(
            (int)Math.Round(textLeft),
            bounds.Top,
            (int)Math.Round(Math.Max(textLeft, textRight)),
            bounds.Bottom);
        TextRenderer.DrawText(
            g,
            item.Text ?? string.Empty,
            _theme.Font,
            textRect,
            textColor,
            TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPadding |
            TextFormatFlags.NoPrefix | TextFormatFlags.EndEllipsis);
    }

    protected override void OnRenderSeparator(ToolStripSeparatorRenderEventArgs e)
    {
        var g = e.Graphics;
        var s = _theme.Scale;
        var bounds = new Rectangle(Point.Empty, e.Item.Size);
        var y = bounds.Top + bounds.Height / 2f;
        using var pen = new Pen(_theme.Separator, Math.Max(1f, s));
        g.DrawLine(pen, bounds.Left + 10f * s, y, bounds.Right - 10f * s, y);
    }

    private void DrawIcon(Graphics g, TrayMenuIcon icon, RectangleF r, Color color)
    {
        var s = _theme.Scale;
        using var pen = new Pen(color, Math.Max(1.2f, 1.2f * s))
        {
            StartCap = LineCap.Round,
            EndCap = LineCap.Round,
            LineJoin = LineJoin.Round,
        };

        switch (icon)
        {
            case TrayMenuIcon.Window:
            {
                var frame = Inset(r, 1.5f * s);
                using var path = RoundedRect(frame, 2.5f * s);
                g.DrawPath(pen, path);
                g.DrawLine(
                    pen,
                    frame.Left,
                    frame.Top + 4.5f * s,
                    frame.Right,
                    frame.Top + 4.5f * s);
                break;
            }
            case TrayMenuIcon.Play:
            {
                using var path = new GraphicsPath();
                path.AddPolygon(new[]
                {
                    new PointF(r.Left + 4.5f * s, r.Top + 3f * s),
                    new PointF(r.Left + 4.5f * s, r.Bottom - 3f * s),
                    new PointF(r.Right - 3f * s, r.Top + r.Height / 2f),
                });
                g.DrawPath(pen, path);
                break;
            }
            case TrayMenuIcon.Pause:
            {
                g.DrawLine(pen, r.Left + 5f * s, r.Top + 3.5f * s, r.Left + 5f * s, r.Bottom - 3.5f * s);
                g.DrawLine(pen, r.Right - 5f * s, r.Top + 3.5f * s, r.Right - 5f * s, r.Bottom - 3.5f * s);
                break;
            }
            case TrayMenuIcon.Next:
            {
                using var path = new GraphicsPath();
                path.AddPolygon(new[]
                {
                    new PointF(r.Left + 3f * s, r.Top + 3.5f * s),
                    new PointF(r.Left + 3f * s, r.Bottom - 3.5f * s),
                    new PointF(r.Left + 10.5f * s, r.Top + r.Height / 2f),
                });
                g.DrawPath(pen, path);
                g.DrawLine(
                    pen,
                    r.Right - 3.5f * s,
                    r.Top + 3.5f * s,
                    r.Right - 3.5f * s,
                    r.Bottom - 3.5f * s);
                break;
            }
            case TrayMenuIcon.Previous:
            {
                using var path = new GraphicsPath();
                path.AddPolygon(new[]
                {
                    new PointF(r.Right - 3f * s, r.Top + 3.5f * s),
                    new PointF(r.Right - 3f * s, r.Bottom - 3.5f * s),
                    new PointF(r.Left + 5.5f * s, r.Top + r.Height / 2f),
                });
                g.DrawPath(pen, path);
                g.DrawLine(
                    pen,
                    r.Left + 3.5f * s,
                    r.Top + 3.5f * s,
                    r.Left + 3.5f * s,
                    r.Bottom - 3.5f * s);
                break;
            }
            case TrayMenuIcon.MiniPlayer:
            {
                var frame = Inset(r, 1.5f * s);
                using var path = RoundedRect(frame, 2.5f * s);
                g.DrawPath(pen, path);
                var inner = new RectangleF(
                    frame.Right - 7f * s,
                    frame.Bottom - 6f * s,
                    6f * s,
                    5f * s);
                using var innerPath = RoundedRect(inner, 1.2f * s);
                using var brush = new SolidBrush(color);
                g.FillPath(brush, innerPath);
                break;
            }
            case TrayMenuIcon.Power:
            {
                g.DrawArc(pen, Inset(r, 3f * s), -45f, 270f);
                g.DrawLine(
                    pen,
                    r.Left + r.Width / 2f,
                    r.Top + 1.5f * s,
                    r.Left + r.Width / 2f,
                    r.Top + r.Height / 2f + 1.5f * s);
                break;
            }
        }
    }

    private static RectangleF Inset(RectangleF rect, float amount) =>
        new(rect.Left + amount, rect.Top + amount, rect.Width - amount * 2, rect.Height - amount * 2);

    private static GraphicsPath RoundedRect(RectangleF rect, float radius)
    {
        var path = new GraphicsPath();
        var diameter = Math.Max(1f, radius * 2f);
        path.AddArc(rect.Left, rect.Top, diameter, diameter, 180, 90);
        path.AddArc(rect.Right - diameter, rect.Top, diameter, diameter, 270, 90);
        path.AddArc(rect.Right - diameter, rect.Bottom - diameter, diameter, diameter, 0, 90);
        path.AddArc(rect.Left, rect.Bottom - diameter, diameter, diameter, 90, 90);
        path.CloseFigure();
        return path;
    }
}
