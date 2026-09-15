import type { Announcement } from '~~/types/announcement'
import type { FooterMenuGroup, SiteMenuLink } from '~~/types/navigation'
import { getShopifySiteChrome } from '~~/services/api/shopify-content'
import { getSiteChromeFallback } from '~~/services/mock/site-chrome.mock'

export async function useSiteChrome() {
  const storefront = useStorefrontMarket()
  const fallback = getSiteChromeFallback()
  const useMock = Boolean(useRuntimeConfig().public.useMock)
  const { data, pending, error, refresh } = await useAsyncData(
    () => storefront.cacheKey('site-chrome'),
    async () => {
      if (useMock) return fallback
      const content = await getShopifySiteChrome({ country: storefront.countryCode.value, language: storefront.language.value })
      return {
        announcements: content?.announcements.length ? content.announcements : fallback.announcements,
        headerLinks: content?.headerLinks.length ? content.headerLinks : fallback.headerLinks,
        footerGroups: content?.footerGroups.length ? content.footerGroups : fallback.footerGroups,
      }
    },
    { watch: [storefront.market] },
  )

  const announcements = computed<Announcement[]>(() => data.value?.announcements ?? fallback.announcements)
  const headerLinks = computed<SiteMenuLink[]>(() => data.value?.headerLinks ?? fallback.headerLinks)
  const footerGroups = computed<FooterMenuGroup[]>(() => data.value?.footerGroups ?? fallback.footerGroups)

  return { announcements, headerLinks, footerGroups, pending, error, refresh }
}
