export function normalizeSearchKeyword(keyword: string) {
  return keyword.trim()
}

export function buildSearchPath(keyword: string) {
  const normalized = normalizeSearchKeyword(keyword)

  if (!normalized) {
    return '/search'
  }

  return `/search/${encodeURIComponent(normalized)}`
}
