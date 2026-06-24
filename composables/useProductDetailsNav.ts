import type { InjectionKey } from 'vue'

export interface ProductDetailsNav {
  /** Open accordion item value (its feature index as a string), or undefined when closed. */
  openValue: string | undefined
  /** Open the accordion item for feature `index` and scroll the section into view. */
  open: (index: number) => void
  /** The accordion section registers its root element as the scroll target. */
  registerAnchor: (el: HTMLElement | null) => void
}

export const ProductDetailsNavKey: InjectionKey<ProductDetailsNav> = Symbol('product-details-nav')

export function useProductDetailsNav(): ProductDetailsNav {
  const openValue = ref<string | undefined>(undefined)
  let anchor: HTMLElement | null = null

  function registerAnchor(el: HTMLElement | null) {
    anchor = el
  }

  function open(index: number) {
    openValue.value = String(index)
    anchor?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return reactive({ openValue, open, registerAnchor }) as ProductDetailsNav
}
