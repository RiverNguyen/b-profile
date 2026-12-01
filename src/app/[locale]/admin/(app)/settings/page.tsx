import { SettingsView } from '@/app/[locale]/admin/(app)/settings/settings-view'
import { requireStaff } from '@/lib/server/session'

export const metadata = { title: 'Cài đặt' }

export default async function SettingsPage() {
  const user = await requireStaff()
  return <SettingsView user={{ name: user.name, email: user.email, role: user.role }} />
}
