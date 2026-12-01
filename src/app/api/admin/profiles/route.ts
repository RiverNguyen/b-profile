import { loadProfilesParams } from '@/lib/admin/search-params'
import { listProfiles } from '@/lib/server/profiles-list'
import { getAdmin } from '@/lib/server/session'

/** Figma 04 data for the client (SWR): GET /api/admin/profiles?tab=draft&q=…&page=2 */
export async function GET(req: Request) {
  if (!(await getAdmin())) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  return Response.json(await listProfiles(loadProfilesParams(req)), {
    headers: { 'Cache-Control': 'no-store' },
  })
}
