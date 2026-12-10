/**
 * Accent colour helpers for Settings › Appearance.
 *
 * A custom accent only writes CSS variables, so every surface that reads
 * --accent (buttons, the playing row, the progress bar, focus rings) follows.
 */

export interface AccentPreset {
  name: string
  hex: string
}

/** Presets that read well on all eight dark themes. */
export const ACCENT_PRESETS: AccentPreset[] = [
  { name: 'Crimson', hex: '#fa2d48' },
  { name: 'Coral', hex: '#ff6b4a' },
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Lime', hex: '#a3e635' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Cyan', hex: '#38bdf8' },
  { name: 'Indigo', hex: '#6366f1' },
  { name: 'Violet', hex: '#a855f7' },
]

/** Variables a custom accent sets on <html>; reset() removes them again. */
export const ACCENT_VARS = [
  '--accent',
  '--accent-soft',
  '--accent-line',
  '--accent-glow',
  '--accent-ink',
  '--flux-focus',
  '--flux-dynamic',
] as const

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i

/** Accepts `abc`, `#abc`, `aabbcc` or `#AABBCC` and returns `#aabbcc`. */
export function normalizeAccent(input: unknown): string | null {
  if (typeof input !== 'string') return null
  const match = HEX.exec(input.trim())
  if (!match) return null
  const raw = match[1].toLowerCase()
  const full = raw.length === 3 ? raw.replace(/(.)/g, '$1$1') : raw
  return `#${full}`
}

function channels(hex: string): [number, number, number] {
  const value = normalizeAccent(hex) ?? '#ffffff'
  return [
    parseInt(value.slice(1, 3), 16),
    parseInt(value.slice(3, 5), 16),
    parseInt(value.slice(5, 7), 16),
  ]
}

function toHex(r: number, g: number, b: number): string {
  const part = (value: number): string => Math.round(value).toString(16).padStart(2, '0')
  return `#${part(r)}${part(g)}${part(b)}`
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((channel) => {
    const value = channel / 255
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio between two hex colours. */
export function contrastRatio(a: string, b: string): number {
  const first = luminance(a)
  const second = luminance(b)
  const light = Math.max(first, second)
  const dark = Math.min(first, second)
  return (light + 0.05) / (dark + 0.05)
}

/** White or near-black, whichever reads better on top of the accent. */
export function accentInk(hex: string): string {
  const accent = normalizeAccent(hex) ?? '#fa2d48'
  return contrastRatio(accent, '#ffffff') >= contrastRatio(accent, '#0a0b10')
    ? '#ffffff'
    : '#0a0b10'
}

/** Lighten a very dark accent until its ring stands out on the dark themes. */
function ringColor(hex: string): string {
  let [r, g, b] = channels(hex)
  let value = normalizeAccent(hex) ?? '#fa2d48'
  for (let step = 0; step < 6 && contrastRatio(value, '#090a0f') < 3; step += 1) {
    r += (255 - r) * 0.3
    g += (255 - g) * 0.3
    b += (255 - b) * 0.3
    value = toHex(r, g, b)
  }
  return value
}

/** The CSS variables for one custom accent. */
export function accentTokens(hex: string): Record<string, string> {
  const accent = normalizeAccent(hex) ?? '#fa2d48'
  const [r, g, b] = channels(accent)
  const [ringR, ringG, ringB] = channels(ringColor(accent))
  return {
    '--accent': accent,
    '--accent-soft': `rgba(${r}, ${g}, ${b}, 0.16)`,
    '--accent-line': `rgba(${ringR}, ${ringG}, ${ringB}, 0.45)`,
    '--accent-glow': `rgba(${r}, ${g}, ${b}, 0.45)`,
    '--accent-ink': accentInk(accent),
    '--flux-focus': ringColor(accent),
    '--flux-dynamic': accent,
  }
}
