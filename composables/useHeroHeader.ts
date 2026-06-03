const isHeroPage = ref(false)

export function useHeroHeader() {
  onMounted(() => { isHeroPage.value = true })
  onUnmounted(() => { isHeroPage.value = false })
  return { isHeroPage }
}
