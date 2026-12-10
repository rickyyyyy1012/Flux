/** The public demo page sets `window.__fluxDemo` before the app starts. */
export function isDemoMode(): boolean {
  return Boolean((window as { __fluxDemo?: boolean }).__fluxDemo)
}
