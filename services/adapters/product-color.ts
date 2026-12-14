// Fallbacks for catalog options without a Shopify-configured swatch.
// Match the canonical option name so translations cannot change the colour.
const COLOR_SWATCHES: Record<string, string> = {
  black: '#1a1a1a', '黑色': '#1a1a1a',
  white: '#ffffff', '白色': '#ffffff',
  'off white': '#f5f1e8', '米白色': '#f5f1e8',
  gray: '#808080', grey: '#808080', '灰色': '#808080',
  'dark gray': '#454545', 'dark grey': '#454545', 'light gray': '#c4c4c4', 'light grey': '#c4c4c4',
  silver: '#c0c0c0', gold: '#d4af37',
  'black gray': '#454545', '黑灰色': '#454545',
  charcoal: '#374151', stone: '#d6d3d1',
  sand: '#d2b48c', tan: '#c4a484', cream: '#efe9dd',
  beige: '#e5d5b8', '米色': '#e5d5b8',
  khaki: '#b6a77a', ivory: '#fffff0', camel: '#bd9061', taupe: '#8b7970',
  apricot: '#f0c59a', '杏色': '#f0c59a',
  navy: '#1e3a5f', '藏青色': '#1e3a5f',
  blue: '#315b8a', '蓝色': '#315b8a', '藍色': '#315b8a',
  'light blue': '#add8e6', '浅蓝色': '#add8e6', '淺藍色': '#add8e6',
  green: '#38734b', '绿色': '#38734b', '綠色': '#38734b',
  'light green': '#90c978', '浅绿色': '#90c978', '淺綠色': '#90c978',
  olive: '#5b6236', forest: '#274029',
  teal: '#008080', cyan: '#00bcd4', mint: '#a6dfc6',
  brown: '#704f38', '棕色': '#704f38',
  coffee: '#6f4e37', '咖啡色': '#6f4e37',
  red: '#c53030', '红色': '#c53030', '紅色': '#c53030',
  burgundy: '#800020', '酒红色': '#800020', '酒紅色': '#800020',
  wine: '#722f37', rose: '#c87386',
  rust: '#9a3b1b',
  yellow: '#f2c230', '黄色': '#f2c230', '黃色': '#f2c230',
  'neon yellow': '#e6ff00', 'fluorescent yellow': '#e6ff00',
  orange: '#ed8936', '橙色': '#ed8936',
  pink: '#ed9bb5', '粉色': '#ed9bb5',
  purple: '#8055a3', '紫色': '#8055a3',
  lavender: '#b9a2dc',
  'light purple': '#c4a5de', '浅紫色': '#c4a5de', '淺紫色': '#c4a5de',
  magenta: '#c43583', '紫红色': '#c43583', '紫紅色': '#c43583',
  transparent: 'transparent', '透明': 'transparent',
}

export function productColorSwatch(name: string): string | undefined {
  const normalized = name.trim().toLowerCase().replace(/[-_\s]+/g, ' ')
  if (/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(normalized)) return normalized
  return Object.hasOwn(COLOR_SWATCHES, normalized) ? COLOR_SWATCHES[normalized] : undefined
}
