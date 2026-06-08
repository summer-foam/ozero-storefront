/**
 * Generates the 1200x630 social share image (public/og-image.jpg).
 *
 * Premium dark card: subtle gradient background, the OZERO wordmark (real
 * vector paths from public/logo/logo-w.svg) centred, and a tagline beneath.
 * Re-run with `node scripts/generate-og-image.mjs` whenever branding changes.
 */
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const require = createRequire(import.meta.url)
// sharp ships with @nuxt/image rather than as a root dependency.
const sharp = require(
  require.resolve('sharp', { paths: [require.resolve('@nuxt/image')] })
)

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const W = 1200
const H = 630

// Wordmark native viewBox is 90 x 32. Scale it to ~560px wide and centre it,
// sitting slightly above the vertical centre to leave room for the tagline.
const markW = 560
const scale = markW / 90
const markH = 32 * scale
const markX = (W - markW) / 2
const markY = (H - markH) / 2 - 34

const wordmark = `
  <polygon points="21.29 12.04 31.32 12.04 21.29 19.49 21.29 23.04 36.51 23.04 36.51 19.88 26.07 19.88 36.51 12.13 36.51 8.88 21.29 8.88 21.29 12.04"/>
  <path d="M79.63,8.37h-2.27c-4.2,0-7.62,3.42-7.62,7.62s3.42,7.62,7.62,7.62h2.27c4.2,0,7.62-3.42,7.62-7.62s-3.42-7.62-7.62-7.62ZM83.56,16.06c0,2.17-1.76,3.94-3.94,3.94h-2.25c-2.17,0-3.94-1.76-3.94-3.94v-.13c0-2.17,1.76-3.94,3.94-3.94h2.25c2.17,0,3.94,1.76,3.94,3.94v.13Z"/>
  <path d="M12.64,8.39h-2.27c-4.2,0-7.62,3.42-7.62,7.62s3.42,7.62,7.62,7.62h2.27c4.2,0,7.62-3.42,7.62-7.62s-3.42-7.62-7.62-7.62ZM16.57,16.06c0,2.17-1.76,3.94-3.94,3.94h-2.25c-2.17,0-3.94-1.76-3.94-3.94v-.13c0-2.17,1.76-3.94,3.94-3.94h2.25c2.17,0,3.94,1.76,3.94,3.94v.13Z"/>
  <polygon points="41.65 8.88 37.86 8.88 37.86 23.04 39.76 23.04 41.65 23.04 52.56 23.04 52.56 19.88 41.65 19.88 41.65 17.54 51.76 17.54 51.76 14.38 41.65 14.38 41.65 12.04 52.56 12.04 52.56 8.88 41.65 8.88 41.65 8.88"/>
  <path d="M69.1,13.21c0-2.39-1.94-4.33-4.33-4.33h-10.89v3.16h.02v11h3.79v-5.5h3.68l4.09,5.5h4.64l-4.54-5.58c2.01-.38,3.53-2.14,3.53-4.25ZM57.69,12.04h7.08c.65,0,1.17.52,1.17,1.17s-.52,1.17-1.17,1.17h-7.08v-2.34Z"/>
`

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#16171a"/>
      <stop offset="55%" stop-color="#0a0a0b"/>
      <stop offset="100%" stop-color="#000000"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="42%" r="55%">
      <stop offset="0%" stop-color="#2a2c31" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="#2a2c31" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  <rect x="24" y="24" width="${W - 48}" height="${H - 48}" rx="18"
        fill="none" stroke="#ffffff" stroke-opacity="0.10" stroke-width="2"/>

  <g transform="translate(${markX} ${markY}) scale(${scale})" fill="#ffffff">
    ${wordmark}
  </g>

  <text x="${W / 2}" y="${markY + markH + 70}" text-anchor="middle"
        font-family="Arial, Helvetica, sans-serif" font-size="32"
        letter-spacing="6" fill="#c7c9cf" font-weight="500">
    ENGINEERED FOR EVERY ELEMENT
  </text>
</svg>`

const out = resolve(root, 'public/og-image.jpg')

await sharp(Buffer.from(svg))
  .jpeg({ quality: 90, mozjpeg: true })
  .toFile(out)

console.log(`Wrote ${out} (${W}x${H})`)
