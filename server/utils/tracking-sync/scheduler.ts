export function createTrackingScheduler(tick: () => Promise<void>, onError: () => void) {
  let stopped = false, started = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let pending: Promise<void> | undefined
  async function run() {
    if (stopped) return
    pending = tick().catch(onError)
    await pending
    pending = undefined
    if (!stopped) { timer = setTimeout(() => { void run() }, 30_000); timer.unref?.() }
  }
  return {
    async start() { if (started) return; started = true; await run() },
    async stop() { stopped = true; if (timer) clearTimeout(timer); await pending },
  }
}
