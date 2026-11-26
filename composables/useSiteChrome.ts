import type { Announcement } from '~~/types/announcement'
import type { FooterMenuGroup, SiteMenuLink } from '~~/types/navigation'
import type { NewsletterPromotionConfig } from '~~/types/newsletter'
import type { FooterSocialLink } from '~~/types/social'
import { FOOTER_SOCIAL_LINKS } from '~~/config/social-links'
import { disabledNewsletterPromotion } from '~~/services/adapters/shopify-newsletter-promotion.adapter'
import { getShopifySiteChrome } from '~~/services/api/shopify-content'
import { getSiteChromeFallback } from '~~/services/mock/site-chrome.mock'
import { filterBlogContent } from '~~/utils/blog-visibility'

export async function useSiteChrome() {
  const storefront = useStorefrontMarket()
  const fallback = getSiteChromeFallback()
  const defaultSocialLinks: FooterSocialLink[] = [...FOOTER_SOCIAL_LINKS]
  const defaultPromotion = disabledNewsletterPromotion()
  const sharedPromotion = useState<NewsletterPromotionConfig>('storefront-newsletter-promotion', () => disabledNewsletterPromotion())
  const sharedHasPublishedBlog = useState<boolean>('storefront-has-published-blog', () => false)
  const sharedShopId = useState<string>('storefront-shopify-shop-id', () => '')
  const useMock = Boolean(useRuntimeConfig().public.useMock)
  const { data, pending, error, refresh } = await useAsyncData(
    () => storefront.cacheKey('site-chrome'),
    async () => {
      if (useMock) {
        return {
          ...fallback,
          socialLinks: defaultSocialLinks,
          newsletterPromotion: defaultPromotion,
          hasPublishedBlog: false,
          shopId: '',
        }
      }
      const content = await getShopifySiteChrome({ country: storefront.countryCode.value, language: storefront.language.value })
      return {
        announcements: content?.announcements.length ? content.announcements : fallback.announcements,
        headerLinks: content?.headerLinks.length ? content.headerLinks : fallback.headerLinks,
        footerGroups: content?.footerGroups.length ? content.footerGroups : fallback.footerGroups,
        socialLinks: content?.socialLinks?.length ? content.socialLinks : defaultSocialLinks,
        newsletterPromotion: content?.newsletterPromotion ?? defaultPromotion,
        hasPublishedBlog: Boolean(content?.hasPublishedBlog),
        shopId: content?.shopId ?? '',
      }
    },
    { watch: [storefront.market] },
  )

  const hasPublishedBlog = computed(() => Boolean(data.value?.hasPublishedBlog))
  const newsletterPromotion = computed<NewsletterPromotionConfig>(() => data.value?.newsletterPromotion ?? defaultPromotion)

  watchEffect(() => {
    sharedPromotion.value = newsletterPromotion.value
    sharedHasPublishedBlog.value = hasPublishedBlog.value
    if (data.value?.shopId) sharedShopId.value = data.value.shopId
  })

  const visibleContent = computed(() => filterBlogContent(data.value ?? fallback, hasPublishedBlog.value))
  const announcements = computed<Announcement[]>(() => visibleContent.value.announcements)
  const headerLinks = computed<SiteMenuLink[]>(() => visibleContent.value.headerLinks)
  const footerGroups = computed<FooterMenuGroup[]>(() => visibleContent.value.footerGroups)
  const socialLinks = computed<FooterSocialLink[]>(() =>
    data.value?.socialLinks?.length ? data.value.socialLinks : defaultSocialLinks,
  )

  return {
    announcements,
    headerLinks,
    footerGroups,
    socialLinks,
    newsletterPromotion,
    hasPublishedBlog,
    pending,
    error,
    refresh,
  }
}
