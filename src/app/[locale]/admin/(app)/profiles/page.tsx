import { SWRConfig } from 'swr'

import { loadProfilesParams, profilesUrl } from '@/lib/admin/search-params'
import { listProfiles } from '@/lib/server/profiles-list'

import { ProfilesView } from './profiles-view'

export const metadata = { title: 'Hồ sơ' }

/** First paint is server-rendered: the list for the URL's filters seeds SWR's cache. */
export default async function ProfilesPage({
  searchParams,
}: PageProps<'/[locale]/admin/profiles'>) {
  const params = await loadProfilesParams(searchParams)
  return (
    <SWRConfig value={{ fallback: { [profilesUrl(params)]: await listProfiles(params) } }}>
      <ProfilesView />
    </SWRConfig>
  )
}
