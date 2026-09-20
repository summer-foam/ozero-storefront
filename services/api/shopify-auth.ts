export function beginShopifySignIn(email: string, redirect: string, captchaToken?: string, rememberMe = false) {
  return $fetch<{ url: string }>('/api/shopify/auth/login', {
    method: 'POST', body: { email, redirect, rememberMe, ...(captchaToken ? { captchaToken } : {}) }, retry: 0,
  })
}

export function endShopifySession(locale: string) {
  return $fetch<{ url: string }>('/api/shopify/auth/logout', {
    method: 'POST', query: { locale }, retry: 0,
    // Native forms under no-referrer send Origin: null. CORS-mode fetch
    // preserves the origin; navigate to Shopify only after receiving JSON.
    mode: 'cors', redirect: 'error',
  })
}
