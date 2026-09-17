export function beginShopifySignIn(email: string, redirect: string, captchaToken?: string) {
  return $fetch<{ url: string }>('/api/shopify/auth/login', {
    method: 'POST', body: { email, redirect, ...(captchaToken ? { captchaToken } : {}) }, retry: 0,
  })
}
