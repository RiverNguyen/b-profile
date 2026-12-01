import { NuqsAdapter } from 'nuqs/adapters/next/app'

import { AppSidebar } from '@/components/admin/app-sidebar'
import { MobileTabBar } from '@/components/admin/mobile-tab-bar'
import { SiteHeader } from '@/components/admin/site-header'
import { UploadProvider } from '@/components/admin/upload/upload-provider'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { db } from '@/lib/server/db'
import { requireStaff } from '@/lib/server/session'
import { EMPTY_USAGE, getStorageUsage } from '@/lib/server/storage-usage'

export default async function AdminAppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff()
  const [profileCount, storage] = await Promise.all([
    db.profile.count(),
    // real R2 usage (cached a minute), not the sum of profile PDFs
    getStorageUsage().catch(() => EMPTY_USAGE),
  ])

  return (
    <NuqsAdapter>
      <UploadProvider>
        <SidebarProvider>
          <AppSidebar
            user={{ name: user.name, email: user.email, role: user.role }}
            profileCount={profileCount}
            storageBytes={storage.total.bytes}
          />
          <SidebarInset>
            <SiteHeader />
            {/* room for the phone tab bar */}
            <div className='flex flex-1 flex-col pb-20 md:pb-0'>{children}</div>
            <MobileTabBar />
          </SidebarInset>
        </SidebarProvider>
      </UploadProvider>
    </NuqsAdapter>
  )
}
