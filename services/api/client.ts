import { createError, useCookie, useRuntimeConfig } from '#app'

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

  return $fetch.create({
    baseURL: config.public.apiBase,
    timeout: 10000,
    onRequest({ options }) {
      const token = useCookie<string | null>('ozero_auth_token').value
      setHeader(options, 'Accept', 'application/json')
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
