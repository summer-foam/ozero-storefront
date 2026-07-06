export interface FAQItem {
  id: string
  question: string
  answer: string
}

export interface FAQCategory {
  slug: string
  title: string
  description: string
  items: FAQItem[]
}

export interface PolicyTableRow {
  name: string
  purpose: string
  category: string
  duration: string
}

export interface PolicySection {
  slug: string
  title: string
  paragraphs: string[]
  bullets?: string[]
  tableRows?: PolicyTableRow[]
}

export interface PolicyPageContent {
  slug: string
  title: string
  eyebrow: string
  description: string
  updatedAt: string
  sections: PolicySection[]
  seo: {
    title: string
    description: string
  }
}

export const faqCategories: FAQCategory[] = [
  {
    slug: 'orders',
    title: 'Orders',
    description: 'Order confirmation, changes, tracking, and checkout support.',
    items: [
      {
        id: 'order-confirmation',
        question: 'How do I know my order went through?',
        answer: 'After checkout, OZERO sends an order confirmation to the email address used at purchase. If you do not see it within a few minutes, check your spam or promotions folder and make sure the email address was entered correctly.',
      },
      {
        id: 'order-change',
        question: 'Can I change or cancel an order after it is placed?',
        answer: 'We begin preparing orders quickly. Contact customer care as soon as possible with your order number. We cannot guarantee changes or cancellations once an order enters processing or ships; if the order has shipped, the Return, Refund, and Cancellation Policy will apply.',
      },
      {
        id: 'order-tracking',
        question: 'Where can I track my order?',
        answer: 'When your order ships, we send tracking details by email. Tracking can take up to 24 hours to show movement after the carrier receives the package.',
      },
    ],
  },
  {
    slug: 'shipping-delivery',
    title: 'Shipping and Delivery',
    description: 'Processing time, delivery windows, service areas, and shipment issues.',
    items: [
      {
        id: 'shipping-time',
        question: 'How long does shipping take?',
        answer: 'Most North America orders are processed within 1-2 business days. Standard delivery is typically 5-10 business days after shipment, depending on destination, carrier capacity, weather, and peak season volume.',
      },
      {
        id: 'shipping-cost',
        question: 'How much does shipping cost?',
        answer: 'Shipping fees are shown at checkout before payment. Promotional free shipping may be available from time to time and will be reflected in the order summary when eligible.',
      },
      {
        id: 'shipping-locations',
        question: 'Where does OZERO ship?',
        answer: 'This storefront is designed for North America customers first. Available shipping destinations are confirmed at checkout based on the delivery address and current carrier coverage.',
      },
      {
        id: 'missing-package',
        question: 'What should I do if my package is missing or damaged?',
        answer: 'Check the tracking details and surrounding delivery area first. If the package is still missing or arrives damaged, contact customer care with your order number, tracking number, and photos if available.',
      },
    ],
  },
  {
    slug: 'returns-refunds',
    title: 'Returns and Refunds',
    description: 'Return window, item condition, refund timing, and exchanges.',
    items: [
      {
        id: 'return-window',
        question: 'What is the return window?',
        answer: 'Eligible items can be returned within 30 days of delivery. Items should be unused, unwashed, and returned with original packaging, tags, and accessories when applicable.',
      },
      {
        id: 'start-return',
        question: 'How do I start a return?',
        answer: 'Contact customer care with your order number and the item you would like to return. We will confirm eligibility and provide the next steps for sending the item back.',
      },
      {
        id: 'refund-timing',
        question: 'When will I receive my refund?',
        answer: 'Refunds are issued to the original payment method after the return is received and inspected. Bank or card processing times may add several business days before the refund appears on your statement.',
      },
      {
        id: 'exchanges',
        question: 'Can I exchange for another size or color?',
        answer: 'The fastest way to get another size or color is to place a new order and return the eligible original item. Direct exchanges may be limited by inventory and fulfillment status.',
      },
    ],
  },
  {
    slug: 'products-sizing-care',
    title: 'Products, Sizing, and Care',
    description: 'Fit guidance, glove features, touchscreen use, and care basics.',
    items: [
      {
        id: 'choose-size',
        question: 'How do I choose the right glove size?',
        answer: 'Use the size guide on product pages and compare your hand measurements with the listed fit notes. If you are between sizes, consider how you plan to use the glove: tighter for dexterity, roomier for layering and warmth.',
      },
      {
        id: 'touchscreen',
        question: 'Do OZERO gloves work with touchscreens?',
        answer: 'Many OZERO styles include touchscreen-compatible fingertips. Touchscreen performance can vary by device, screen protector, weather, and how closely the glove fits your fingertip.',
      },
      {
        id: 'care',
        question: 'How should I clean my gloves?',
        answer: 'Follow the care instructions on the product label. As a general rule, spot clean with mild soap, avoid bleach, and air dry away from direct heat unless the product page states otherwise.',
      },
    ],
  },
  {
    slug: 'payment-account',
    title: 'Payment and Account',
    description: 'Payment methods, checkout safety, account access, and customer support.',
    items: [
      {
        id: 'payment-methods',
        question: 'What payment methods are accepted?',
        answer: 'Available payment methods are shown at checkout. Depending on configuration and region, the storefront may support card payments, PayPal, and other secure payment options.',
      },
      {
        id: 'payment-security',
        question: 'Is checkout secure?',
        answer: 'Checkout is processed through secure payment providers. Do not send card numbers, passwords, or payment credentials through the contact form or email support.',
      },
      {
        id: 'account-required',
        question: 'Do I need an account to order?',
        answer: 'Guest checkout may be available when supported by the storefront. Creating an account can make it easier to review orders, save preferences, and manage future support requests.',
      },
    ],
  },
]

export const policyPages: Record<'shipping' | 'returns' | 'privacy' | 'cookies' | 'accessibility' | 'terms', PolicyPageContent> = {
  shipping: {
    slug: 'shipping',
    title: 'Shipping Policy',
    eyebrow: 'Shipping and Delivery',
    description: 'How OZERO processes orders, estimates delivery timing, and handles shipment questions for North America customers.',
    updatedAt: 'July 1, 2026',
    seo: {
      title: 'Shipping Policy',
      description: 'Review OZERO shipping timelines, processing windows, tracking, delivery locations, and shipment support for North America orders.',
    },
    sections: [
      {
        slug: 'order-processing',
        title: 'Order Processing',
        paragraphs: [
          'Most orders are prepared for shipment within 1-2 business days after payment is confirmed. Orders placed during weekends, holidays, product launches, or high-volume periods may require additional processing time.',
          'If we need to verify order details, confirm address information, or resolve payment authorization, processing may pause until the issue is cleared.',
        ],
      },
      {
        slug: 'delivery-timing',
        title: 'Delivery Timing',
        paragraphs: [
          'Standard delivery for North America orders is typically 5-10 business days after shipment. Delivery estimates are not guarantees and may change because of carrier capacity, severe weather, remote addresses, customs review, or peak season volume.',
          'Available shipping methods and costs are shown at checkout before payment. Promotional free shipping may be offered from time to time and will apply only when the order meets the stated conditions.',
        ],
      },
      {
        slug: 'tracking',
        title: 'Tracking',
        paragraphs: [
          'When an order ships, OZERO sends tracking information to the email address used at checkout. Tracking updates can take up to 24 hours to appear after the carrier receives the package.',
          'If tracking shows delivered but the package is not visible, check nearby delivery areas, household members, building staff, and carrier notices before contacting customer care.',
        ],
      },
      {
        slug: 'delivery-locations',
        title: 'Delivery Locations',
        paragraphs: [
          'This storefront is designed for North America customers first. The checkout flow confirms whether a shipping address is currently supported.',
          'Some addresses, including PO boxes, rural addresses, military addresses, and remote destinations, may have limited carrier options or longer timelines.',
        ],
      },
      {
        slug: 'shipment-issues',
        title: 'Missing, Delayed, or Damaged Packages',
        paragraphs: [
          'If your shipment is delayed, missing, or arrives damaged, contact customer care with your order number and tracking number. For damaged items, photos of the product, packaging, and shipping label help us review the issue faster.',
          'We may work with the carrier to investigate delivery status before a replacement, refund, or other resolution is issued.',
        ],
      },
    ],
  },
  returns: {
    slug: 'returns',
    title: 'Return, Refund, and Cancellation Policy',
    eyebrow: 'Returns, Refunds, and Cancellations',
    description: 'How eligible OZERO items can be returned, inspected, refunded, or canceled before shipment when available.',
    updatedAt: 'July 6, 2026',
    seo: {
      title: 'Return, Refund, and Cancellation Policy',
      description: 'Learn about OZERO return eligibility, cancellation requests, the 30-day return window, item condition requirements, refund timing, and exchange guidance.',
    },
    sections: [
      {
        slug: 'return-window',
        title: 'Return Window',
        paragraphs: [
          'Eligible items may be returned within 30 days of delivery. Return requests made after this period may not be accepted unless required by applicable law.',
          'To start a return, contact customer care with your order number, item name, and reason for return. We will confirm eligibility and provide next steps.',
        ],
      },
      {
        slug: 'eligible-condition',
        title: 'Eligible Item Condition',
        paragraphs: [
          'Returned items should be unused, unwashed, and in resalable condition with original packaging, tags, inserts, and accessories when applicable. All returns are subject to inspection after arrival.',
        ],
        bullets: [
          'Items with heavy wear, odor, stains, damage, missing parts, or altered packaging may be declined.',
          'Final sale, customized, gift card, and hygiene-sensitive items may be excluded when marked as non-returnable.',
          'Proof of purchase is required for all returns.',
        ],
      },
      {
        slug: 'refunds',
        title: 'Refunds',
        paragraphs: [
          'Approved refunds are issued to the original payment method after the returned item is received and inspected. Original shipping fees may not be refundable unless the return is caused by an OZERO fulfillment error.',
          'After a refund is issued, your bank, card issuer, or payment provider may require additional business days before the funds appear in your account.',
        ],
      },
      {
        slug: 'exchanges',
        title: 'Exchanges',
        paragraphs: [
          'Inventory can change quickly, so the fastest way to secure a different size or color is to place a new order and return the eligible original item.',
          'Direct exchanges may be limited by stock, shipping location, and fulfillment status.',
        ],
      },
      {
        slug: 'cancellations',
        title: 'Order Cancellations',
        paragraphs: [
          'Contact customer care as soon as possible if you need to cancel an order. We cannot guarantee cancellation once an order enters processing, is packed, or ships.',
          'If an order has already shipped, it cannot be canceled in transit. You may request a return after delivery if the item is eligible under this policy.',
        ],
      },
      {
        slug: 'damaged-wrong-items',
        title: 'Damaged or Incorrect Items',
        paragraphs: [
          'If an item arrives damaged, defective, or different from what you ordered, contact customer care promptly with your order number and photos of the product, packaging, and shipping label when available.',
          'When an issue is confirmed as an OZERO fulfillment error, we may offer a replacement, refund, or other appropriate resolution according to applicable law and item availability.',
        ],
      },
      {
        slug: 'denied-returns',
        title: 'Denied or Incomplete Returns',
        paragraphs: [
          'If a return does not meet the policy requirements, we may decline the return or contact you for more information. Items sent back without approval or missing required information may take longer to process.',
        ],
      },
      {
        slug: 'consumer-law',
        title: 'Consumer Law Rights',
        paragraphs: [
          'Nothing in this policy limits rights you may have under applicable consumer protection laws. If a required legal right differs from this policy, the legal right applies.',
        ],
      },
    ],
  },
  privacy: {
    slug: 'privacy',
    title: 'Privacy Policy',
    eyebrow: 'Privacy and Data',
    description: 'How OZERO collects, uses, shares, and protects information when customers use the storefront.',
    updatedAt: 'July 6, 2026',
    seo: {
      title: 'Privacy Policy',
      description: 'Read how OZERO handles customer information, order data, analytics, cookies, privacy choices, and customer care requests.',
    },
    sections: [
      {
        slug: 'overview',
        title: 'Overview',
        paragraphs: [
          'This Privacy Policy explains how OZERO may collect, use, disclose, and retain information when you visit the storefront, make a purchase, create an account, contact customer care, or interact with our services.',
          'Our practices may vary based on where you live and the features available in your region. Additional notices may apply to specific programs, payment methods, or promotions.',
        ],
      },
      {
        slug: 'information-collected',
        title: 'Information We Collect',
        paragraphs: [
          'We may collect information you provide directly, including name, email address, shipping address, billing details, phone number, account credentials, order details, support messages, product preferences, reviews, and return information.',
          'We may also collect technical and usage information automatically, such as device type, browser, IP address, approximate location, pages viewed, referring pages, search terms, cart activity, cookie identifiers, and interactions with emails or ads.',
        ],
      },
      {
        slug: 'use-of-information',
        title: 'How We Use Information',
        paragraphs: [
          'We use information to process orders, deliver products, provide customer care, manage accounts, prevent fraud, improve the storefront, personalize shopping experiences, measure marketing performance, and comply with legal obligations.',
        ],
        bullets: [
          'Complete transactions and provide shipment updates.',
          'Respond to questions, returns, refunds, and product support requests.',
          'Improve product selection, site performance, and customer experience.',
          'Send service messages and, where permitted, marketing communications.',
        ],
      },
      {
        slug: 'sharing',
        title: 'How Information Is Shared',
        paragraphs: [
          'We may share information with service providers that help operate the storefront, including payment processors, shipping carriers, fraud prevention vendors, analytics providers, marketing platforms, customer support tools, hosting providers, and professional advisers.',
          'We may also disclose information when required by law, to protect rights and safety, to complete a business transaction, or with your direction or consent.',
        ],
      },
      {
        slug: 'cookies',
        title: 'Cookies and Analytics',
        paragraphs: [
          'The storefront may use cookies, pixels, tags, SDKs, local storage, and similar technologies to remember preferences, keep carts functional, understand site traffic, improve performance, and support advertising measurement where permitted.',
          'Optional analytics and marketing technologies are controlled through the cookie consent banner and privacy preference center. You can also review the Cookie Policy for the current storage inventory and browser-control options.',
        ],
      },
      {
        slug: 'choices',
        title: 'Your Choices',
        paragraphs: [
          'You may request access, correction, deletion, opt out of certain uses, or exercise other privacy rights where available under applicable law. You can also unsubscribe from promotional emails by using the unsubscribe link in those messages.',
          'Use Cookie Preferences or the Do Not Sell or Share control in the footer to manage optional analytics, marketing, targeted advertising, sale, or sharing choices where applicable. If your browser sends a Global Privacy Control signal, we treat it as a request to disable marketing technologies where required by law.',
          'For privacy requests, contact customer care with enough information for us to verify and process your request.',
        ],
      },
      {
        slug: 'retention-security',
        title: 'Retention and Security',
        paragraphs: [
          'We retain information for as long as needed to provide services, complete transactions, resolve disputes, comply with legal obligations, and maintain business records.',
          'We use reasonable administrative, technical, and organizational safeguards designed to protect information. No online service can guarantee absolute security.',
        ],
      },
      {
        slug: 'children-contact',
        title: 'Children and Contact',
        paragraphs: [
          'The storefront is not directed to children under 13, and we do not knowingly collect personal information from children under 13.',
          'If you have questions about this Privacy Policy or your information, contact OZERO customer care through the contact page.',
        ],
      },
    ],
  },
  cookies: {
    slug: 'cookies',
    title: 'Cookie Policy',
    eyebrow: 'Privacy Choices',
    description: 'How OZERO uses cookies, local storage, analytics technologies, and privacy preference controls across the storefront.',
    updatedAt: 'July 6, 2026',
    seo: {
      title: 'Cookie Policy',
      description: 'Review OZERO cookie categories, storage inventory, analytics and marketing consent choices, browser controls, and Do Not Sell or Share options.',
    },
    sections: [
      {
        slug: 'overview',
        title: 'Overview',
        paragraphs: [
          'Cookies, local storage, pixels, tags, SDKs, and similar technologies help the storefront remember choices, keep shopping features working, measure performance, and support marketing where permitted.',
          'You can accept all optional technologies, reject non-essential technologies, or manage categories in the privacy preference center. Strictly necessary technologies remain active because the storefront cannot operate correctly without them.',
        ],
      },
      {
        slug: 'categories',
        title: 'Cookie Categories',
        paragraphs: [
          'Strictly necessary technologies support checkout, cart continuity, security, visitor identification needed for guest cart behavior, and saving your cookie choices.',
          'Preferences technologies remember experience choices such as currency selection and dismissed announcements. Analytics technologies help us understand traffic and improve site performance. Marketing technologies support promotional measurement, remarketing, and non-essential newsletter popup storage.',
        ],
      },
      {
        slug: 'inventory',
        title: 'Current Storefront Inventory',
        paragraphs: [
          'The storefront currently uses the following first-party cookies or browser storage. Future third-party analytics or advertising tags load only after the required consent category is granted and the related measurement ID is configured.',
        ],
        tableRows: [
          { name: 'ozero_cookie_consent', purpose: 'Stores your cookie and privacy preference choices.', category: 'Strictly necessary', duration: 'Up to 180 days' },
          { name: 'ozero_visitor_id', purpose: 'Keeps guest cart and visitor continuity working across storefront sessions.', category: 'Strictly necessary', duration: 'Up to 365 days' },
          { name: 'ozero_cart_v1', purpose: 'Keeps cart items available while shopping and during checkout.', category: 'Strictly necessary', duration: 'Until cleared or cart changes' },
          { name: 'ozero_currency', purpose: 'Remembers a selected display currency when preferences consent is enabled.', category: 'Preferences', duration: 'Up to 365 days' },
          { name: 'ozero:announcement-dismissed', purpose: 'Remembers when a site announcement has been dismissed.', category: 'Preferences', duration: 'Until the announcement changes or storage is cleared' },
          { name: 'newsletter_popup_*', purpose: 'Remembers newsletter popup status, cooldown, subscription, and copied coupon state.', category: 'Marketing', duration: 'Session to 7 days depending on action' },
        ],
      },
      {
        slug: 'choices',
        title: 'Your Choices',
        paragraphs: [
          'You can reopen Cookie Preferences from the footer at any time. Changing preferences affects future collection and script loading. Some third-party scripts that were already loaded may require a page refresh before they are fully inactive.',
          'You can also use browser settings to block or delete cookies. Blocking strictly necessary technologies may prevent cart, checkout, account, or preference features from working correctly.',
        ],
      },
      {
        slug: 'do-not-sell-share',
        title: 'Do Not Sell or Share',
        paragraphs: [
          'Where applicable privacy laws provide a right to opt out of sale, sharing, or targeted advertising, use the Do Not Sell or Share control in the preference center. When enabled, marketing technologies remain disabled.',
          'If your browser sends a Global Privacy Control signal, the storefront treats it as a request to disable marketing technologies where required by applicable law.',
        ],
      },
    ],
  },
  accessibility: {
    slug: 'accessibility',
    title: 'Accessibility Statement',
    eyebrow: 'Inclusive Shopping',
    description: 'OZERO aims to provide a storefront experience that is usable by customers with diverse abilities, devices, and assistive technologies.',
    updatedAt: 'July 6, 2026',
    seo: {
      title: 'Accessibility Statement',
      description: 'Read OZERO accessibility goals, supported practices, known limitations, and how to contact customer care about accessibility barriers.',
    },
    sections: [
      {
        slug: 'commitment',
        title: 'Our Commitment',
        paragraphs: [
          'OZERO is committed to improving storefront accessibility so customers can browse products, manage carts, review policies, and contact support with fewer barriers.',
          'We aim to align with WCAG 2.2 AA where reasonably achievable while continuing to improve content, components, and purchasing flows over time.',
        ],
      },
      {
        slug: 'measures',
        title: 'Accessibility Measures',
        paragraphs: [
          'The storefront uses semantic page structure, keyboard-accessible controls, visible focus states, skip links, descriptive page titles, alt text for meaningful imagery, and development-time accessibility tooling.',
          'Interactive dialogs such as marketing and privacy preference overlays are designed with labeled controls, keyboard support, and focus management patterns.',
        ],
      },
      {
        slug: 'limitations',
        title: 'Known Limitations and Ongoing Work',
        paragraphs: [
          'Some third-party services, payment providers, embedded media, or legacy content may not fully match our preferred accessibility standard. We review these areas as the storefront evolves.',
          'Accessibility is an ongoing process. We prioritize issues that affect core shopping, checkout, account, support, and policy access.',
        ],
      },
      {
        slug: 'feedback',
        title: 'Feedback and Support',
        paragraphs: [
          'If you experience an accessibility barrier, contact OZERO customer care through the contact page. Please include the page URL, device, browser, assistive technology if used, and a brief description of the issue.',
          'We aim to review accessibility feedback within a reasonable timeframe and may follow up for additional details so we can investigate and improve the experience.',
        ],
      },
    ],
  },
  terms: {
    slug: 'terms',
    title: 'Terms of Service',
    eyebrow: 'Storefront Terms',
    description: 'Terms that apply when customers browse, purchase from, or interact with the OZERO storefront.',
    updatedAt: 'July 6, 2026',
    seo: {
      title: 'Terms of Service',
      description: 'Review the terms that apply to OZERO storefront use, accounts, orders, payments, product information, content, and customer responsibilities.',
    },
    sections: [
      {
        slug: 'acceptance',
        title: 'Acceptance of Terms',
        paragraphs: [
          'By accessing or using the OZERO storefront, creating an account, placing an order, or interacting with our services, you agree to these Terms of Service and any policies referenced here.',
          'If you do not agree with these terms, do not use the storefront or place an order.',
        ],
      },
      {
        slug: 'accounts',
        title: 'Accounts',
        paragraphs: [
          'You are responsible for keeping account information accurate and protecting your login credentials. You should notify customer care if you believe your account has been accessed without permission.',
          'We may suspend or restrict account access if we believe the account is being used fraudulently, unlawfully, or in violation of these terms.',
        ],
      },
      {
        slug: 'orders-payments',
        title: 'Orders, Pricing, and Payment',
        paragraphs: [
          'Product availability, pricing, promotions, and shipping options may change without notice. Placing an order is an offer to purchase the items in your cart, and we may decline or cancel an order when necessary.',
          'Payment must be authorized before an order is processed. Taxes, shipping fees, discounts, and other charges are shown at checkout when applicable.',
        ],
      },
      {
        slug: 'shipping-returns',
        title: 'Shipping and Returns',
        paragraphs: [
          'Shipping and delivery are governed by the Shipping Policy. Eligible returns, refunds, and cancellation requests are governed by the Return, Refund, and Cancellation Policy.',
          'Delivery estimates, cancellation availability, return eligibility, and refund timing may vary by address, carrier, payment provider, product condition, and applicable law.',
        ],
      },
      {
        slug: 'product-information',
        title: 'Product Information',
        paragraphs: [
          'We work to present product descriptions, prices, images, sizing information, and availability accurately. Minor differences in color, fit, materials, or packaging may occur because of display settings, production changes, or product updates.',
          'If a product detail is incorrect, we may correct the information, cancel an affected order, or contact you for instructions.',
        ],
      },
      {
        slug: 'site-content',
        title: 'Site Content and Intellectual Property',
        paragraphs: [
          'The storefront, including text, images, graphics, logos, product content, design, software, and other materials, is owned by OZERO or its licensors and is protected by applicable intellectual property laws.',
          'You may use the storefront for personal, non-commercial shopping and support purposes. You may not copy, reproduce, scrape, resell, or misuse storefront content without permission.',
        ],
      },
      {
        slug: 'prohibited-use',
        title: 'Prohibited Use',
        paragraphs: [
          'You agree not to use the storefront for unlawful, fraudulent, abusive, automated, or harmful activity. This includes interfering with site operation, attempting unauthorized access, submitting false information, or reselling products in a way that violates applicable policies.',
        ],
      },
      {
        slug: 'limitations',
        title: 'Disclaimers and Limitation of Liability',
        paragraphs: [
          'The storefront is provided on an as-available basis. To the fullest extent permitted by law, OZERO disclaims warranties not expressly stated and is not responsible for indirect, incidental, special, consequential, or punitive damages arising from storefront use.',
          'Some jurisdictions do not allow certain limitations, so parts of this section may not apply to you.',
        ],
      },
      {
        slug: 'updates-contact',
        title: 'Updates and Contact',
        paragraphs: [
          'We may update these terms from time to time by posting the revised version on the storefront. Continued use of the storefront after updates means you accept the revised terms.',
          'Questions about these terms can be sent through the OZERO contact page.',
        ],
      },
    ],
  },
}
