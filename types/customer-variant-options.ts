export interface CustomerVariantOption { id: string; title: string; available: boolean }
export type CustomerVariantOptions = Record<string, CustomerVariantOption[]>
