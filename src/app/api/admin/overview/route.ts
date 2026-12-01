import { loadOverviewParams } from '@/lib/admin/search-params'
import { getOverview } from '@/lib/server/analytics'
import { getAdmin } from '@/lib/server/session'

/** Figma 03 data for the client (SWR): GET /api/admin/overview?days=7 */
export async function GET(req: Request) {
  if (!(await getAdmin())) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { days } = loadOverviewParams(req)
  return Response.json(await getOverview(days), { headers: { 'Cache-Control': 'no-store' } })
}
