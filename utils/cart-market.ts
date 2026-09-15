import type { Cart } from '~~/types/cart'

/** Nuxt/H3 errors may wrap operation details in data.data. Never render HTML. */
export function cartErrorWarnings(error: unknown): NonNullable<Cart['warnings']> {
  const payload = (error as { data?: { warnings?: unknown; data?: { warnings?: unknown } } })?.data
  const warnings = payload?.data?.warnings ?? payload?.warnings
  if (!Array.isArray(warnings)) return []
  return warnings.filter((value): value is NonNullable<Cart['warnings']>[number] =>
    Boolean(value) && typeof value.code === 'string' && typeof value.message === 'string',
  ).map(value => ({ code: value.code, message: value.message, ...(typeof value.target === 'string' ? { target: value.target } : {}) }))
}
