import { restockConfig } from '~~/server/utils/restock/runtime'
export default defineEventHandler(event => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  try { return { enabled: restockConfig().enabled && !useRuntimeConfig().public.useMock } }
  catch { return { enabled: false } }
})
