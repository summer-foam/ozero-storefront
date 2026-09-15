import { restockConfig, restockRuntime } from '../utils/restock/runtime'

export default defineNitroPlugin(nitro => {
  if (!restockConfig().enabled || useRuntimeConfig().public.useMock) return
  const runtime = restockRuntime()
  // No emails or remote reads at build time; this runs only in an enabled Node runtime.
  void runtime.scheduler.start().catch(() => { console.warn('[restock] Startup recovery failed.') })
  nitro.hooks.hook('close', () => { runtime.scheduler.stop() })
})
