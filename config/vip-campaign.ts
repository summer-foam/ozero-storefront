export const VIP_CAMPAIGN_PATH = '/private/aramco-korea'
export const VIP_BOUTIQUE_PATH = VIP_CAMPAIGN_PATH + '/boutique'
export const VIP_TEST_PRODUCT_HANDLE = 'ozero-aramco-korea-test-glove'
export const VIP_LANGUAGE_COOKIE = 'ozero-vvip-language'
export const VIP_ASSETS = '/campaigns/aramco-korea'
export function isVipCampaignPath(path: string): boolean {
  const bare = path.replace(/^\/(?:ja|ko)(?=\/|$)/, '')
  return bare === VIP_CAMPAIGN_PATH || bare.startsWith(VIP_CAMPAIGN_PATH + '/')
}
