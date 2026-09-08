import type { HomeEditorial, HomeTrustItem } from '~~/types/cms-section'

const editorial: HomeEditorial = {
  eyebrow: 'The OZERO Philosophy',
  title: 'Grip the World.\nFeel Everything.',
  body: 'We design every glove from first principles — analysing how heat, moisture, and movement interact, so your hands perform exactly when you need them to.',
  cta: {
    label: 'Read More',
    to: '/about',
    ariaLabel: 'Read more about the OZERO philosophy',
  },
  imageAlt: 'OZERO editorial lifestyle image',
  imageSrc: 'https://images.unsplash.com/photo-1480358074177-c2f76f7e00d3?w=800&q=80&fit=crop&auto=format',
}

const trustItems: HomeTrustItem[] = [
  { id: 'shipping', text: 'Free Shipping on orders USD 100+', icon: 'i-lucide-truck' },
  { id: 'returns', text: 'Free Returns', icon: 'i-lucide-rotate-ccw' },
  { id: 'reviews', text: '4.8 from 3,200+ reviews', icon: 'i-lucide-star' },
]

export function getHomeContentFallback(): { editorial: HomeEditorial, trustItems: HomeTrustItem[] } {
  return {
    editorial: { ...editorial, cta: { ...editorial.cta } },
    trustItems: trustItems.map(item => ({ ...item })),
  }
}
