import { VIP_ASSETS, VIP_CAMPAIGN_PATH, VIP_BOUTIQUE_PATH } from '~~/config/vip-campaign'
export function useVipCampaign() {
  const localePath = useLocalePath()
  const cart = useCartStore()
  const copy = computed(() => ({
    bag: 'Your bag', back: 'Return to your invitation', open: 'Open your private invitation',
    tap: 'Tap the seal to enter.', opened: 'Your invitation is open.',
    boutique: 'THE PRIVATE SELECTION', product: 'OZERO Shenzhen Edition', materialName: 'Microfiber Golf Glove', color: 'Color', size: 'Size', quantity: 'Quantity',
    selectSize: 'Please select a size', add: 'Add to your bag', adding: 'Adding…', soldOut: 'Sold out',
    loading: 'Preparing your private selection.', unavailable: 'The selection could not be loaded.',
    unavailableBody: 'Please try again in a moment.', retry: 'Try again', failed: 'We could not add this item. Please try again.',
    detail: 'A black Microfiber golf glove created to mark the championship in Shenzhen. Choose your preferred size below.',
    shipping: 'Shipping and taxes are calculated at checkout.', note: 'For right-handed golfers · worn on the left hand',
    front: 'Full view', backImage: 'Back of hand', palm: 'Palm', decrease: 'Decrease quantity', increase: 'Increase quantity',
    details: 'About the selection', detailsBody: 'TD-005 in black Microfiber. Thin 0.5 mm material with finger perforations, stretch zones and an absorbent wrist panel. Sizes: 22 / 23 / 24 / 25. Dimensions: 10.4 × 5 × 0.7 in. Weight: 108 g.',
  }))
  return { copy, cart, assets: VIP_ASSETS,
    invitationPath: computed(() => localePath(VIP_CAMPAIGN_PATH, 'en')),
    boutiquePath: computed(() => localePath(VIP_BOUTIQUE_PATH, 'en')),
  }
}
