import type { Announcement } from '~~/types/announcement'
import type { FooterMenuGroup, SiteMenuLink } from '~~/types/navigation'
import { getShopifySiteChrome } from '~~/services/api/shopify-content'
import { getSiteChromeFallback } from '~~/services/mock/site-chrome.mock'
import { filterBlogContent } from '~~/utils/blog-visibility'
import { getHeaderCategoryLinks } from '~~/config/header-navigation'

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

  const visibleContent = computed(() => ({
    ...filterBlogContent(data.value ?? fallback),
    headerLinks: getHeaderCategoryLinks(),
  }))
  const announcements = computed<Announcement[]>(() => visibleContent.value.announcements)
  const headerLinks = computed<SiteMenuLink[]>(() => visibleContent.value.headerLinks)
  const footerGroups = computed<FooterMenuGroup[]>(() => visibleContent.value.footerGroups)

  return { announcements, headerLinks, footerGroups, pending, error, refresh }
}
