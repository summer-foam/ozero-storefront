export function useAnalytics() {
  function track(eventName: string, payload: Record<string, unknown> = {}) {
    if (import.meta.client) {
      window.dispatchEvent(new CustomEvent('ozero:track', { detail: { eventName, payload } }))
    }
  }

  return {
    track
  }
}
