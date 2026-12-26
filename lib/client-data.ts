/** Removes everything this website kept in the browser. */
export function clearLocalData() {
  for (const get of [() => window.localStorage, () => window.sessionStorage]) {
    try {
      get().clear()
    } catch {
      // Storage is blocked in this browser, so there is nothing to remove.
    }
  }
}

export const LOGOUT_CHANNEL = 'gezana-logout'
