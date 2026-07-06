import type { ConsentCategoryDetails } from '~~/types/consent'

export const CONSENT_VERSION = '2026-07-legal-v1'
export const CONSENT_COOKIE_NAME = 'ozero_cookie_consent'
export const CONSENT_COOKIE_MAX_AGE = 60 * 60 * 24 * 180

export const consentCategoryDetails: ConsentCategoryDetails[] = [
  {
    key: 'necessary',
    title: 'Strictly necessary',
    description: 'Required for core storefront features such as checkout, cart continuity, security, and saving your cookie choices.',
    required: true,
  },
  {
    key: 'preferences',
    title: 'Preferences',
    description: 'Remember choices that improve your experience, such as currency selection and dismissed announcements.',
    required: false,
  },
  {
    key: 'analytics',
    title: 'Analytics',
    description: 'Help us understand storefront traffic, product engagement, and site performance so we can improve the experience.',
    required: false,
  },
  {
    key: 'marketing',
    title: 'Marketing',
    description: 'Support promotional measurement, advertising, remarketing, and non-essential newsletter popup storage.',
    required: false,
  },
]
