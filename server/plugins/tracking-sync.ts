import { trackingSyncEnabled, trackingSyncRuntime } from '../utils/tracking-sync/runtime'
export default defineNitroPlugin(nitro => {
  if (!trackingSyncEnabled()) return
  const runtime = trackingSyncRuntime()
  void runtime.scheduler.start().catch(() => { console.warn('[tracking-sync] Startup recovery failed.') })
  nitro.hooks.hook('close', () => runtime.scheduler.stop())
})
