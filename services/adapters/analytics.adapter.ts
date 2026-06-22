import {
  type AnalyticsEvent,
  type AccessLogDto,
  AnalyticsEvents,
  BehaviorType,
} from '~~/types/analytics'

/** Known event-name → backend behaviour code. Only product-detail (=3) is
 *  confirmed live; extend as backend codes are verified.
 *  TODO: confirm codes for search / add_to_cart / etc. against the live API. */
const BEHAVIOR_BY_EVENT: Record<string, { behavior: number; behaviorType: number }> = {
  [AnalyticsEvents.VIEW_PRODUCT]: { behavior: 3, behaviorType: BehaviorType.Browse },
}

/**
 * Map a storefront event to the SaveAccessLog DTO.
 * - Known events use the mapped behaviour code.
 * - Unknown events may still log by passing raw `behavior`/`behaviorType` in
 *   the payload (escape hatch); without a code we return null (skip).
 */
export function toAccessLog(event: AnalyticsEvent): AccessLogDto | null {
  const payload = event.payload ?? {}
  const mapped = BEHAVIOR_BY_EVENT[event.name]

  const behavior = typeof payload.behavior === 'number' ? payload.behavior : mapped?.behavior
  if (behavior == null) return null

  const behaviorType = typeof payload.behaviorType === 'number'
    ? payload.behaviorType
    : (mapped?.behaviorType ?? BehaviorType.Browse)

  const targetId = typeof payload.targetId === 'number' ? payload.targetId : 0
  const contents = typeof payload.contents === 'string' ? payload.contents : event.name

  return { contents, behavior, behaviorType, targetId }
}
