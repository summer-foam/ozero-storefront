/** Visibility state belongs to a mounted card, never to module-global state. */
export function createVisibilityTimer(expose: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let completed = false
  let disposed = false
  const cancel = () => { clearTimeout(timer); timer = undefined }
  return {
    update(ratio: number, allowed: boolean) {
      if (disposed) return
      if (ratio < 0.5 || !allowed) { cancel(); completed = false; return }
      if (timer || completed) return
      timer = setTimeout(() => { timer = undefined; completed = true; expose() }, 250)
    },
    reset() { cancel(); completed = false },
    dispose() { cancel(); disposed = true },
  }
}
