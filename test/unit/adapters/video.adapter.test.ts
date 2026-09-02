import { describe, expect, it } from 'vitest'
import { mapProductVideosPage } from '../../../services/adapters/video.adapter'

describe('mapProductVideosPage', () => {
  it('maps the paged VideoVM response into the stable product video shape', () => {
    const page = mapProductVideosPage({
      videoVMs: [{
        id: 1,
        productId: 10,
        coverImgPC: 'desktop.jpg',
        coverImgWAP: 'mobile.jpg',
        url: 'video.mp4',
        durationSeconds: 12,
        celebrityName: 'Ava',
        celebrityMessage: 'Keep moving',
        pinned: true,
        sort: 0,
        createDate: '2026-01-01',
      }],
      pageCount: 2,
      totalCount: 3,
    })

    expect(page).toEqual({
      videos: [{
        id: '1',
        title: 'Ava',
        coverImage: 'desktop.jpg',
        url: 'video.mp4',
        durationSeconds: 12,
        celebrityName: 'Ava',
        celebrityMessage: 'Keep moving',
        pinned: true,
      }],
      pageCount: 2,
      totalCount: 3,
      hasMore: true,
    })
  })
})
