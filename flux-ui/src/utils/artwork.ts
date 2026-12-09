/** Apple artwork URLs contain {w} and {h} placeholders; fill them with a pixel size. */
export function formatArtworkUrl(artwork?: { url?: string }, size = 200): string | undefined {
  const url = artwork?.url
  if (!url) return undefined
  return url.replace('{w}', String(size)).replace('{h}', String(size))
}

const SIZE_PATTERN = /\/\d+x\d+bb\.(jpg|jpeg|png|webp)$/i

/** Re-requests an already sized Apple artwork URL at the chosen resolution. */
export function resizeArtworkUrl(url: string | undefined, size: number): string | undefined {
  if (!url) return undefined
  if (url.includes('{w}') || url.includes('{h}')) {
    return url.replace('{w}', String(size)).replace('{h}', String(size))
  }
  if (!SIZE_PATTERN.test(url)) return url
  return url.replace(SIZE_PATTERN, `/${size}x${size}bb.$1`)
}
