/** Legacy localized campaign links always lead to the English experience. */
export function getVipEnglishPath(path: string): string {
  return path.replace(/^\/(?:ja|ko)(?=\/|$)/, '')
}
