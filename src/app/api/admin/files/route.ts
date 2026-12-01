import { loadLibraryParams } from '@/lib/admin/search-params'
import { listAssets } from '@/lib/server/library-list'
import { getAdmin } from '@/lib/server/session'

/** Figma 07 data for the client (SWR): GET /api/admin/files?folder=…&type=pdf&q=… */
export async function GET(req: Request) {
  if (!(await getAdmin())) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const params = loadLibraryParams(req)
  return Response.json(await listAssets(params), { headers: { 'Cache-Control': 'no-store' } })
}
