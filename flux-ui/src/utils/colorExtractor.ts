/**
 * Samples the real cover image on a canvas and returns the dominant vibrant
 * colour. Near-black and near-white pixels are ignored so artwork borders and
 * scan lines never win. Plain monochrome covers fall back to a silver tone.
 */

export interface SampledColor {
  r: number
  g: number
  b: number
  /** True when the cover has almost no colour and a neutral tone was chosen. */
  monochrome: boolean
}

const cache = new Map<string, SampledColor | null>()
const SAMPLE_SIZE = 48

function hueOf(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const delta = max - min
  if (delta === 0) return 0
  let hue: number
  if (max === r) hue = ((g - b) / delta) % 6
  else if (max === g) hue = (b - r) / delta + 2
  else hue = (r - g) / delta + 4
  hue *= 60
  return hue < 0 ? hue + 360 : hue
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s
  const hp = h / 60
  const x = c * (1 - Math.abs((hp % 2) - 1))
  let rgb: [number, number, number]
  if (hp < 1) rgb = [c, x, 0]
  else if (hp < 2) rgb = [x, c, 0]
  else if (hp < 3) rgb = [0, c, x]
  else if (hp < 4) rgb = [0, x, c]
  else if (hp < 5) rgb = [x, 0, c]
  else rgb = [c, 0, x]
  const m = l - c / 2
  return rgb.map((value) => Math.round((value + m) * 255)) as [number, number, number]
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.decoding = 'async'

    const cleanup = (): void => {
      window.clearTimeout(timer)
      image.onload = null
      image.onerror = null
    }
    const timer = window.setTimeout(() => {
      cleanup()
      reject(new Error('Cover image timed out.'))
    }, 12000)

    image.onload = () => {
      cleanup()
      resolve(image)
    }
    image.onerror = () => {
      cleanup()
      reject(new Error('Cover image could not load.'))
    }
    image.src = url
  })
}

export async function extractDominantColor(url?: string | null): Promise<SampledColor | null> {
  const source = url?.trim()
  if (!source) return null
  if (cache.has(source)) return cache.get(source) ?? null

  try {
    const image = await loadImage(source)
    const canvas = document.createElement('canvas')
    canvas.width = SAMPLE_SIZE
    canvas.height = SAMPLE_SIZE
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) return null
    context.drawImage(image, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE)
    const { data } = context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE)

    const buckets = new Map<
      number,
      { weight: number; r: number; g: number; b: number; count: number }
    >()
    let saturationSum = 0
    let lightnessSum = 0
    let kept = 0

    for (let index = 0; index < data.length; index += 4) {
      if (data[index + 3] < 200) continue
      const r = data[index]
      const g = data[index + 1]
      const b = data[index + 2]
      const max = Math.max(r, g, b) / 255
      const min = Math.min(r, g, b) / 255
      // Drop pure black / white noise such as borders and sparse text.
      if (max < 0.09 || min > 0.94) continue

      const lightness = (max + min) / 2
      const saturation = max === min ? 0 : (max - min) / (1 - Math.abs(2 * lightness - 1))
      saturationSum += saturation
      lightnessSum += lightness
      kept += 1

      const key = Math.floor(hueOf(r, g, b) / 15)
      const bucket = buckets.get(key) ?? { weight: 0, r: 0, g: 0, b: 0, count: 0 }
      // Saturated mid-tones count the most; muted shadows barely register.
      bucket.weight += saturation * (1 - Math.abs(lightness - 0.55)) + 0.01
      bucket.r += r
      bucket.g += g
      bucket.b += b
      bucket.count += 1
      buckets.set(key, bucket)
    }

    if (!kept) {
      cache.set(source, null)
      return null
    }

    const averageSaturation = saturationSum / kept
    if (averageSaturation < 0.11 || buckets.size === 0) {
      // MICROWAVES-style silver covers get a sleek neutral instead of a guess.
      const level = Math.round(
        Math.min(214, Math.max(126, 126 + (lightnessSum / kept) * 96)),
      )
      const neutral: SampledColor = {
        r: Math.max(0, level - 6),
        g: level,
        b: Math.min(255, level + 9),
        monochrome: true,
      }
      cache.set(source, neutral)
      return neutral
    }

    const ranked = [...buckets.entries()]
      .sort((a, b) => b[1].weight - a[1].weight)
      .slice(0, 3)

    let weightSum = 0
    let r = 0
    let g = 0
    let b = 0
    for (const [, bucket] of ranked) {
      const count = bucket.count || 1
      weightSum += bucket.weight
      r += (bucket.r / count) * bucket.weight
      g += (bucket.g / count) * bucket.weight
      b += (bucket.b / count) * bucket.weight
    }
    if (weightSum <= 0) return null

    const average = [r / weightSum, g / weightSum, b / weightSum] as const
    const hue = hueOf(average[0], average[1], average[2])
    const max = Math.max(...average) / 255
    const min = Math.min(...average) / 255
    const lightness = (max + min) / 2
    const saturation = max === min ? 0 : (max - min) / (1 - Math.abs(2 * lightness - 1))

    // Lift washed-out artwork to a usable glow without turning it neon.
    const boostedSaturation = Math.min(0.86, Math.max(0.55, saturation * 1.3 + 0.1))
    const boostedLightness = Math.min(0.64, Math.max(0.46, lightness))

    const [pr, pg, pb] = hslToRgb(hue, boostedSaturation, boostedLightness)
    const result: SampledColor = { r: pr, g: pg, b: pb, monochrome: false }
    cache.set(source, result)
    return result
  } catch {
    // Cross-origin or decode failure: keep the hashed fallback hue.
    cache.set(source, null)
    return null
  }
}
