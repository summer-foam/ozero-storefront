/** Shared by the article adapter and renderer so every TOC ID can be rendered. */
export function isSafeBlogAnchor(value: unknown): value is string {
  if (typeof value !== 'string' || !value || value.length > 256 || /\s/.test(value)) return false
  return !Array.from(value).some(char => {
    const code = char.charCodeAt(0)
    return code < 32 || (code >= 127 && code <= 159)
  })
}
