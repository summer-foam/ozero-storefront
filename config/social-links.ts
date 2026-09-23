import type { FooterSocialLink } from '~~/types/social'

/**
 * Public OZERO social destinations rendered in the global footer.
 * Add or remove complete entries here; the footer contains no hard-coded channels.
 */
export const FOOTER_SOCIAL_LINKS = [
  {
    id: 'facebook',
    label: 'Facebook',
    href: 'https://www.facebook.com/ozeroglove',
    icon: 'i-simple-icons-facebook',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    href: 'https://www.instagram.com/ozeroglove/',
    icon: 'i-simple-icons-instagram',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    href: 'https://shop.tiktok.com/us/store/ozero-gloves/7496099043367225841',
    icon: 'i-simple-icons-tiktok',
  },
] as const satisfies readonly FooterSocialLink[]
