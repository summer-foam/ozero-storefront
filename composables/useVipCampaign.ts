import { VIP_ASSETS, VIP_LANGUAGE_COOKIE, VIP_CAMPAIGN_PATH, VIP_BOUTIQUE_PATH } from '~~/config/vip-campaign'
import type { VipLanguage } from '~~/utils/vip-language'
export function useVipCampaign() {
  const { locale } = useI18n()
  const language = computed<VipLanguage>(() => locale.value === 'ko' ? 'ko' : 'en')
  const saved = useCookie<VipLanguage | null>(VIP_LANGUAGE_COOKIE, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
  const localePath = useLocalePath()
  const switchLocalePath = useSwitchLocalePath()
  const cart = useCartStore()
  async function setLanguage(next: VipLanguage) {
    if (cart.checkoutPending || cart.itemActionPending) return
    saved.value = next
    await navigateTo(switchLocalePath(next))
  }
  const copy = computed(() => language.value === 'ko' ? {
    bag: '쇼핑백', back: '초대장으로 돌아가기', open: '프라이빗 초대장 열기',
    tap: '인장을 터치해 초대장을 여세요.', opened: '초대장이 열렸습니다.',
    boutique: '프라이빗 셀렉션', product: '당신을 위한 셀렉션.', color: '컬러', size: '사이즈', quantity: '수량',
    selectSize: '사이즈를 선택해 주세요', add: '쇼핑백에 담기', adding: '담는 중…', soldOut: '품절',
    loading: '프라이빗 셀렉션을 준비하고 있습니다.', unavailable: '상품을 불러오지 못했습니다.',
    unavailableBody: '잠시 후 다시 시도해 주세요.', retry: '다시 시도', failed: '상품을 담지 못했습니다. 다시 시도해 주세요.',
    detail: '오직 이 순간을 위해 준비한 OZERO 블랙 골프 장갑. 원하시는 사이즈를 선택해 주세요.',
    shipping: '배송비 및 세금은 결제 시 확인하실 수 있습니다.', note: '테스트 상품 · 실제 결제 시 US$1 / 개가 청구됩니다.',
    front: '전체 모습', backImage: '손등', palm: '손바닥', decrease: '수량 줄이기', increase: '수량 늘리기',
    details: '셀렉션 안내', detailsBody: '블랙 컬러의 OZERO 골프 장갑입니다. S, M, L은 페이지 테스트를 위한 옵션이며 공식 사이즈 안내가 아닙니다.',
  } : {
    bag: 'Your bag', back: 'Return to your invitation', open: 'Open your private invitation',
    tap: 'Tap the seal to enter.', opened: 'Your invitation is open.',
    boutique: 'THE PRIVATE SELECTION', product: 'A considered selection.', color: 'Color', size: 'Size', quantity: 'Quantity',
    selectSize: 'Please select a size', add: 'Add to your bag', adding: 'Adding…', soldOut: 'Sold out',
    loading: 'Preparing your private selection.', unavailable: 'The selection could not be loaded.',
    unavailableBody: 'Please try again in a moment.', retry: 'Try again', failed: 'We could not add this item. Please try again.',
    detail: 'An OZERO black golf glove, selected for the occasion. Choose your preferred size below.',
    shipping: 'Shipping and taxes are calculated at checkout.', note: 'Test product · a real checkout charges US$1 per item.',
    front: 'Full view', backImage: 'Back of hand', palm: 'Palm', decrease: 'Decrease quantity', increase: 'Increase quantity',
    details: 'About the selection', detailsBody: 'A black OZERO golf glove. S, M and L are test options for this page, rather than an official sizing guide.',
  })
  return { language, copy, setLanguage, cart, assets: VIP_ASSETS,
    invitationPath: computed(() => localePath(VIP_CAMPAIGN_PATH)),
    boutiquePath: computed(() => localePath(VIP_BOUTIQUE_PATH)),
  }
}
