import { SWRConfig } from 'swr'

import { LibraryView } from '@/app/[locale]/admin/(app)/files/library-view'
import { libraryUrl, loadLibraryParams } from '@/lib/admin/search-params'
import { listAssets } from '@/lib/server/library-list'

export const metadata = { title: 'Thư viện file' }

/** First paint is server-rendered: the files for the URL's filters seed SWR's cache. */
export default async function FilesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await loadLibraryParams(searchParams)
  return (
    <SWRConfig value={{ fallback: { [libraryUrl(params)]: await listAssets(params) } }}>
      <LibraryView />
    </SWRConfig>
  )
}
