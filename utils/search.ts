export function normalizeSearchKeyword(keyword: string) {
  return keyword.trim()
}

export function normalizeSearchPage(value: unknown) {
  const first = Array.isArray(value) ? value[0] : value
  const parsed = Number(first)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1
}

export function buildSearchMetaDescription(keyword = '') {
  const normalized = normalizeSearchKeyword(keyword)
  return normalized ? `Search OZERO for ${normalized}.` : 'Search OZERO products.'
}

export function buildSearchPath(keyword: string) {
  const normalized = normalizeSearchKeyword(keyword)

  if (!normalized) {
    return '/search'
  }

  return `/search/${encodeURIComponent(normalized)}`
}
