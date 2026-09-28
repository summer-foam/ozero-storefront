import type { SiteMenuLink } from '~~/types/navigation'

/** The four primary collection links shown in both desktop and mobile navigation. */
export function getHeaderCategoryLinks(): SiteMenuLink[] {
  return [
    { id: 'sport', label: 'Sport', to: '/collections/sport', external: false, children: [], accent: false },
    { id: 'winter', label: 'Winter', to: '/collections/winter-gloves', external: false, children: [], accent: false },
    { id: 'work', label: 'Work', to: '/collections/work', external: false, children: [], accent: false },
    { id: 'beanie-scarf', label: 'Beanie & Scarf', to: '/collections/beanie-scarf', external: false, children: [], accent: false },
  ]
}
