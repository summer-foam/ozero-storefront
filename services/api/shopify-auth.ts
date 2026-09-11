export function beginShopifySignIn(email: string, redirect: string) {
  return $fetch<{ url: string }>('/api/shopify/auth/login', {
    method: 'POST', body: { email, redirect }, retry: 0,
  })
}
