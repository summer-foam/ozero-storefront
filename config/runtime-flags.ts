export function parsePublicMockFlag(value: string | undefined): boolean {
  return String(value ?? '').trim().toLowerCase() !== 'false'
}
