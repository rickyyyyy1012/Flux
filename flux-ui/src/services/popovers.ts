/** One small event keeps every overflow menu mutually exclusive. */
const MENU_OPENED = 'flux:menu-opened'

export function announceMenuOpened(owner: string): void {
  document.dispatchEvent(new CustomEvent<string>(MENU_OPENED, { detail: owner }))
}

export function onOtherMenuOpened(owner: string, close: () => void): () => void {
  const handler = (event: Event): void => {
    if ((event as CustomEvent<string>).detail === owner) return
    close()
  }
  document.addEventListener(MENU_OPENED, handler)
  return () => document.removeEventListener(MENU_OPENED, handler)
}
