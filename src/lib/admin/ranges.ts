/** Analytics periods in days (client-safe; analytics.ts is server-only). */
export const RANGES = [7, 30, 90] as const
export type RangeDays = (typeof RANGES)[number]
