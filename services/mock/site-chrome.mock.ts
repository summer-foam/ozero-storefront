import type { SiteChromeContent } from '~~/types/navigation'

const fallback: SiteChromeContent = {
  announcements: [
    { id: 'shipping', text: 'Free shipping on orders over USD 100+', subText: '', textColor: '', cta: { to: '/collections/sale', external: false } },
    { id: 'social', text: 'Post on socials, unlock exclusive discounts', subText: '', textColor: '', cta: { to: '/blog', external: false } },
    { id: 'returns', text: 'Free 30-day returns, no questions asked', subText: '', textColor: '', cta: null },
  ],
  headerLinks: [
    { id: 'women', label: 'Women', to: '/collections/women', external: false, children: [], accent: false },
    { id: 'men', label: 'Men', to: '/collections/men', external: false, children: [], accent: false },
    { id: 'beanie-scarf', label: 'Beanie & Scarf', to: '/collections/beanie-scarf', external: false, children: [], accent: false },
    { id: 'sport', label: 'Sport', to: '/collections/sport', external: false, children: [], accent: false },
    { id: 'work', label: 'Work', to: '/collections/work', external: false, children: [], accent: false },
    { id: 'sale', label: 'Sale', to: '/collections/sale', external: false, children: [], accent: true },
    { id: 'blog', label: 'Blog', to: '/blog', external: false, children: [], accent: false },
  ],
  footerGroups: [
    {
      id: 'shop',
      title: 'Shop',
      links: [
        { id: 'winter-gloves', label: 'Winter Gloves', to: '/collections/winter-gloves', external: false, children: [], accent: false },
        { id: 'beanie-scarf', label: 'Beanie & Scarf', to: '/collections/beanie-scarf', external: false, children: [], accent: false },
        { id: 'sport-gloves', label: 'Sport Gloves', to: '/collections/sport', external: false, children: [], accent: false },
        { id: 'work-gloves', label: 'Work Gloves', to: '/collections/work', external: false, children: [], accent: false },
        { id: 'accessories', label: 'Accessories', to: '/collections/accessories', external: false, children: [], accent: false },
        { id: 'sale', label: 'Sale', to: '/collections/sale', external: false, children: [], accent: true },
      ],
    },
    {
      id: 'help',
      title: 'Help',
      links: [
        { id: 'track-order', label: 'Track Order', to: '/orders/track', external: false, children: [], accent: false },
        { id: 'faq', label: 'FAQ', to: '/faq', external: false, children: [], accent: false },
        { id: 'shipping', label: 'Shipping', to: '/policies/shipping', external: false, children: [], accent: false },
        { id: 'returns', label: 'Returns', to: '/policies/returns', external: false, children: [], accent: false },
        { id: 'contact', label: 'Contact', to: '/contact', external: false, children: [], accent: false },
      ],
    },
    {
      id: 'company',
      title: 'Company',
      links: [
        { id: 'about', label: 'About OZERO', to: '/about', external: false, children: [], accent: false },
        { id: 'blog', label: 'Blog', to: '/blog', external: false, children: [], accent: false },
        { id: 'privacy', label: 'Privacy Policy', to: '/policies/privacy', external: false, children: [], accent: false },
        { id: 'terms', label: 'Terms of Service', to: '/policies/terms', external: false, children: [], accent: false },
      ],
    },
  ],
}

export function getSiteChromeFallback(): SiteChromeContent {
  return structuredClone(fallback)
}
