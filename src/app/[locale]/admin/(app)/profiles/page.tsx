import { SWRConfig } from 'swr'

import { ProfilesView } from '@/app/[locale]/admin/(app)/profiles/profiles-view'
import { loadProfilesParams, profilesUrl } from '@/lib/admin/search-params'
import { listProfiles } from '@/lib/server/profiles-list'

export const metadata = { title: 'Hồ sơ' }

/** First paint is server-rendered: the list for the URL's filters seeds SWR's cache. */
export default async function ProfilesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await loadProfilesParams(searchParams)
  return (
    <SWRConfig value={{ fallback: { [profilesUrl(params)]: await listProfiles(params) } }}>
      <ProfilesView />
    </SWRConfig>
  )
}
