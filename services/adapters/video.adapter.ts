import type { ProductVideo, ProductVideoPage } from '~~/types/product'

export interface RawProductVideo {
  id?: number | string
  productId?: number | string
  title?: string | null
  isCover?: boolean | null
  coverImg?: string | null
  coverImgPC?: string | null
  coverImgWAP?: string | null
  url?: string | null
  durationSeconds?: number | string | null
  celebrityName?: string | null
  celebrityMessage?: string | null
  pinned?: boolean | null
  sort?: number | string | null
  createDate?: string | null
}

export interface RawProductVideosResponse {
  videoVMs?: RawProductVideo[] | null
  videoModels?: RawProductVideo[] | null
  pageCount?: number | string | null
  totalCount?: number | string | null
}

function toNumber(value: unknown, fallback = 0): number {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function mapProductVideo(raw?: RawProductVideo): ProductVideo {
  const isVideoVm = raw?.coverImgPC != null
    || raw?.coverImgWAP != null
    || raw?.durationSeconds != null
    || raw?.celebrityName != null
    || raw?.celebrityMessage != null
    || raw?.pinned != null

  const video: ProductVideo = {
    id: String(raw?.id ?? ''),
    title: String(raw?.title ?? raw?.celebrityName ?? 'Product video'),
    coverImage: String(raw?.coverImg ?? raw?.coverImgPC ?? raw?.coverImgWAP ?? ''),
    url: String(raw?.url ?? ''),
  }

  if (raw?.isCover != null) video.isCover = Boolean(raw.isCover)
  if (isVideoVm) {
    if (raw?.durationSeconds != null) video.durationSeconds = toNumber(raw.durationSeconds)
    video.celebrityName = String(raw?.celebrityName ?? '')
    video.celebrityMessage = String(raw?.celebrityMessage ?? '')
    video.pinned = Boolean(raw?.pinned)
  }

  return video
}

export function mapProductVideos(raw: RawProductVideo[] = []): ProductVideo[] {
  const seen = new Set<string>()
  const videos: ProductVideo[] = []

  for (const item of raw) {
    const video = mapProductVideo(item)
    const key = video.id || video.url
    if (!key || seen.has(key)) continue
    seen.add(key)
    videos.push(video)
  }

  return videos
}

export function mapProductVideosPage(raw?: RawProductVideosResponse): ProductVideoPage {
  const pageCount = Math.max(0, toNumber(raw?.pageCount))
  const totalCount = Math.max(0, toNumber(raw?.totalCount))
  const videos = mapProductVideos(raw?.videoVMs ?? raw?.videoModels ?? [])

  return {
    videos,
    pageCount,
    totalCount,
    hasMore: pageCount > 1,
  }
}
