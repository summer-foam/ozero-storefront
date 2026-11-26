import { createShopifyAdminClient } from '../shopify/admin'
import { resolveAllowedUsdCountriesForRequest } from '../shopify/markets'
import { readBrowsingHistory, updateBrowsingHistory } from '~~/services/shopify/browsing-history'
import { createConfiguredStorefrontGraphqlClient } from '~~/services/shopify/storefront.client'
import { resolveWishlistProducts } from '~~/services/shopify/wishlist-products'
import { createHistoryHandlers } from './routes'

export const historyHandlers = createHistoryHandlers({
  read: id => readBrowsingHistory(id, createShopifyAdminClient(useRuntimeConfig().shopify)),
  update: (id, change) => updateBrowsingHistory(id, change, createShopifyAdminClient(useRuntimeConfig().shopify)),
  products: (ids, context) => resolveWishlistProducts(ids, createConfiguredStorefrontGraphqlClient(useRuntimeConfig().shopify), context),
  allowedCountries: country => resolveAllowedUsdCountriesForRequest(useRuntimeConfig().shopify, country),
})
