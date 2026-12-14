import { describe, expect, it } from 'vitest'
import { productGalleryImages } from '../../../utils/product-gallery'

const product = {
  image: '/main.jpg',
  images: ['/general.jpg', '/main.jpg', '/general.jpg'],
  galleryImagesByColor: { Red: ['/red.jpg', '/general.jpg', '/general.jpg'] },
  detailImages: [{ url: '/detail.jpg', alt: 'Specifications' }],
}

describe('PDP gallery images', () => {
  it('puts the product hero first in the deduplicated general gallery until a colour is selected', () => {
    expect(productGalleryImages(product, '', '/red.jpg')).toEqual(['/main.jpg', '/general.jpg'])
    expect(productGalleryImages(product, 'Red', '/red.jpg')).toEqual(['/red.jpg', '/general.jpg'])
    expect(productGalleryImages(product, 'Red', '/red-m.jpg')).toEqual(['/red-m.jpg', '/red.jpg', '/general.jpg'])
  })

  it('falls back to the general gallery and keeps detail images out of the lead position', () => {
    expect(productGalleryImages(product, 'Green', '/green.jpg')).toEqual(['/green.jpg', '/general.jpg', '/main.jpg'])
    expect(productGalleryImages(product, 'Red', '/detail.jpg')).toEqual(['/red.jpg', '/general.jpg'])
    expect(productGalleryImages({ ...product, image: '/detail.jpg' }, '', '')).toEqual(['/general.jpg', '/main.jpg'])
  })
})
