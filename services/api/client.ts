import { createError, useCookie, useNuxtApp, useRuntimeConfig } from '#app'
import { getEnabledStorefrontMarket } from '~~/config/storefront-markets'
import { TARBO_LOCALE_HEADER } from '~~/server/utils/tarbo-proxy'

function setHeader(options: any, key: string, value: string) {
  if (typeof options.headers?.set === 'function') {
    options.headers.set(key, value)
    return
  }

  options.headers = {
    ...(options.headers ?? {}),
    [key]: value,
  }
}

export function createApiClient() {
  const config = useRuntimeConfig()
  const i18n = useNuxtApp().$i18n as { locale?: string | { value: string } }

  return $fetch.create({
    baseURL: config.public.apiBase,
    timeout: 10000,
    onRequest({ options }) {
      const token = useCookie<string | null>('ozero_auth_token').value
      const localeValue = typeof i18n.locale === 'string' ? i18n.locale : i18n.locale?.value
      const locale = getEnabledStorefrontMarket(localeValue).locale
      setHeader(options, 'Accept', 'application/json')
      setHeader(options, TARBO_LOCALE_HEADER, locale)
      if (token) {
        setHeader(options, 'Authorization', `Bearer ${token}`)
      }
    },
    onResponse({ response }) {
      if (response.status !== 200) return
      if (response._data?.message !== 'Login status invalid') return

      useCookie<string | null>('ozero_auth_token').value = null
      throw createError({
        statusCode: 401,
        statusMessage: 'Login status invalid',
      })
    }
  })
}
