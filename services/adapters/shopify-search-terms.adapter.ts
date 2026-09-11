export interface ShopifySearchTermsMetafield {
  type?: string
  value?: string
}

export function mapShopifySearchTerms(field?: ShopifySearchTermsMetafield | null): string[] {
  if (field?.type !== 'list.single_line_text_field' || !field.value) return []
  let values: unknown
  try { values = JSON.parse(field.value) } catch { return [] }
  if (!Array.isArray(values)) return []

  const seen = new Set<string>()
  return values.filter((value): value is string => typeof value === 'string')
    .map(word => word.trim())
    .filter((word) => {
      const key = word.toLowerCase()
      if (!word || seen.has(key)) return false
      seen.add(key)
      return true
    })
}
