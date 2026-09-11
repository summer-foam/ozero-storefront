import { useRuntimeConfig } from 'nitropack/runtime'
import { createShopifyAdminClient } from '../shopify/admin'
import { assertEmailChangeSender, createAccountMailTransport } from '../account-mail/transport'
import { accountEmailConfig, accountEmailStore } from './config'
import { createEmailChangeService } from './service'
import { createEmailCustomerGateway } from './customer'
import { markCustomerSessionsRevoked } from './revocation'

export function accountEmailService() {
  const config = accountEmailConfig()
  assertEmailChangeSender(config)
  return createEmailChangeService({
    store: accountEmailStore(), secret: config.secret, mail: createAccountMailTransport(config),
    customers: createEmailCustomerGateway(createShopifyAdminClient(useRuntimeConfig().shopify)),
    revoke: markCustomerSessionsRevoked,
  })
}
