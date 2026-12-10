import { onBeforeUnmount, ref, watch, type Ref } from 'vue'

/**
 * A list filter can wait a moment for typing to settle. The input itself stays
 * immediate, so typing never feels blocked, but the rows rebuild once instead
 * of on every key press.
 */
export function useDeferredValue<T>(source: Ref<T>, delay = 120): Ref<T> {
  const deferred = ref(source.value) as Ref<T>
  let timer: number | undefined

  watch(source, (value) => {
    window.clearTimeout(timer)
    timer = window.setTimeout(() => {
      deferred.value = value
    }, delay)
  })

  onBeforeUnmount(() => window.clearTimeout(timer))

  return deferred
}
