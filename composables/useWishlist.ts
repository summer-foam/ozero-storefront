export function useWishlist() {
  const store = useWishlistStore()
  const { t } = useI18n()
  const enabled = !useRuntimeConfig().public.useMock
  const errorMessage = computed(() => store.error ? t(`commerce.wishlist.${store.error}`) : '')
  onMounted(() => { if (enabled) void store.initialize() })
  return { store, errorMessage }
}
