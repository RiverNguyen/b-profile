import { SWRConfig } from 'swr'

import { libraryUrl, loadLibraryParams } from '@/lib/admin/search-params'
import { listAssets } from '@/lib/server/library-list'

import { LibraryView } from './library-view'

export const metadata = { title: 'Thư viện file' }

/** First paint is server-rendered: the files for the URL's filters seed SWR's cache. */
export default async function FilesPage({ searchParams }: PageProps<'/[locale]/admin/files'>) {
  const params = await loadLibraryParams(searchParams)
  return (
    <SWRConfig value={{ fallback: { [libraryUrl(params)]: await listAssets(params) } }}>
      <LibraryView />
    </SWRConfig>
  )
}
