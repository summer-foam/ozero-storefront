import { defineEventHandler, setResponseHeader } from 'h3'

// Liveness only; deploy verification also requests an SSR page.
export default defineEventHandler(event => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return { status: 'ok', release: process.env.OZERO_RELEASE_ID || 'local' }
})
