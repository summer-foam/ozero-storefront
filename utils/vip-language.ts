export type VipLanguage = 'en' | 'ko'
/** Only the preferred language decides the automatic choice, matching the invitation design. */
export function resolveVipLanguage(saved: unknown, preferred: string): VipLanguage {
  if (saved === 'en' || saved === 'ko') return saved
  const first = preferred.split(',')[0]?.split(';')[0]?.trim() || 'en'
  return /^ko(?:-|$)/i.test(first) ? 'ko' : 'en'
}
