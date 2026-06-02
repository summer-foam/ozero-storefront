export function useVisitorId() {
  const visitorId = useCookie<string>('ozero_visitor_id', {
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 365
  })

  if (!visitorId.value) {
    visitorId.value = crypto.randomUUID()
  }

  return visitorId
}
