export function legacyCommerceRedirect(path: string): string | null {
  const pathname = path.split(/[?#]/, 1)[0]!.replace(/\/+$/, '')
  const locale = pathname.startsWith('/ja/') ? '/ja' : ''
  const local = locale ? pathname.slice(3) : pathname
  if (local === '/checkout') return `${locale}/cart`
  if (local === '/orders') return `${locale}/orders/track`
  if (local.startsWith('/orders/')) {
    const query = new URLSearchParams(path.split('?', 2)[1]?.split('#', 1)[0] ?? '')
    if ([...query.keys()].some(key => key.toLowerCase() === 'email')) {
      // Keep only supported order-number prefills; never forward a legacy email link.
      const safe = new URLSearchParams()
      for (const key of ['orderNumber', 'order']) if (query.has(key)) safe.set(key, query.get(key)!)
      return `${pathname}${safe.size ? `?${safe}` : ''}`
    }
  }
  return null
}

export function developmentMockAllowed(development: boolean, flag: unknown): boolean {
  return development && (flag === true || flag === 'true')
}
