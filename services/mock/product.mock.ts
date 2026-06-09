// TODO(backend): 占位 mock。后端接通后删除本文件,改由 services/api/product.ts 取数。
/* eslint-disable @typescript-eslint/no-explicit-any */
const IMG = (id: string) => `https://images.unsplash.com/${id}?w=900&q=80&fit=crop&auto=format`

const RAW_PRODUCTS: Record<string, any> = {
  'thermal-pro-glove': {
    id: 101,
    keyName: 'thermal-pro-glove',
    productName: 'Thermal Pro Glove',
    subTitle: '恒温防风 · 触屏指尖 · 日常通勤之选',
    coverImage: IMG('photo-1675652807734-fdfbfea4fc4e'),
    galleryImages: [
      IMG('photo-1675652807734-fdfbfea4fc4e'),
      IMG('photo-1517212822456-e33c70f5b6c3'),
      IMG('photo-1516659654920-14d41d924383'),
      IMG('photo-1544817286-df012b241a01'),
    ],
    sellingPrice: 380,
    currencyName: 'HKD',
    description: '采用恒温绝缘内里与防风外壳,指尖导电纱线支持触屏操作,掌心硅胶纹理提供稳定抓握。专为冬季通勤与户外活动设计。',
    colorOptions: [
      { id: 'black', name: 'Black', swatchColor: '#1a1a1a', image: IMG('photo-1675652807734-fdfbfea4fc4e') },
      { id: 'grey', name: 'Storm Grey', swatchColor: '#9a9a9a', image: IMG('photo-1516659654920-14d41d924383') },
      { id: 'orange', name: 'Signal Orange', swatchColor: '#FFA300', image: IMG('photo-1544817286-df012b241a01') },
    ],
    sizeOptions: [
      { id: 's', label: 'S' },
      { id: 'm', label: 'M' },
      { id: 'l', label: 'L' },
      { id: 'xl', label: 'XL' },
    ],
    skuList: [
      { skuId: 'tp-black-s', colorId: 'black', sizeId: 's', price: 380, stock: 5 },
      { skuId: 'tp-black-m', colorId: 'black', sizeId: 'm', price: 380, stock: 8 },
      { skuId: 'tp-black-l', colorId: 'black', sizeId: 'l', price: 380, stock: 0 },
      { skuId: 'tp-black-xl', colorId: 'black', sizeId: 'xl', price: 400, stock: 3 },
      { skuId: 'tp-grey-s', colorId: 'grey', sizeId: 's', price: 380, stock: 4 },
      { skuId: 'tp-grey-m', colorId: 'grey', sizeId: 'm', price: 380, stock: 6 },
      { skuId: 'tp-grey-l', colorId: 'grey', sizeId: 'l', price: 380, stock: 2 },
      { skuId: 'tp-grey-xl', colorId: 'grey', sizeId: 'xl', price: 400, stock: 0 },
      { skuId: 'tp-orange-s', colorId: 'orange', sizeId: 's', price: 420, stock: 3 },
      { skuId: 'tp-orange-m', colorId: 'orange', sizeId: 'm', price: 420, stock: 5 },
      { skuId: 'tp-orange-l', colorId: 'orange', sizeId: 'l', price: 420, stock: 1 },
      { skuId: 'tp-orange-xl', colorId: 'orange', sizeId: 'xl', price: 440, stock: 0 },
    ],
    featureList: [
      { icon: 'i-lucide-thermometer', title: '恒温保暖', desc: '绝缘内里锁住手部温度' },
      { icon: 'i-lucide-grip', title: '硅胶防滑', desc: '掌心纹理稳定抓握' },
      { icon: 'i-lucide-smartphone', title: '触屏指尖', desc: '导电纱线无需脱手操作' },
      { icon: 'i-lucide-wind', title: '防风泼水', desc: '外壳抵御风与小雨' },
    ],
    specGroups: [
      {
        title: '材料 & 保养',
        specs: [
          { label: '外壳', value: '防风尼龙' },
          { label: '内里', value: '恒温绝缘绒' },
          { label: '保养', value: '30°C 手洗,阴干' },
        ],
      },
      {
        title: '技术规格',
        specs: [
          { label: '保暖等级', value: 'Level 3 / 5' },
          { label: '触屏', value: '拇指 + 食指' },
          { label: '防水', value: 'DWR 拒水涂层' },
        ],
      },
      {
        title: '版型说明',
        specs: [
          { label: '版型', value: '贴合修身' },
          { label: '建议', value: '介于两码间选大码' },
        ],
      },
    ],
    rating: { average: 4.8, count: 126 },
  },
}

const DEFAULT_SLUG = 'thermal-pro-glove'

// TODO(backend): 替换为真实接口取数。当前返回 raw 形态,交给 adapter 映射。
export function fetchRawProduct(slug: string): any {
  // TODO(backend): 未知 slug 回退到默认商品占位;真实接口应返回 404/抛错。
  return RAW_PRODUCTS[slug] ?? { ...RAW_PRODUCTS[DEFAULT_SLUG], keyName: slug }
}

// TODO(backend): 相关商品占位,Phase 2 改 GetBestSellersProducts。
export function fetchRawRelatedProducts(): any[] {
  return [
    { id: 201, keyName: 'touchscreen-running-gloves', productName: 'Touchscreen Running Gloves', coverImage: IMG('photo-1517212822456-e33c70f5b6c3'), sellingPrice: 320, currencyName: 'HKD' },
    { id: 202, keyName: 'insulated-ski-gloves', productName: 'Insulated Ski Gloves', coverImage: IMG('photo-1739606944845-2f668669bf83'), sellingPrice: 580, currencyName: 'HKD' },
    { id: 203, keyName: 'liner-gloves', productName: 'Liner Gloves', coverImage: IMG('photo-1516659654920-14d41d924383'), sellingPrice: 220, currencyName: 'HKD' },
    { id: 204, keyName: 'work-grip-gloves', productName: 'Work Grip Gloves', coverImage: IMG('photo-1544817286-df012b241a01'), sellingPrice: 280, currencyName: 'HKD' },
  ]
}
