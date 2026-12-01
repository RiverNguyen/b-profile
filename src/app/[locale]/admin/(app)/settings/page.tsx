import { ComingSoon } from '@/components/admin/coming-soon'

export const metadata = { title: 'Cài đặt' }

export default function SettingsPage() {
  return (
    <ComingSoon
      title='Cài đặt'
      text='Thành viên, vai trò và thông tin công ty sẽ có ở đây. Thêm quản trị viên bằng `neon neon-auth user create`.'
    />
  )
}
