import {
  createLoader,
  createSerializer,
  type inferParserType,
  parseAsArrayOf,
  parseAsInteger,
  parseAsNumberLiteral,
  parseAsString,
  parseAsStringLiteral,
} from 'nuqs/server'

import { RANGES, type RangeDays } from '@/lib/admin/ranges'

/** URL state shared by the pages (server loaders), the filters (nuqs hooks) and the API routes. */
export const rangeParser = parseAsNumberLiteral(RANGES).withDefault(30)

export const overviewParams = { days: rangeParser }
export const statsParams = { days: rangeParser, profile: parseAsString }

export const loadOverviewParams = createLoader(overviewParams)
export const loadStatsParams = createLoader(statsParams)

const overviewQuery = createSerializer(overviewParams)
const statsQuery = createSerializer(statsParams)

/** SWR keys: the API URL for the current filters (shared by the server seed and the client hook). */
export const overviewUrl = (days: RangeDays) => `/api/admin/overview${overviewQuery({ days })}`
export const statsUrl = (profile: string, days: RangeDays) =>
  `/api/admin/stats${statsQuery({ profile, days })}`

/* ---- Figma 04 · Hồ sơ list ---- */

export const PROFILE_TABS = ['all', 'published', 'draft', 'hidden'] as const
export type Tab = (typeof PROFILE_TABS)[number]
export const PROFILE_SORTS = ['title', 'views', 'updated'] as const
export type Sort = (typeof PROFILE_SORTS)[number]
export type Dir = 'asc' | 'desc'
export const PAGE_SIZES = [8, 20, 50] as const
const STATUSES = ['PUBLISHED', 'DRAFT', 'HIDDEN'] as const

/** Names first, newest first otherwise: the `dir` used when the URL has none. */
export const defaultDir = (sort: Sort): Dir => (sort === 'title' ? 'asc' : 'desc')

export const profilesParams = {
  tab: parseAsStringLiteral(PROFILE_TABS).withDefault('all'),
  q: parseAsString.withDefault(''),
  page: parseAsInteger.withDefault(1),
  size: parseAsNumberLiteral(PAGE_SIZES).withDefault(8),
  sort: parseAsStringLiteral(PROFILE_SORTS).withDefault('updated'),
  dir: parseAsStringLiteral(['asc', 'desc'] as const),
  /** "Trạng thái" facet, on top of the tab */
  st: parseAsArrayOf(parseAsStringLiteral(STATUSES)).withDefault([]),
  view: parseAsStringLiteral(['list', 'grid'] as const).withDefault('list'),
}
export type ProfilesParams = inferParserType<typeof profilesParams>

export const loadProfilesParams = createLoader(profilesParams)
const profilesQuery = createSerializer(profilesParams)
/** SWR key; `view` only changes the layout, not the data */
export const profilesUrl = (p: ProfilesParams) =>
  `/api/admin/profiles${profilesQuery({ ...p, view: null })}`
export const profilesHref = (p: Partial<ProfilesParams>) => `/admin/profiles${profilesQuery(p)}`

/* ---- Figma 07 · Thư viện file ---- */

export const LIB_SORTS = ['new', 'old', 'name', 'size'] as const
export type LibSort = (typeof LIB_SORTS)[number]

export const libraryParams = {
  /** 'all' | 'trash' | a folder id */
  folder: parseAsString.withDefault('all'),
  q: parseAsString.withDefault(''),
  type: parseAsStringLiteral(['all', 'pdf', 'image'] as const).withDefault('all'),
  sort: parseAsStringLiteral(LIB_SORTS).withDefault('new'),
  view: parseAsStringLiteral(['grid', 'list'] as const).withDefault('grid'),
  /** the file shown in the details panel */
  asset: parseAsString,
}
export type LibraryParams = inferParserType<typeof libraryParams>

export const loadLibraryParams = createLoader(libraryParams)
const libraryQuery = createSerializer(libraryParams)
/** SWR key; `view` and `asset` only change the layout, not the data */
export const libraryUrl = (p: LibraryParams) =>
  `/api/admin/files${libraryQuery({ ...p, view: null, asset: null })}`
export const libraryHref = (p: Partial<LibraryParams>) => `/admin/files${libraryQuery(p)}`
