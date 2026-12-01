import { loadStatsParams } from '@/lib/admin/search-params'
import { getProfileStats } from '@/lib/server/analytics'
import { getAdmin } from '@/lib/server/session'

/** Figma 09 data for the client (SWR): GET /api/admin/stats?profile=…&days=7 */
export async function GET(req: Request) {
  if (!(await getAdmin())) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { days, profile } = loadStatsParams(req)
  if (!profile) return Response.json({ error: 'Missing profile' }, { status: 400 })
  const stats = await getProfileStats(profile, days)
  if (!stats) return Response.json({ error: 'Not found' }, { status: 404 })
  return Response.json(stats, { headers: { 'Cache-Control': 'no-store' } })
}
