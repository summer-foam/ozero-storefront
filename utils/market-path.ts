import { localizeStorefrontPath } from '~~/config/storefront-markets'

/** Product variant GIDs survive language changes; list cursors and filters do not. */
export function marketSwitchPath(fullPath: string, locale: string): string {
  const localized = localizeStorefrontPath(fullPath, locale)
  const url = new URL(localized, 'https://storefront.invalid')
  for (const key of [...url.searchParams.keys()]) {
    if (/^(?:page|after|before|cursor|sort|sort_by|filter|filters|spec|specs|price|minPrice|maxPrice|availability)(?:$|[._\[])/i.test(key)) url.searchParams.delete(key)
  }
  return `${url.pathname}${url.search}${url.hash}`
}
