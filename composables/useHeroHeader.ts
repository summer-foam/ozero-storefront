export function useHeroHeader() {
  const isHeroPage = useState('isHeroPage', () => false)
  onMounted(() => { isHeroPage.value = true })
  onUnmounted(() => { isHeroPage.value = false })
  return { isHeroPage }
}
