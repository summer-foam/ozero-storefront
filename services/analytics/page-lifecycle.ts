export function createPageLifecycle(initialPath: string) {
  let key = initialPath.split('#')[0]
  let id = 0
  let ready = false
  return {
    get id() { return id },
    get ready() { return ready },
    commit(path: string, failed = false) {
      const next = path.split('#')[0]
      if (failed || next === key) return false
      key = next; id++; ready = false
      return true
    },
    complete(navigationId: number) {
      if (navigationId !== id) return false
      ready = true
      return true
    },
  }
}
