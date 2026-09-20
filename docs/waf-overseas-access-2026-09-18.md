# Overseas storefront WAF adjustment — 2026-09-18

## Scope and deployment

Cloudflare zone `ozero.com`, custom ruleset `daf82f294b974c6085c37f6788839c0e`, updated from version 13 to 14. Production storefront hosts are exactly `ozero.com` and `www.ozero.com`. The user required a maximum of **4000 characters per expression**. There are still five rules (four enabled); no regex or paid-plan fields were introduced.

Before this update, the user disabled the ASN challenge rule and removed an obsolete host exception from the machine-endpoint rule. Both changes were preserved. Disabling the ASN rule applies zone-wide, including other subdomains; the subsequent expression edits below only change storefront behavior.

| Rule | Current expression length | Result |
| --- | ---: | --- |
| Machine endpoints / Skip | 3510 | Unchanged from version 13; existing webhook and health exceptions retained |
| Illegal access / Block | 3904 | Original expression on other hosts; storefront blocks explicit scanner UA signatures, excluding Cloudflare-verified bots |
| ASN / Interactive challenge | 3998 | Remains disabled by user; original ASN list retained |
| Suspicious access / Managed challenge | 2641 | Original expression excludes the two storefront hosts |
| Suspicious access / JS challenge | 3583 | Original expression excludes the two storefront hosts |

The storefront scanner list uses case-insensitive substring checks for `sqlmap`, `masscan`, `zgrab`, `nikto`, `nessus`, `openvas`, `acunetix`, `wpscan`, `dirbuster`, and `metasploit`. UA signatures are not comprehensive attack detection: an attacker can change their UA. No blanket security Skip rule was added. The machine-endpoint Skip rule still executes first with its existing exclusions.

The old Block expression included `cf.client.bot`, which blocked verified crawlers; the storefront branch no longer does so. The old challenge expressions could match ordinary Mac UAs containing `10_15`, browser headers, API methods and headless clients. These two heuristic challenge rules no longer apply to the storefront. Their original behavior on other hosts remains intact.

Bot Fight Mode remains enabled (read back after deployment). DDoS, managed-rule deployments, security level, Browser Integrity Check, Turnstile, redirect rules and origin configuration were not modified. This is not a guarantee that all automation or Lighthouse traffic will pass other security layers.

## Verification

- Cloudflare accepted the update without errors. A fresh GET matched all submitted rule fields, IDs, order, expressions and enabled states; five rules, all expressions below 4000 characters.
- Clean isolated browser: `/`, `/login`, `/robots.txt` returned 200; `/api/shopify/wishlist` returned unauthenticated 401 JSON; `/api/shopify/restock/config` returned 200 JSON. None had a `cf-mitigated` challenge header.
- Public read-only request with `sqlmap` UA returned 403. No attack payload was sent.
- Public GET to `https://www.ozero.com/` with a modern Mac UA returned the expected 301 to `https://ozero.com/`.
- These are point-in-time smoke tests, not a full Lighthouse run, customer login/checkout acceptance, or a representative overseas traffic study. No customer mutation, login, order or payment was performed.

## Backup and rollback

Local, gitignored full snapshots:

- `.data/waf-ozero-com-before-20260918-disabled.json` — version 13, including the user's disabled ASN rule.
- `.data/waf-ozero-com-after-20260918.json` — verified version 14.

For rollback, first reread the current ruleset and check for later operator changes. Restore only the Block, Managed challenge and JS challenge expressions from the version-13 snapshot as needed; keep ASN disabled unless explicitly authorized otherwise. Do not blindly replace later changes or disable all WAF protection. The snapshots contain rule configuration, not API credentials.

Observe Security Events by host, action and rule ID, especially login, cart, account APIs and verified crawlers. If Lighthouse remains blocked, identify the actual event source first; Bot Fight Mode was intentionally left unchanged.

Cloudflare reference: [ruleset replacement semantics](https://developers.cloudflare.com/ruleset-engine/rulesets-api/update/).
