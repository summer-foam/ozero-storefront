export function createApiClient() {
  const config = useRuntimeConfig()

  return $fetch.create({
    baseURL: config.public.apiBase,
    timeout: 10000,
    onRequest({ options }) {
      options.headers.set('Accept', 'application/json')
    }
  })
}
