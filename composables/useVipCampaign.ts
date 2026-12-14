import { VIP_ASSETS, VIP_CAMPAIGN_PATH, VIP_BOUTIQUE_PATH } from '~~/config/vip-campaign'
export function useVipCampaign() {
  const localePath = useLocalePath()
  const cart = useCartStore()
  const copy = computed(() => ({
    bag: '购物袋', back: '返回邀请函', open: '打开专属邀请函',
    tap: '轻触印章，开启邀请。', opened: '邀请函已开启。',
    boutique: '专属甄选', product: 'OZERO Shenzhen 限定款', materialName: '超细纤维高尔夫手套', color: '颜色', size: '尺码', quantity: '数量',
    selectColor: '请选择颜色', selectSize: '请选择尺码', add: '加入购物袋', adding: '正在加入…', soldOut: '已售罄',
    loading: '正在为您准备专属甄选。', unavailable: '商品加载失败',
    unavailableBody: '请稍后重试。', retry: '重试', failed: '未能加入购物袋，请重试。',
    detail: '为纪念 Shenzhen 锦标赛而打造的黑色超细纤维高尔夫手套。请在下方选择适合您的尺码。',
    shipping: '运费及税费将在结账时计算。', note: '适合右手持杆者 · 左手佩戴',
    front: '整体展示', backImage: '手背', palm: '掌心', decrease: '减少数量', increase: '增加数量',
    details: '商品详情', detailsBody: 'TD-005 黑色超细纤维高尔夫手套。材质厚度 0.5 毫米，配有手指透气孔、弹力区域及吸湿腕部衬垫。尺码：22 / 23 / 24 / 25。尺寸：10.4 × 5 × 0.7 英寸。重量：108 克。',
  }))
  return { copy, cart, assets: VIP_ASSETS,
    invitationPath: computed(() => localePath(VIP_CAMPAIGN_PATH, 'en')),
    boutiquePath: computed(() => localePath(VIP_BOUTIQUE_PATH, 'en')),
  }
}
