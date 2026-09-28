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
    boutique: '프라이빗 셀렉션', product: 'OZERO 서울 에디션', materialName: 'Cabretta Leather 골프 장갑', color: '컬러', size: '사이즈', quantity: '수량',
    selectSize: '사이즈를 선택해 주세요', add: '쇼핑백에 담기', adding: '담는 중…', soldOut: '품절',
    loading: '프라이빗 셀렉션을 준비하고 있습니다.', unavailable: '상품을 불러오지 못했습니다.',
    unavailableBody: '잠시 후 다시 시도해 주세요.', retry: '다시 시도', failed: '상품을 담지 못했습니다. 다시 시도해 주세요.',
    detail: '서울 챔피언십을 기념해 만든 블랙 Cabretta Leather 골프 장갑입니다. 원하는 사이즈를 선택해 주세요.',
    shipping: '배송비 및 세금은 결제 시 확인하실 수 있습니다.', note: '오른손잡이용 · 왼손 착용',
    front: '전체 모습', backImage: '손등', palm: '손바닥', decrease: '수량 줄이기', increase: '수량 늘리기',
    details: '셀렉션 안내', detailsBody: 'TD-005 · 블랙 Cabretta Leather 골프 장갑. 두께 0.5 mm, 손가락 타공과 신축성 있는 부분, 흡습 손목 패널을 적용했습니다. 사이즈: 22 / 23 / 24 / 25. 크기: 10.4 × 5 × 0.7 in. 무게: 108 g.',
  } : {
    bag: 'Your bag', back: 'Return to your invitation', open: 'Open your private invitation',
    tap: 'Tap the seal to enter.', opened: 'Your invitation is open.',
    boutique: 'THE PRIVATE SELECTION', product: 'OZERO Seoul Edition', materialName: 'Cabretta Leather Golf Glove', color: 'Color', size: 'Size', quantity: 'Quantity',
    selectSize: 'Please select a size', add: 'Add to your bag', adding: 'Adding…', soldOut: 'Sold out',
    loading: 'Preparing your private selection.', unavailable: 'The selection could not be loaded.',
    unavailableBody: 'Please try again in a moment.', retry: 'Try again', failed: 'We could not add this item. Please try again.',
    detail: 'A black Cabretta Leather golf glove created to mark the championship in Seoul. Choose your preferred size below.',
    shipping: 'Shipping and taxes are calculated at checkout.', note: 'For right-handed golfers · worn on the left hand',
    front: 'Full view', backImage: 'Back of hand', palm: 'Palm', decrease: 'Decrease quantity', increase: 'Increase quantity',
    details: 'About the selection', detailsBody: 'TD-005 in black Cabretta Leather. Thin 0.5 mm material with finger perforations, stretch zones and an absorbent wrist panel. Sizes: 22 / 23 / 24 / 25. Dimensions: 10.4 × 5 × 0.7 in. Weight: 108 g.',
  })
  return { language, copy, setLanguage, cart, assets: VIP_ASSETS,
    invitationPath: computed(() => localePath(VIP_CAMPAIGN_PATH)),
    boutiquePath: computed(() => localePath(VIP_BOUTIQUE_PATH)),
  }
}
