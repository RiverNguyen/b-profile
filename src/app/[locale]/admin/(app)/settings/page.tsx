import { redirect } from 'next/navigation'

/** Members live under /admin/users; keep this path so old bookmarks still work. */
export default function SettingsPage() {
  redirect('/admin/users')
}
