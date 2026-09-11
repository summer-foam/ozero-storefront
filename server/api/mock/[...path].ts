import { handleAccountMockRequest } from '~~/server/utils/account-mock'
import { developmentMockAllowed } from '~~/config/legacy-commerce'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  if (!developmentMockAllowed(import.meta.dev, useRuntimeConfig().public.useMock)) {
    throw createError({ statusCode: 404, statusMessage: 'Not found' })
  }
  const params = event.context.params as { path?: string | string[] } | undefined
  const path = Array.isArray(params?.path) ? params.path.join('/') : params?.path
  const method = getMethod(event)
  const body = method === 'GET' || method === 'HEAD'
    ? null
    : await readBody<Record<string, unknown>>(event).catch(() => null)
  const result = handleAccountMockRequest({
    method,
    path: `/${path ?? ''}`,
    body,
    query: getQuery(event),
  })

  setResponseStatus(event, result.statusCode)
  return result.body
})
