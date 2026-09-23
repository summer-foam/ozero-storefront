export async function useVipProduct() {
  const config = useRuntimeConfig()
  const market = useStorefrontMarket()
  const { fetchBySlug } = useProductDetail()
  return await useAsyncData(
    () => market.cacheKey('vip-product', String(config.public.vipProductHandle)),
    () => fetchBySlug(String(config.public.vipProductHandle)),
    { watch: [market.countryCode, market.language] },
  )
}
