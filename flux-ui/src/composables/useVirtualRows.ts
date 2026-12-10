import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
  type ComputedRef,
  type Ref,
} from 'vue'

/**
 * Renders only the rows that are on screen. The list lives inside the page
 * scroller (`.shell__main`), so the helper measures the list against that
 * scroller and keeps a spacer above and below the drawn rows.
 *
 * Every row must have the same height for this to work.
 */

export interface VirtualRowsOptions {
  /** The element that holds the rows. */
  target: Ref<HTMLElement | null>
  /** Total number of rows, after filter and sort. */
  count: Ref<number> | ComputedRef<number>
  /** Height of one row in pixels. */
  rowHeight: number
  /** Rows drawn above and below the viewport, so fast scrolling stays smooth. */
  overscan?: number
  /** When false the helper reports the whole range and draws no spacers. */
  enabled: Ref<boolean> | ComputedRef<boolean>
}

export function useVirtualRows(options: VirtualRowsOptions) {
  const overscan = options.overscan ?? 6
  const start = ref(0)
  // A virtual list starts empty: drawing every row once would defeat its purpose.
  const end = ref(options.enabled.value ? 0 : options.count.value)
  const viewport = ref<HTMLElement | null>(null)
  /** Top of the first row, in scroller content coordinates. */
  let topInContent = 0

  function on(): boolean {
    return options.enabled.value
  }

  function measure(): void {
    const element = options.target.value
    const scroll = viewport.value
    const count = options.count.value
    if (!element || !scroll) {
      start.value = 0
      end.value = on() ? Math.min(count, 40) : count
      return
    }
    if (!on()) {
      start.value = 0
      end.value = count
      return
    }

    const padding = parseFloat(window.getComputedStyle(element).paddingTop) || 0
    const rect = element.getBoundingClientRect()
    const scrollRect = scroll.getBoundingClientRect()
    topInContent = rect.top - scrollRect.top + scroll.scrollTop + padding

    const first = Math.floor((scroll.scrollTop - topInContent) / options.rowHeight)
    const visible = Math.ceil((scroll.clientHeight + options.rowHeight) / options.rowHeight)
    start.value = Math.max(0, Math.min(count, first - overscan))
    end.value = Math.max(start.value, Math.min(count, first + visible + overscan))
  }

  let frame = 0

  function onScroll(): void {
    if (frame) return
    frame = window.requestAnimationFrame(() => {
      frame = 0
      measure()
    })
  }

  function detach(): void {
    viewport.value?.removeEventListener('scroll', onScroll)
    window.removeEventListener('resize', onScroll)
    if (frame) window.cancelAnimationFrame(frame)
    frame = 0
  }

  function attach(): void {
    detach()
    const element = options.target.value
    if (!element) return
    viewport.value = element.closest('.shell__main') as HTMLElement | null
    viewport.value?.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    measure()
    void nextTick(measure)
  }

  /** Brings a row into view with one row of margin, so focus has a target. */
  function scrollToIndex(index: number): void {
    const scroll = viewport.value
    if (!scroll || !on()) return
    const rowTop = topInContent + index * options.rowHeight
    const rowBottom = rowTop + options.rowHeight
    const margin = options.rowHeight
    if (rowTop < scroll.scrollTop + margin) {
      scroll.scrollTop = Math.max(0, rowTop - margin)
    } else if (rowBottom > scroll.scrollTop + scroll.clientHeight - margin) {
      scroll.scrollTop = rowBottom - scroll.clientHeight + margin
    }
    measure()
  }

  const topPad = computed(() => (on() ? start.value * options.rowHeight : 0))
  const bottomPad = computed(() =>
    on() ? Math.max(0, options.count.value - end.value) * options.rowHeight : 0,
  )

  watch([options.count, options.enabled], () => void nextTick(measure))

  onMounted(attach)
  onBeforeUnmount(detach)

  return { start, end, topPad, bottomPad, measure, scrollToIndex }
}
