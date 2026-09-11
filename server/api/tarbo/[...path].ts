import {
  TARBO_LOCALE_HEADER,
  TarboProxyConfigError,
  TarboProxyInputError,
  TarboPaymentRetiredError,
  buildTarboProxyHeaders,
  buildTarboProxyTarget,
  resolveTarboProxyMarket,
} from '~~/server/utils/tarbo-proxy'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const path = getRouterParam(event, 'path') ?? ''
  const requestUrl = getRequestURL(event)

  try {
    const market = resolveTarboProxyMarket(getRequestHeader(event, TARBO_LOCALE_HEADER))
    const target = buildTarboProxyTarget(String(config.apiBase ?? ''), path, requestUrl.search)

    setResponseHeader(event, 'cache-control', 'private, no-store')

    return proxyRequest(event, target, {
      fetch: (request, init) => globalThis.fetch(request, {
        ...init,
        headers: buildTarboProxyHeaders(init?.headers, market),
        redirect: 'manual',
      }),
      onResponse(proxyEvent) {
        setResponseHeader(proxyEvent, 'cache-control', 'private, no-store')
        removeResponseHeader(proxyEvent, 'set-cookie')
      },
    })
  }
  catch (error) {
    if (error instanceof TarboPaymentRetiredError) {
      setResponseHeader(event, 'cache-control', 'no-store')
      throw createError({ statusCode: 410, statusMessage: 'Legacy payment endpoints are retired.', data: { code: 'LEGACY_PAYMENT_DISABLED' } })
    }
    if (error instanceof TarboProxyInputError) {
      throw createError({ statusCode: 400, statusMessage: error.message })
    }
    if (error instanceof TarboProxyConfigError) {
      throw createError({ statusCode: 500, statusMessage: 'Tarbo API proxy is not configured' })
    }
    throw error
  }
})
