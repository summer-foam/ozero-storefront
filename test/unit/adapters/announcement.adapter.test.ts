import { describe, it, expect } from 'vitest'
import { mapAnnouncement, mapAnnouncements } from '../../../services/adapters/announcement.adapter'

describe('mapAnnouncement', () => {
  it('maps a broadcast to the announcement shape with an internal CTA', () => {
    const a = mapAnnouncement(
      {
        title: '🎉 Free shipping over HKD 600',
        subText: 'Ends Sunday',
        mainTextColor: '#fff',
        linkUrl: '/collections/sale',
        positionKey: 'Top',
      },
      0,
    )
    expect(a).toEqual({
      id: 'announcement-0',
      text: '🎉 Free shipping over HKD 600',
      subText: 'Ends Sunday',
      textColor: '#fff',
      cta: { to: '/collections/sale', external: false },
    })
  })

  it('falls back to mainText when title is empty and flags external http links', () => {
    const a = mapAnnouncement(
      { title: '', mainText: 'Read our story', linkUrl: 'https://blog.ozero.com/x' },
      2,
    )
    expect(a.text).toBe('Read our story')
    expect(a.cta).toEqual({ to: 'https://blog.ozero.com/x', external: true })
  })

  it('yields a null CTA when there is no link', () => {
    expect(mapAnnouncement({ title: 'Just info' }, 0).cta).toBeNull()
  })
})

describe('mapAnnouncements', () => {
  it('drops empty-text and non-Top items', () => {
    const result = mapAnnouncements([
      { title: 'Keep me', positionKey: 'Top' },
      { title: '', mainText: '', positionKey: 'Top' },
      { title: 'Wrong position', positionKey: 'Footer' },
      { title: 'No position key defaults to keep' },
    ])
    expect(result.map((a) => a.text)).toEqual(['Keep me', 'No position key defaults to keep'])
    expect(result[0].id).toBe('announcement-0')
    expect(result[1].id).toBe('announcement-1')
  })

  it('returns an empty array for undefined input', () => {
    expect(mapAnnouncements(undefined)).toEqual([])
  })
})
