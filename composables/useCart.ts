export function useCart() {
  const cartStore = useCartStore()

  return {
    cartStore
  }
}
