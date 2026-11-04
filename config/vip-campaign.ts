export const VIP_CAMPAIGN_PATH = '/private/aramco-shenzhen'
export const VIP_BOUTIQUE_PATH = VIP_CAMPAIGN_PATH + '/boutique'
export const VIP_PRODUCT_HANDLE = 'ozero-td-005-private-golf-glove'
export const VIP_PRIVATE_PRODUCT_HANDLES = [VIP_PRODUCT_HANDLE, 'ozero-aramco-shenzhen-test-glove'] as const
export const VIP_ASSETS = '/campaigns/aramco-shenzhen'
export function isVipCampaignPath(path: string): boolean {
  const bare = path.replace(/^\/(?:ja|ko)(?=\/|$)/, '')
  return bare === VIP_CAMPAIGN_PATH || bare.startsWith(VIP_CAMPAIGN_PATH + '/')
}
