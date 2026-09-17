import {
  CAPTCHA_PROVIDER_DEFINITIONS,
  resolveCaptchaProviderPair,
} from '../../scripts/deploy/captcha-providers.mjs'
import { useRuntimeConfig } from 'nitropack/runtime'

type CaptchaRuntimeConfig = Record<string, unknown> & {
  public: Readonly<Record<string, unknown>>
}

export function assertCaptchaProviderRuntimeParity(
  config: CaptchaRuntimeConfig,
  environment: Record<string, string | undefined> = process.env,
) {
  for (const definition of CAPTCHA_PROVIDER_DEFINITIONS) {
    const configuredValue = resolveCaptchaProviderPair({
      privateName: definition.key,
      privateValue: config[definition.key],
      publicName: `public.${definition.key}`,
      publicValue: config.public[definition.key],
    })
    const privateOverride = environment[definition.privateName]
    const publicOverride = environment[definition.publicName]
    const hasRuntimeOverride = privateOverride !== undefined || publicOverride !== undefined
    if (!hasRuntimeOverride) continue

    const runtimeValue = resolveCaptchaProviderPair({
      privateName: definition.privateName,
      privateValue: privateOverride,
      publicName: definition.publicName,
      publicValue: publicOverride,
    })
    if (configuredValue !== runtimeValue) {
      throw new Error(
        `${definition.key} runtime config does not match the resolved ${definition.privateName}/${definition.publicName} value`,
      )
    }
  }
}

export default defineNitroPlugin(() => {
  assertCaptchaProviderRuntimeParity(useRuntimeConfig() as CaptchaRuntimeConfig)
})
